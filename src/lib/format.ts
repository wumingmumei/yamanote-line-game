export function formatResponseTime(ms: number | null): string {
  if (ms === null || Number.isNaN(ms)) return '—'
  return `${(ms / 1000).toFixed(1)} 秒`
}

export function formatClockTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

export function normalizeRoomCodeInput(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code)
}

export function normalizedCompare(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}
