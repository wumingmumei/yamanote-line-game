import type { ReactNode } from 'react'

type NoticeTone = 'error' | 'info' | 'success' | 'warning'

const TONE_CLASS: Record<NoticeTone, string> = {
  error: 'border-signal bg-[#fde8e6] text-[#7c1b15]',
  info: 'border-ink bg-paper-2 text-ink',
  success: 'border-line-deep bg-[#eef7d8] text-ink',
  warning: 'border-amber bg-[#fdf3df] text-[#6d4a10]',
}

interface NoticeProps {
  tone?: NoticeTone
  children: ReactNode
  className?: string
}

export function Notice({ tone = 'info', children, className = '' }: NoticeProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border-2 px-3 py-2.5 text-sm font-semibold leading-snug ${TONE_CLASS[tone]} ${className}`}
    >
      {children}
    </div>
  )
}
