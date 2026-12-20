import type { Session } from '@supabase/supabase-js'
import { AppError, toAppError } from '../i18n/errors'
import { requireSupabase } from '../lib/supabase'

let pendingSession: Promise<Session> | null = null

async function syncRealtimeAuth(token: string | null): Promise<void> {
  const client = requireSupabase()
  if (token) {
    try {
      await client.realtime.setAuth(token)
    } catch {
      // Realtime auth will be retried when the channel subscribes.
    }
  }
}

async function loadOrCreateSession(): Promise<Session> {
  const client = requireSupabase()

  const { data: existing, error: sessionError } = await client.auth.getSession()
  if (sessionError) {
    throw new AppError('AUTH_FAILED', sessionError.message)
  }

  if (existing.session) {
    await syncRealtimeAuth(existing.session.access_token)
    return existing.session
  }

  const { data, error } = await client.auth.signInAnonymously()
  if (error || !data.session) {
    throw new AppError('AUTH_FAILED', error?.message)
  }

  await syncRealtimeAuth(data.session.access_token)
  return data.session
}

export function ensureAnonymousSession(): Promise<Session> {
  if (!pendingSession) {
    pendingSession = loadOrCreateSession().catch((error: unknown) => {
      pendingSession = null
      throw toAppError(error)
    })
  }
  return pendingSession
}

export function subscribeAuthRefresh(): () => void {
  const client = requireSupabase()
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    void syncRealtimeAuth(session?.access_token ?? null)
  })
  return () => {
    data.subscription.unsubscribe()
  }
}
