import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { GameView } from '../components/GameView'
import { LobbyView } from '../components/LobbyView'
import { Notice } from '../components/Notice'
import { ResultView } from '../components/ResultView'
import { useRoom } from '../hooks/useRoom'
import { errorMessage, toAppError } from '../i18n/errors'
import { ROOM_STATUS_LABEL } from '../i18n/labels'
import {
  clearRememberedRoom,
  loadRememberedRoom,
  rememberRoom,
} from '../lib/storage'
import { leaveRoom } from '../services/game'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface RoomScreenProps {
  eyebrow: string
  title: string
  message?: string
  onRetry?: () => void
  onHome: () => void
}

function RoomScreen({
  eyebrow,
  title,
  message,
  onRetry,
  onHome,
}: RoomScreenProps) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-ink px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center gap-3 text-paper">
          <span className="station-badge h-11 w-11 bg-line text-sm text-ink">
            JY
          </span>
          <div>
            <p className="text-xl font-black leading-none">山手线游戏</p>
            <p className="eyebrow mt-1 text-paper-3">YAMANOTE LINE GAME</p>
          </div>
        </div>

        <div className="sign-panel p-5 sm:p-6">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-black text-ink">{title}</h1>
          {message && (
            <p className="mt-3 text-sm font-medium leading-relaxed text-ink-3">
              {message}
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2.5">
            {onRetry && (
              <button
                type="button"
                className="btn btn-primary w-full"
                onClick={onRetry}
              >
                重试
              </button>
            )}
            <button
              type="button"
              className="btn w-full bg-white text-ink"
              onClick={onHome}
            >
              返回首页
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function RoomPage() {
  const { roomId: rawRoomId } = useParams<{ roomId: string }>()
  const roomId =
    rawRoomId && UUID_RE.test(rawRoomId) ? rawRoomId : undefined

  const navigate = useNavigate()
  const {
    state,
    loading,
    error,
    realtimeConnected,
    serverNow,
    refresh,
    applyState,
  } = useRoom(roomId, Boolean(roomId))

  const [leaving, setLeaving] = useState(false)
  const [leaveError, setLeaveError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  const goHome = useCallback(() => {
    clearRememberedRoom()
    navigate('/', { replace: true })
  }, [navigate])

  const activeRoomId = state?.room.id ?? null
  const activeRoomCode = state?.room.room_code ?? null
  const activeNickname = state?.me?.nickname ?? null

  // Keep the remembered room in sync with the latest server-side code/nickname.
  useEffect(() => {
    if (!activeRoomId || !activeRoomCode || !activeNickname) return
    const stored = loadRememberedRoom()
    if (
      stored &&
      stored.roomId === activeRoomId &&
      stored.roomCode === activeRoomCode &&
      stored.nickname === activeNickname
    ) {
      return
    }
    rememberRoom({
      roomId: activeRoomId,
      roomCode: activeRoomCode,
      nickname: activeNickname,
    })
  }, [activeRoomId, activeRoomCode, activeNickname])

  useEffect(
    () => () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
    },
    [],
  )

  const handleCopy = async () => {
    if (!state) return
    const code = state.room.room_code
    let ok = false
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code)
        ok = true
      }
    } catch {
      ok = false
    }
    if (!ok) {
      try {
        const area = document.createElement('textarea')
        area.value = code
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.top = '0'
        area.style.left = '0'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        ok = document.execCommand('copy')
        area.remove()
      } catch {
        ok = false
      }
    }
    setCopied(ok)
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
  }

  const handleLeave = async () => {
    if (!state || leaving) return
    if (state.room.status === 'playing') {
      const confirmed = window.confirm(
        '游戏正在进行中。现在离开会被视为淘汰，确定要离开房间吗？',
      )
      if (!confirmed) return
    }
    setLeaving(true)
    setLeaveError(null)
    try {
      await leaveRoom(state.room.id)
    } catch (caught: unknown) {
      const appError = toAppError(caught)
      if (
        appError.code !== 'NOT_IN_ROOM' &&
        appError.code !== 'ROOM_NOT_FOUND'
      ) {
        setLeaveError(errorMessage(caught))
        setLeaving(false)
        return
      }
    }
    goHome()
  }

  if (!roomId) {
    return (
      <RoomScreen
        eyebrow="INVALID LINK · 无效链接"
        title="房间链接无效"
        message="地址里的房间 ID 无法识别，请从首页重新创建或通过房间号加入。"
        onHome={goHome}
      />
    )
  }

  if (error) {
    const needsAuth = error.code === 'NOT_AUTHENTICATED'
    const notFound = error.code === 'ROOM_NOT_FOUND'
    return (
      <RoomScreen
        eyebrow={notFound ? 'ROOM NOT FOUND' : 'CANNOT ENTER ROOM'}
        title={
          notFound
            ? '找不到这个房间'
            : needsAuth
              ? '登录状态已失效'
              : error.code === 'NOT_IN_ROOM'
                ? '你已不在这个房间里'
                : '无法进入房间'
        }
        message={
          notFound
            ? '房间可能已被清理，或者房间号不正确。请向房主确认后重新加入。'
            : needsAuth
              ? '匿名会话已过期，请刷新页面重新连接服务器。'
              : error.code === 'NOT_IN_ROOM'
                ? '你可能已经离开了房间，或者这是一个新的会话。请通过房间号重新加入。'
                : errorMessage(error)
        }
        onRetry={needsAuth ? () => window.location.reload() : undefined}
        onHome={goHome}
      />
    )
  }

  if (loading && !state) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-ink px-4 text-paper">
        <span className="station-badge h-14 w-14 animate-pulse bg-line text-base text-ink">
          JY
        </span>
        <p
          className="font-mono text-sm font-semibold text-paper-3"
          role="status"
        >
          正在同步房间状态…
        </p>
        <button
          type="button"
          className="text-xs font-semibold text-paper-3 underline underline-offset-2 hover:text-paper"
          onClick={goHome}
        >
          返回首页
        </button>
      </div>
    )
  }

  if (!state) {
    return (
      <RoomScreen
        eyebrow="LOADING FAILED"
        title="没能读取房间状态"
        message="请检查网络连接后重试。"
        onRetry={() => void refresh()}
        onHome={goHome}
      />
    )
  }

  if (!state.me) {
    return (
      <RoomScreen
        eyebrow="NOT IN ROOM"
        title="你已不在这个房间里"
        message="当前匿名身份没有该房间的座位。如果房间还在等待中，可以通过房间号重新加入。"
        onHome={goHome}
      />
    )
  }

  const { room, me } = state
  const status = room.status
  const isPlaying = status === 'playing'

  return (
    <div
      className={`bg-paper text-ink ${
        isPlaying ? 'flex h-svh flex-col overflow-hidden' : 'min-h-svh'
      }`}
    >
      <header className="shrink-0 border-b-4 border-ink bg-ink text-paper">
        <div
          className={`mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-3 sm:px-6 ${
            isPlaying ? 'py-2 sm:py-3' : 'py-3'
          }`}
        >
          <Link
            to="/"
            className="flex items-center gap-2.5"
            aria-label="山手线游戏 首页"
          >
            <span className="station-badge h-9 w-9 rounded-lg bg-line text-xs text-ink">
              JY
            </span>
            <span className="text-base font-black leading-none">
              山手线游戏
            </span>
          </Link>

          <span className="rounded-md border-2 border-line px-2 py-0.5 font-mono text-[11px] font-bold leading-4 text-line-bright">
            {ROOM_STATUS_LABEL[status]}
          </span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div
              className={`items-center gap-2 ${
                isPlaying ? 'hidden sm:flex' : 'flex'
              }`}
            >
              <span className="font-mono text-[11px] font-semibold text-paper-3">
                房间
              </span>
              <span className="rounded-md bg-paper px-2.5 py-1 font-mono text-base font-bold tracking-[0.18em] text-ink">
                {room.room_code}
              </span>
              <button
                type="button"
                className="btn h-9 px-3 py-1 text-xs"
                onClick={handleCopy}
              >
                {copied ? '已复制' : '复制房间号'}
              </button>
            </div>
            <button
              type="button"
              className={`btn h-9 px-3 py-1 text-xs ${
                status === 'playing'
                  ? 'border-paper bg-signal text-white'
                  : 'bg-paper text-ink'
              }`}
              onClick={handleLeave}
              disabled={leaving}
            >
              {leaving
                ? '离开中…'
                : status === 'playing'
                  ? '离开（淘汰）'
                  : status === 'finished'
                    ? '返回首页'
                    : '离开房间'}
            </button>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto w-full max-w-6xl px-3 sm:px-6 ${
          isPlaying
            ? 'flex min-h-0 flex-1 flex-col py-2 sm:py-3 lg:py-4'
            : 'py-6 sm:py-8'
        }`}
      >
        {leaveError && (
          <Notice tone="error" className="mb-4">
            {leaveError}
          </Notice>
        )}

        {status === 'waiting' && (
          <LobbyView state={state} onApplyState={applyState} />
        )}
        {status === 'playing' && (
          <GameView
            state={state}
            serverNow={serverNow}
            onApplyState={applyState}
            onRefresh={refresh}
          />
        )}
        {status === 'finished' && (
          <ResultView
            state={state}
            onApplyState={applyState}
            onLeave={() => void handleLeave()}
            leaving={leaving}
          />
        )}
      </main>

      <footer
        className={`mx-auto w-full max-w-6xl shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-3 font-mono text-[11px] font-semibold text-moss sm:px-6 ${
          isPlaying ? 'hidden pb-2 pt-1 lg:flex' : 'flex pb-8'
        }`}
      >
        <span>
          以 {me.nickname} 的身份游戏 · 所有判定由服务端完成
        </span>
        <span>
          实时同步：
          {realtimeConnected ? '已连接' : '轮询兜底中'}
        </span>
      </footer>
    </div>
  )
}
