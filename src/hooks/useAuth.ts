import { useEffect, useState } from 'react'
import { AppError, toAppError } from '../i18n/errors'
import { isSupabaseConfigured } from '../lib/supabase'
import { ensureAnonymousSession, subscribeAuthRefresh } from '../services/auth'

export type AuthStatus = 'loading' | 'ready' | 'error'

export interface AuthState {
  status: AuthStatus
  error: AppError | null
}

export function useAnonymousAuth(): AuthState {
  const [status, setStatus] = useState<AuthStatus>(
    isSupabaseConfigured ? 'loading' : 'error',
  )
  const [error, setError] = useState<AppError | null>(() =>
    isSupabaseConfigured ? null : new AppError('SUPABASE_NOT_CONFIGURED'),
  )

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let active = true
    let unsubscribe: (() => void) | undefined

    ensureAnonymousSession()
      .then(() => {
        if (!active) return
        unsubscribe = subscribeAuthRefresh()
        setStatus('ready')
        setError(null)
      })
      .catch((caught: unknown) => {
        if (!active) return
        setError(toAppError(caught))
        setStatus('error')
      })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return { status, error }
}
