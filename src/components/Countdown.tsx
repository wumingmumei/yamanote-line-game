import { useEffect, useState } from 'react'

export type CountdownTone = 'calm' | 'warn' | 'danger'

interface CountdownOptions {
  deadlineAt: string | null
  serverNow: () => number
  totalSeconds: number
  active: boolean
}

const TONE_PANEL: Record<CountdownTone, string> = {
  calm: 'bg-[#fbfdf7]',
  warn: 'bg-[#fdf3df]',
  danger: 'bg-[#fde8e6]',
}

const TONE_BAR: Record<CountdownTone, string> = {
  calm: 'bg-line',
  warn: 'bg-amber',
  danger: 'bg-signal',
}

const TONE_DIGIT: Record<CountdownTone, string> = {
  calm: 'text-ink',
  warn: 'text-ink',
  danger: 'text-[#8f1f18]',
}

function toneLabel(tone: CountdownTone): string {
  return tone === 'danger' ? '危险' : tone === 'warn' ? '注意' : '进行中'
}

export function useCountdown({
  deadlineAt,
  serverNow,
  totalSeconds,
  active,
}: CountdownOptions) {
  const [remainingMs, setRemainingMs] = useState(0)

  useEffect(() => {
    if (!active || !deadlineAt) {
      setRemainingMs(0)
      return
    }
    const deadline = Date.parse(deadlineAt)
    if (Number.isNaN(deadline)) {
      setRemainingMs(0)
      return
    }
    const update = () => setRemainingMs(Math.max(0, deadline - serverNow()))
    update()
    const timer = window.setInterval(update, 100)
    return () => window.clearInterval(timer)
  }, [active, deadlineAt, serverNow])

  const totalMs = Math.max(1, totalSeconds * 1000)
  const ratio = active ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0
  const seconds = active ? Math.ceil(remainingMs / 1000) : 0
  const expired = active && remainingMs <= 0
  const tone: CountdownTone = !active
    ? 'calm'
    : seconds <= 5 || ratio <= 0.25
      ? 'danger'
      : ratio <= 0.5
        ? 'warn'
        : 'calm'

  return { remainingMs, ratio, seconds, expired, tone }
}

interface CountdownStripProps extends CountdownOptions {
  className?: string
}

/** Horizontal countdown bar shown at the top of the game view. */
export function CountdownStrip({
  deadlineAt,
  serverNow,
  totalSeconds,
  active,
  className = '',
}: CountdownStripProps) {
  const { ratio, seconds, expired, tone } = useCountdown({
    deadlineAt,
    serverNow,
    totalSeconds,
    active,
  })
  const showAlarm = tone === 'danger' && active && !expired

  return (
    <div
      className={`relative overflow-hidden rounded-lg border-2 border-ink px-3 py-2 sm:py-2.5 ${TONE_PANEL[tone]} ${
        showAlarm ? 'animate-urgent' : ''
      } ${className}`}
      role="timer"
      aria-live="off"
      aria-label={active ? `剩余 ${seconds} 秒` : '当前没有进行中的回合'}
    >
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          <p className="eyebrow hidden text-[10px] sm:block">
            TIME LEFT · 回合倒计时
          </p>
          <div className="flex items-baseline gap-1.5 sm:mt-0.5">
            <span
              className={`font-mono text-3xl font-bold leading-none tabular-nums sm:text-4xl ${TONE_DIGIT[tone]}`}
            >
              {active ? String(seconds).padStart(2, '0') : '--'}
            </span>
            <span className="font-mono text-sm font-semibold text-moss">秒</span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`station-badge h-6 shrink-0 px-2 text-[10px] ${
                tone === 'danger' && active
                  ? 'bg-signal text-white'
                  : tone === 'warn' && active
                    ? 'bg-amber text-ink'
                    : 'bg-line text-ink'
              }`}
            >
              {toneLabel(tone)}
            </span>
            <span className="truncate font-mono text-[10px] font-semibold text-moss">
              {expired ? '时间到，等待结算…' : `限时 ${totalSeconds} 秒`}
            </span>
          </div>
          <div
            className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border-2 border-ink bg-paper-2"
            aria-hidden
          >
            <div
              className={`h-full ${TONE_BAR[tone]}`}
              style={{ width: `${Math.round(ratio * 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

/** Compact inline countdown chip for the answering card. */
export function CountdownPill({
  deadlineAt,
  serverNow,
  totalSeconds,
  active,
}: CountdownOptions) {
  const { seconds, expired, tone } = useCountdown({
    deadlineAt,
    serverNow,
    totalSeconds,
    active,
  })
  const pillTone =
    tone === 'danger' && active
      ? 'bg-signal text-white'
      : tone === 'warn' && active
        ? 'bg-amber text-ink'
        : 'bg-white text-ink'

  return (
    <span
      role="timer"
      aria-live="off"
      aria-label={active ? `剩余 ${seconds} 秒` : '当前没有进行中的回合'}
      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border-2 border-ink px-2.5 font-mono text-sm font-bold tabular-nums ${pillTone}`}
    >
      <span
        className={`inline-block h-2 w-2 rounded-full ${
          active && !expired ? 'animate-pulse bg-current' : 'bg-current opacity-40'
        }`}
        aria-hidden
      />
      {!active ? '--' : expired ? '时间到' : `${seconds} 秒`}
    </span>
  )
}
