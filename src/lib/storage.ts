const NICKNAME_KEY = 'yamanote:nickname'
const ROOM_KEY = 'yamanote:room'

export interface RememberedRoom {
  roomId: string
  roomCode: string
  nickname: string
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage can be blocked in private mode; game still works without it.
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

export function loadStoredNickname(): string {
  return safeGet(NICKNAME_KEY) ?? ''
}

export function storeNickname(nickname: string): void {
  const trimmed = nickname.trim()
  if (trimmed) safeSet(NICKNAME_KEY, trimmed)
}

export function rememberRoom(room: RememberedRoom): void {
  safeSet(ROOM_KEY, JSON.stringify(room))
  storeNickname(room.nickname)
}

export function loadRememberedRoom(): RememberedRoom | null {
  const raw = safeGet(ROOM_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<RememberedRoom>
    if (
      typeof parsed.roomId === 'string' &&
      typeof parsed.roomCode === 'string' &&
      typeof parsed.nickname === 'string'
    ) {
      return {
        roomId: parsed.roomId,
        roomCode: parsed.roomCode,
        nickname: parsed.nickname,
      }
    }
  } catch {
    // corrupted value, ignore
  }
  return null
}

export function clearRememberedRoom(): void {
  safeRemove(ROOM_KEY)
}
