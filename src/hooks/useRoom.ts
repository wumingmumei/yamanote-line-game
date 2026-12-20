import type { RealtimeChannel } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toAppError } from '../i18n/errors'
import type { AppError } from '../i18n/errors'
import { supabase } from '../lib/supabase'
import {
  getGameState,
  heartbeat,
  processTimeout,
} from '../services/game'
import type { GameState } from '../types/game'

const FATAL_CODES = new Set(['NOT_IN_ROOM', 'ROOM_NOT_FOUND', 'NOT_AUTHENTICATED'])

export interface RoomController {
  state: GameState | null
  loading: boolean
  error: AppError | null
  realtimeConnected: boolean
  serverNow: () => number
  refresh: () => Promise<void>
  applyState: (next: GameState) => void
}

export function useRoom(roomId: string | undefined, enabled: boolean): RoomController {
  const [state, setState] = useState<GameState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<AppError | null>(null)
  const [realtimeConnected, setRealtimeConnected] = useState(false)

  const stateRef = useRef<GameState | null>(null)
  const offsetRef = useRef(0)
  const inFlightRef = useRef<Promise<void> | null>(null)
  const timeoutKeyRef = useRef<string | null>(null)
  const retryTimerRef = useRef<number | null>(null)

  const serverNow = useCallback(() => Date.now() + offsetRef.current, [])

  const applyState = useCallback((next: GameState) => {
    stateRef.current = next
    offsetRef.current = Date.parse(next.server_now) - Date.now()
    setState(next)
    setError(null)
  }, [])

  const refresh = useCallback((): Promise<void> => {
    if (!roomId || !enabled) return Promise.resolve()
    if (inFlightRef.current) return inFlightRef.current

    const task = getGameState(roomId)
      .then((next) => {
        applyState(next)
      })
      .catch((caught: unknown) => {
        const appError = toAppError(caught)
        if (FATAL_CODES.has(appError.code) || stateRef.current === null) {
          setError(appError)
        }
      })
      .finally(() => {
        inFlightRef.current = null
        setLoading(false)
      })

    inFlightRef.current = task
    return task
  }, [roomId, enabled, applyState])

  // Reset local state when the room changes.
  useEffect(() => {
    stateRef.current = null
    timeoutKeyRef.current = null
    setState(null)
    setError(null)
    setLoading(Boolean(enabled && roomId))
  }, [roomId, enabled])

  // Initial load + realtime broadcast subscription.
  useEffect(() => {
    if (!roomId || !enabled) return

    let cancelled = false
    void refresh()

    const client = supabase
    let channel: RealtimeChannel | null = null

    if (client) {
      channel = client.channel(`room:${roomId}`, {
        config: { private: true, broadcast: { self: true } },
      })
      channel.on('broadcast', { event: 'room_event' }, () => {
        if (!cancelled) void refresh()
      })
      channel.subscribe((status) => {
        if (cancelled) return
        const connected = status === 'SUBSCRIBED'
        setRealtimeConnected(connected)
        if (connected) void refresh()
      })
    }

    return () => {
      cancelled = true
      setRealtimeConnected(false)
      if (channel && client) {
        void client.removeChannel(channel)
      }
    }
  }, [roomId, enabled, refresh])

  // Fallback sync: focus/visibility/online events and a gentle polling loop.
  useEffect(() => {
    if (!roomId || !enabled) return

    const onMaybeResume = () => {
      if (document.visibilityState === 'visible') void refresh()
    }

    document.addEventListener('visibilitychange', onMaybeResume)
    window.addEventListener('focus', onMaybeResume)
    window.addEventListener('online', onMaybeResume)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, 4000)

    return () => {
      document.removeEventListener('visibilitychange', onMaybeResume)
      window.removeEventListener('focus', onMaybeResume)
      window.removeEventListener('online', onMaybeResume)
      window.clearInterval(timer)
    }
  }, [roomId, enabled, refresh])

  // Presence heartbeat (online indicator + clock sync).
  useEffect(() => {
    if (!roomId || !enabled) return

    let stopped = false
    const beat = async () => {
      try {
        const result = await heartbeat(roomId)
        if (!stopped) {
          offsetRef.current = Date.parse(result.server_now) - Date.now()
        }
      } catch (caught: unknown) {
        const appError = toAppError(caught)
        if (FATAL_CODES.has(appError.code) && !stopped) {
          setError(appError)
        }
      }
    }

    void beat()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void beat()
    }, 15000)

    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [roomId, enabled])

  // Ask the server to process an expired turn; repeated calls are idempotent.
  useEffect(() => {
    if (!state || state.room.status !== 'playing' || !state.room.deadline_at) {
      timeoutKeyRef.current = null
      return
    }
    if (!roomId) return

    const turnKey = `${state.room.round_number}:${state.room.turn_number}`
    const deadline = Date.parse(state.room.deadline_at)

    const check = () => {
      if (timeoutKeyRef.current === turnKey) return
      if (serverNow() < deadline) return
      timeoutKeyRef.current = turnKey

      void processTimeout(roomId)
        .then((next) => {
          applyState(next)
          const stillSameTurn =
            next.room.status === 'playing' &&
            `${next.room.round_number}:${next.room.turn_number}` === turnKey
          if (stillSameTurn) {
            // Server clock may still be a hair before the deadline; retry shortly.
            if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current)
            retryTimerRef.current = window.setTimeout(() => {
              timeoutKeyRef.current = null
              retryTimerRef.current = null
            }, 800)
          }
        })
        .catch(() => {
          if (timeoutKeyRef.current === turnKey) {
            timeoutKeyRef.current = null
          }
          void refresh()
        })
    }

    check()
    const timer = window.setInterval(check, 200)
    return () => {
      window.clearInterval(timer)
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
    }
  }, [state, roomId, serverNow, applyState, refresh])

  return {
    state,
    loading,
    error,
    realtimeConnected,
    serverNow,
    refresh,
    applyState,
  }
}
