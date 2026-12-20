import { REASON_LABEL } from '../i18n/labels'
import type { AnswerRecord, PlayerState } from '../types/game'
import { useCountdown } from './Countdown'
import type { CountdownTone } from './Countdown'

interface TrainCarProps {
  players: PlayerState[]
  currentPlayerId: string | null
  deadlineAt: string | null
  serverNow: () => number
  totalSeconds: number
  active: boolean
  /** Most recent answer; shown as a speech bubble above that rider. */
  latestAnswer: AnswerRecord | null
}

type FigureTone = 'answering' | 'self' | 'alive' | 'out'

const FIGURE_FILL: Record<FigureTone, string> = {
  answering: '#b9e04a',
  self: '#eef7d8',
  alive: '#ffffff',
  out: '#c3ceb9',
}

const FIGURE_STROKE: Record<FigureTone, string> = {
  answering: '#0c1a14',
  self: '#0c1a14',
  alive: '#0c1a14',
  out: '#6b8074',
}

const REASON_SHORT: Record<NonNullable<PlayerState['elimination_reason']>, string> = {
  wrong_answer: '答错',
  duplicate_answer: '重复',
  timeout: '超时',
  left_game: '离开',
}

const BUBBLE_TONE: Record<CountdownTone, string> = {
  calm: 'bg-line-bright text-ink',
  warn: 'bg-amber text-ink',
  danger: 'bg-signal text-white',
}

const ANSWER_BUBBLE_STYLE: Record<AnswerRecord['result'], string> = {
  correct: 'bg-line-bright text-ink',
  wrong: 'bg-signal text-white',
  duplicate: 'bg-amber text-ink',
  timeout: 'bg-paper-2 text-ink',
}

const ANSWER_RESULT_MARK: Record<AnswerRecord['result'], string> = {
  correct: '✓',
  wrong: '✗',
  duplicate: '↺',
  timeout: '⏱',
}

const ANSWER_RESULT_LABEL: Record<AnswerRecord['result'], string> = {
  correct: '答对',
  wrong: '答错',
  duplicate: '重复',
  timeout: '超时',
}

function Figure({ tone }: { tone: FigureTone }) {
  const fill = FIGURE_FILL[tone]
  const stroke = FIGURE_STROKE[tone]
  const body = (
    <>
      <rect x="12" y="35" width="10" height="25" rx="5" fill={fill} stroke={stroke} strokeWidth="3" />
      <rect x="50" y="35" width="10" height="25" rx="5" fill={fill} stroke={stroke} strokeWidth="3" />
      <rect x="24" y="58" width="10" height="36" rx="5" fill={fill} stroke={stroke} strokeWidth="3" />
      <rect x="38" y="58" width="10" height="36" rx="5" fill={fill} stroke={stroke} strokeWidth="3" />
      <path
        d="M21 42c0-8 7-13 15-13s15 5 15 13v13c0 5-4 9-9 9H30c-5 0-9-4-9-9V42Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="36" cy="15" r="11" fill={fill} stroke={stroke} strokeWidth="3" />
    </>
  )

  return (
    <svg
      viewBox="0 0 72 100"
      preserveAspectRatio="xMidYMax meet"
      className="h-full w-full overflow-visible"
      aria-hidden="true"
    >
      {tone === 'out' ? null : (
        <ellipse cx="36" cy="97" rx="24" ry="3" fill="#0c1a14" opacity="0.12" />
      )}
      {tone === 'answering' ? <g className="animate-rider">{body}</g> : body}
    </svg>
  )
}

function Windows({ grow }: { grow: string }) {
  return (
    <div
      className={`relative flex min-h-12 shrink basis-0 items-stretch gap-1.5 bg-ink px-2 pt-1.5 sm:gap-2 sm:px-3 ${grow}`}
    >
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          className={`relative flex-1 overflow-hidden rounded-t-lg border-2 border-b-0 border-ink bg-gradient-to-b from-[#f0fad9] via-[#dcefb4] to-[#b9d981] ${
            index === 3 ? 'hidden sm:block' : ''
          }`}
          aria-hidden="true"
        >
          <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-white/85 sm:h-2.5 sm:w-2.5" />
          <span className="absolute left-[15%] top-1.5 h-1.5 w-5 rounded-full bg-white/85 sm:top-2 sm:h-2 sm:w-7" />
          <span className="absolute left-[27%] top-2.5 h-1.5 w-3.5 rounded-full bg-white/75 sm:top-3.5 sm:h-2 sm:w-5" />
          <svg
            className="absolute inset-x-0 bottom-0 h-[58%] w-full"
            viewBox="0 0 100 26"
            preserveAspectRatio="none"
          >
            <path d="M0 26V15h11v-5h7v7h10V9h9v8h8V4h13v13h8V9h11v7h10V12h13v14Z" fill="#8fbe54" opacity="0.55" />
            <path d="M0 26V21h9v-4h8v6h12V17h11v6h9v-8h12v8h11V19h13v-5h10v12Z" fill="#6d9f3a" opacity="0.45" />
          </svg>
          <span className="absolute inset-x-0 bottom-0 h-px bg-line-bright/80" />
        </div>
      ))}
    </div>
  )
}

/** Subway-car interior status board: one figure per player. */
export function TrainCar({
  players,
  currentPlayerId,
  deadlineAt,
  serverNow,
  totalSeconds,
  active,
  latestAnswer,
}: TrainCarProps) {
  const ordered = [...players].sort((a, b) => a.seat_order - b.seat_order)
  const aliveCount = ordered.filter((player) => player.status === 'alive').length
  const dense = ordered.length > 6
  const { seconds, expired, tone } = useCountdown({
    deadlineAt,
    serverNow,
    totalSeconds,
    active,
  })

  const figureHeight =
    ordered.length <= 4
      ? 'h-28 sm:h-32 lg:h-40'
      : ordered.length <= 6
        ? 'h-24 sm:h-28 lg:h-36'
        : 'h-16 sm:h-20 lg:h-28'

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 bg-ink px-2.5 py-1.5">
        <span className="station-badge h-5 rounded-full border-line bg-line px-2 text-[9px] font-bold text-ink sm:h-6 sm:text-[10px]">
          山手線
        </span>
        <span className="flex flex-1 items-center gap-1 px-1" aria-hidden="true">
          <span className="h-[2px] flex-1 border-t-2 border-dotted border-paper-3/35" />
        </span>
        <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] font-bold leading-none text-paper sm:text-[11px]">
          存活 <span className="text-line-bright">{aliveCount}</span>/{ordered.length}
        </span>
      </div>

      <Windows grow={dense ? 'flex-[3]' : 'flex-[2]'} />
      <div className="h-1.5 shrink-0 border-y-2 border-ink bg-line sm:h-2" aria-hidden="true" />

      <div
        className={`relative flex min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#f2f6e8] to-[#e3ecd3] ${
          dense ? 'flex-[4]' : 'flex-[5]'
        }`}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <span className="absolute inset-y-0 left-1/4 w-px bg-ink/5" />
          <span className="absolute inset-y-0 left-1/2 w-px bg-ink/5" />
          <span className="absolute inset-y-0 left-3/4 w-px bg-ink/5" />
          <div className="absolute inset-x-2 top-2 h-[4px] rounded-full bg-ink/80 sm:inset-x-4 sm:top-3" />
          <div className="absolute inset-x-2 top-[10px] flex justify-around sm:inset-x-4 sm:top-[14px]">
            {Array.from({ length: 7 }).map((_, index) => (
              <span key={index} className="flex flex-col items-center">
                <span className="h-4 w-[2px] bg-ink/45 sm:h-5" />
                <span className="h-3 w-3 rounded-full border-2 border-ink/65 sm:h-3.5 sm:w-3.5" />
              </span>
            ))}
          </div>
        </div>

        <ul
          className={`relative z-10 flex min-h-0 flex-1 items-end justify-center pb-1.5 pt-1 ${
            dense ? 'gap-0 px-1.5' : 'gap-0.5 px-2 sm:gap-3 sm:px-4'
          }`}
        >
          {ordered.map((player, index) => {
            const isOut = player.status !== 'alive'
            const isCurrent = !isOut && player.id === currentPlayerId
            const toneName: FigureTone = isOut
              ? 'out'
              : isCurrent
                ? 'answering'
                : player.is_me
                  ? 'self'
                  : 'alive'
            // Knocked-out riders topple outward like dominoes. Rotating about the feet sends
            // the body mostly to one side, so the translate recentres the fallen figure in
            // its own slot and keeps it inside the car frame at every breakpoint.
            const fallsRight = ordered.length > 1 && index >= ordered.length / 2
            const tipDirection = dense
              ? fallsRight
                ? 'translate-x-[-13px] translate-y-0 sm:translate-x-[-17px] lg:translate-x-[-23px] scale-[0.45] rotate-[68deg]'
                : 'translate-x-[13px] translate-y-0 sm:translate-x-[17px] lg:translate-x-[23px] scale-[0.45] -rotate-[68deg]'
              : fallsRight
                ? 'translate-x-[-32px] translate-y-0 sm:translate-x-[-37px] lg:translate-x-[-28px] scale-[0.62] rotate-[68deg] lg:scale-[0.38]'
                : 'translate-x-[32px] translate-y-0 sm:translate-x-[37px] lg:translate-x-[28px] scale-[0.62] -rotate-[68deg] lg:scale-[0.38]'
            const reason = player.elimination_reason
              ? REASON_SHORT[player.elimination_reason]
              : player.status === 'left'
                ? '离开'
                : null
            const statusText = isOut
              ? (player.elimination_reason ? REASON_LABEL[player.elimination_reason] : '已离开')
              : isCurrent
                ? '正在作答'
                : '存活'

            return (
              <li
                key={player.id}
                className={`flex min-w-0 flex-1 flex-col items-center justify-end ${
                  dense ? 'max-w-[44px] sm:max-w-[68px]' : 'max-w-[84px] sm:max-w-[124px]'
                }`}
                aria-label={`${player.nickname}：${statusText}`}
              >
                <div className="relative flex h-9 w-full shrink-0 items-end justify-center">
                  {isCurrent && (
                    <div className="relative z-20 flex flex-col items-center">
                      <span
                        className={`station-badge flex h-6 items-center gap-0.5 rounded-full px-1.5 font-mono text-[11px] font-bold shadow-[2px_2px_0_0_#0c1a14] sm:h-7 sm:px-2 sm:text-xs ${
                          BUBBLE_TONE[tone]
                        } ${tone === 'danger' && !expired ? 'animate-pulse' : ''}`}
                        aria-hidden="true"
                      >
                        {seconds}
                        <span className="text-[9px] font-semibold leading-none">秒</span>
                      </span>
                      <span
                        className={`-mt-px h-1.5 w-1.5 rotate-45 border-b-2 border-r-2 border-ink ${
                          BUBBLE_TONE[tone].split(' ')[0]
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  )}

                  {latestAnswer && latestAnswer.player_id === player.id && (
                    <div
                      className={`absolute bottom-0 z-30 flex flex-col ${
                        ordered.length > 1 && index === 0
                          ? 'left-0 items-start'
                          : ordered.length > 1 && index === ordered.length - 1
                            ? 'right-0 items-end'
                            : 'left-1/2 -translate-x-1/2 items-center'
                      }`}
                    >
                      <span
                        className={`flex max-w-[6.5rem] items-center gap-1 rounded-lg border-2 border-ink px-1.5 py-0.5 text-[10px] font-black leading-tight shadow-[2px_2px_0_0_#0c1a14] sm:max-w-[9.5rem] sm:px-2 sm:py-1 sm:text-xs ${
                          ANSWER_BUBBLE_STYLE[latestAnswer.result]
                        }`}
                        aria-label={`${player.nickname}${
                          latestAnswer.submitted_answer
                            ? ` 回答「${latestAnswer.submitted_answer}」`
                            : ''
                        }，${ANSWER_RESULT_LABEL[latestAnswer.result]}`}
                      >
                        <span className="min-w-0 break-words text-left">
                          {latestAnswer.submitted_answer?.trim() ||
                            ANSWER_RESULT_LABEL[latestAnswer.result]}
                        </span>
                        <span className="shrink-0 font-mono" aria-hidden="true">
                          {ANSWER_RESULT_MARK[latestAnswer.result]}
                        </span>
                      </span>
                      <span
                        className={`-mt-px h-1.5 w-1.5 rotate-45 border-b-2 border-r-2 border-ink ${
                          ANSWER_BUBBLE_STYLE[latestAnswer.result].split(' ')[0]
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </div>

                <div
                  className={`w-full shrink-0 origin-bottom transition-transform duration-500 ease-out ${figureHeight} ${
                    isOut ? `z-0 ${tipDirection}` : 'z-10'
                  }`}
                >
                  <Figure tone={toneName} />
                </div>

                <div
                  className={`relative z-10 mt-1 flex max-w-full items-center justify-center gap-1 leading-none ${
                    dense
                      ? 'h-4'
                      : `h-5 rounded-[4px] border px-1 sm:h-6 sm:px-1.5 ${
                          isOut
                            ? 'border-moss/35 bg-paper-3/50 text-moss'
                            : isCurrent
                              ? 'border-ink bg-line-bright text-ink shadow-[2px_2px_0_0_#0c1a14]'
                              : 'border-ink/65 bg-white text-ink-3'
                        }`
                  }`}
                >
                  {player.is_me && (
                    <span className="shrink-0 rounded-[2px] bg-ink px-0.5 text-[8px] font-bold leading-[1.5] text-paper">
                      你
                    </span>
                  )}
                  <span
                    className={`min-w-0 truncate text-[10px] font-black leading-none sm:text-[11px] ${
                      dense
                        ? isOut
                          ? 'text-moss'
                          : isCurrent
                            ? 'text-ink'
                            : 'text-ink-3'
                        : ''
                    }`}
                  >
                    {player.nickname}
                  </span>
                  {isOut && reason && !dense && (
                    <span className="shrink-0 font-mono text-[9px] font-bold leading-none">·{reason}</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="relative h-3.5 shrink-0 bg-ink sm:h-4" aria-hidden="true">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-line-deep" />
      </div>
    </div>
  )
}