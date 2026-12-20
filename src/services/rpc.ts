import type { SupabaseClient } from '@supabase/supabase-js'
import { AppError, toAppError } from '../i18n/errors'
import { requireSupabase } from '../lib/supabase'

export async function callRpc<T>(
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  let client: SupabaseClient
  try {
    client = requireSupabase()
  } catch (error) {
    throw toAppError(error)
  }

  const { data, error } = await client.rpc(fn, args ?? {})
  if (error) {
    throw toAppError(new AppError(error.message, error.details))
  }
  return data as T
}
