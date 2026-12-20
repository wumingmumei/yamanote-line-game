import { RESULT_LABEL, RESULT_TONE } from '../i18n/labels'
import { formatClockTime, formatResponseTime } from '../lib/format'
import type { AnswerRecord } from '../types/game'

interface AnswerLogProps {
  answers: AnswerRecord[]
  emptyHint?: string
  /** Stretch to fill the remaining height and scroll the list internally. */
  fill?: boolean
}

export function AnswerLog({
  answers,
  emptyHint = '还没有人作答。',
  fill = false,
}: AnswerLogProps) {
  const ordered = [...answers].sort((a, b) => b.turn_number - a.turn_number)

  return (
    <div className={fill ? 'flex min-h-0 flex-1 flex-col' : ''}>
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h3 className="text-base font-bold text-ink">答题记录</h3>
        <span className="font-mono text-xs font-semibold text-moss">
          {answers.length} 条
        </span>
      </div>

      <div
        aria-live="polite"
        aria-relevant="additions"
        className={fill ? 'flex min-h-0 flex-1 flex-col' : ''}
      >
        {ordered.length === 0 ? (
          <p className="mt-3 rounded-lg border-2 border-dashed border-paper-3 px-3 py-6 text-center text-sm font-medium text-moss">
            {emptyHint}
          </p>
        ) : (
          <ol
            className={`mt-3 flex flex-col gap-2 pr-1 ${
              fill
                ? 'min-h-0 flex-1 overflow-y-auto'
                : 'max-h-[26rem] overflow-y-auto'
            }`}
          >
            {ordered.map((answer) => (
              <li
                key={answer.id}
                className="rounded-lg border-2 border-ink bg-white px-3 py-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <span className="station-badge mt-0.5 h-8 w-10 shrink-0 rounded-md bg-paper-2 text-xs text-ink">
                    #{String(answer.turn_number).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-bold text-ink">
                        {answer.nickname}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-bold leading-none ${RESULT_TONE[answer.result]}`}
                      >
                        {RESULT_LABEL[answer.result]}
                      </span>
                      <span className="ml-auto font-mono text-[11px] font-semibold text-moss">
                        {formatResponseTime(answer.response_time_ms)}
                      </span>
                    </div>

                    <p className="mt-1 break-words text-sm leading-snug text-ink-3">
                      {answer.result === 'timeout' ? (
                        <span className="font-medium text-moss">
                          超时未作答
                        </span>
                      ) : (
                        <span className="font-mono font-semibold text-ink">
                          「{answer.submitted_answer}」
                        </span>
                      )}
                    </p>

                    {answer.result === 'correct' && answer.canonical_answer && (
                      <p className="mt-1 text-xs font-semibold text-line-deep">
                        {answer.canonical_answer}
                      </p>
                    )}
                    {answer.result === 'duplicate' &&
                      answer.canonical_answer && (
                        <p className="mt-1 text-xs font-semibold text-[#9a6410]">
                          已答过的答案：{answer.canonical_answer}
                        </p>
                      )}
                    {answer.result === 'wrong' && (
                      <p className="mt-1 text-xs font-medium text-moss">
                        不在本主题标准答案库中
                      </p>
                    )}

                    <p className="mt-1 font-mono text-[10px] font-medium text-moss">
                      {formatClockTime(answer.submitted_at)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
