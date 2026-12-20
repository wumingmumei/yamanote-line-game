import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { stationForSeat } from '../data/stations'
import { errorMessage } from '../i18n/errors'
import { REASON_LABEL } from '../i18n/labels'
import { submitAnswer } from '../services/game'
import type { AnswerRecord, GameState } from '../types/game'
import { CountdownPill, CountdownStrip } from './Countdown'
import { LoopLine } from './LoopLine'
import { Notice } from './Notice'
import { TrainCar } from './TrainCar'

interface GameViewProps {
  state: GameState
  serverNow: () => number
  onApplyState: (next: GameState) => void
  onRefresh: () => Promise<void>
}

const BANNER_STYLE: Record<AnswerRecord['result'], string> = {
  correct: 'border-line-deep bg-[#eef7d8]',
  wrong: 'border-signal bg-[#fde8e6]',
  duplicate: 'border-amber bg-[#fdf3df]',
  timeout: 'border-ink bg-paper-2',
}

const BANNER_DOT: Record<AnswerRecord['result'], string> = {
  correct: 'bg-line-deep',
  wrong: 'bg-signal',
  duplicate: 'bg-amber',
  timeout: 'bg-ink',
}

const BANNER_RESULT: Record<AnswerRecord['result'], string> = {
  correct: '答对了',
  wrong: '答错了',
  duplicate: '重复了',
  timeout: '超时了',
}

function LatestAnswerBanner({
  answer,
  meId,
}: {
  answer: AnswerRecord
  meId: string | null | undefined
}) {
  const who = answer.player_id === meId ? '你' : answer.nickname

  return (
    <div
      className={`sign-panel-flat flex items-center gap-2 rounded-lg px-2.5 py-1.5 sm:gap-2.5 sm:px-3 sm:py-2 ${BANNER_STYLE[answer.result]}`}
      role="status"
      aria-live="polite"
    >
      <span
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${BANNER_DOT[answer.result]}`}
        aria-hidden="true"
      />
      <p className="min-w-0 truncate text-[13px] font-black leading-snug text-ink sm:text-base">
        {who}
        {BANNER_RESULT[answer.result]}
      </p>
    </div>
  )
}

export function GameView({
  state,
  serverNow,
  onApplyState,
  onRefresh,
}: GameViewProps) {
  const { room, players, me, answers } = state
  const inputRef = useRef<HTMLInputElement | null>(null)

  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const alivePlayers = players.filter((player) => player.status === 'alive')
  const currentPlayer = players.find(
    (player) => player.id === room.current_player_id,
  )
  const myPlayer = players.find((player) => player.id === me?.player_id)
  const myEliminationReason = myPlayer?.elimination_reason
    ? REASON_LABEL[myPlayer.elimination_reason]
    : null
  const isMyTurn =
    room.status === 'playing' &&
    me?.status === 'alive' &&
    room.current_player_id === me?.player_id

  const latestAnswer =
    answers.length > 0
      ? [...answers].sort((a, b) => b.turn_number - a.turn_number)[0]
      : null

  const countdown = {
    deadlineAt: room.deadline_at,
    serverNow,
    totalSeconds: room.turn_duration,
    active: room.status === 'playing',
  }

  useEffect(() => {
    setAnswer('')
    setSubmitError(null)
  }, [room.round_number, room.turn_number])

  useEffect(() => {
    if (!isMyTurn) return
    const finePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches
    if (finePointer) {
      inputRef.current?.focus()
    }
  }, [isMyTurn, room.round_number, room.turn_number])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!isMyTurn || submitting) return
    const value = answer.trim()
    if (!value) {
      setSubmitError('请输入答案后再提交。')
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const next = await submitAnswer(room.id, value)
      onApplyState(next)
      setAnswer('')
    } catch (caught: unknown) {
      setSubmitError(errorMessage(caught))
      void onRefresh()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3">
      <section className="sign-panel shrink-0 overflow-hidden">
        <div className="flex flex-col gap-2 p-3 sm:gap-3 sm:p-4 lg:flex-row lg:items-center lg:gap-4">
          <div className="min-w-0 flex-1">
            <p className="eyebrow hidden sm:block">TOPIC · 当前主题</p>
            <div className="flex items-center justify-between gap-2 sm:mt-0.5 sm:flex-wrap sm:justify-start">
              <h2 className="min-w-0 truncate text-lg font-black leading-tight text-ink sm:text-2xl">
                {room.topic.name}
              </h2>
              <span className="station-badge h-5 shrink-0 rounded-md bg-paper-2 px-1.5 text-[10px] text-ink sm:h-6 sm:px-2">
                第 {room.round_number} 轮 · 第 {room.turn_number} 回合
              </span>
            </div>
            <p className="hidden text-sm font-medium leading-relaxed text-moss sm:line-clamp-1 sm:block">
              {room.topic.description}
            </p>
          </div>
          <CountdownStrip
            {...countdown}
            className="w-full shrink-0 lg:w-[320px]"
          />
        </div>
      </section>

      <div className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-3 lg:flex-row">
        <div className="contents lg:flex lg:min-h-0 lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-3">
          {latestAnswer && (
            <div className="order-1 lg:order-none lg:shrink-0">
              <LatestAnswerBanner answer={latestAnswer} meId={me?.player_id} />
            </div>
          )}

          <section className="sign-panel order-2 shrink-0 p-2.5 sm:p-4 lg:order-none">
            {isMyTurn ? (
              <div className="rounded-lg border-2 border-ink bg-line p-2.5 shadow-[3px_3px_0_0_#0c1a14] sm:p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-base font-black text-ink sm:text-xl">
                      轮到你了！
                    </p>
                    <CountdownPill {...countdown} />
                  </div>
                  <span className="font-mono text-[11px] font-bold text-ink-3 sm:text-xs">
                    {myPlayer
                      ? `座位 ${stationForSeat(myPlayer.seat_order).code}`
                      : ''}{' '}
                    · 存活 {alivePlayers.length} 人
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-ink-3 sm:mt-1 sm:text-sm">
                  主题「{room.topic.name}」：说出一个还没被答过的标准答案。
                </p>

                <form onSubmit={handleSubmit} className="mt-2 sm:mt-2.5">
                  <div className="flex items-center gap-2">
                    <label htmlFor="answer-input" className="sr-only">
                      你的答案
                    </label>
                    <input
                      id="answer-input"
                      ref={inputRef}
                      className="field min-w-0 flex-1 text-base font-bold sm:text-lg"
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                      placeholder="例如：新宿"
                      maxLength={60}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      enterKeyHint="send"
                      disabled={submitting}
                    />
                    <button
                      type="submit"
                      className="btn btn-ink shrink-0 px-3 sm:min-w-32 sm:px-4"
                      disabled={submitting || answer.trim().length === 0}
                    >
                      {submitting ? '提交中…' : '提交答案'}
                    </button>
                  </div>
                  <p className="mt-1.5 hidden text-[11px] font-semibold leading-relaxed text-ink-3 sm:block">
                    每回合只能提交一次；答错、重复或超时都会立即淘汰。
                    忽略大小写、全半角与空格，允许的别名以服务端答案库为准。
                  </p>
                  <p className="mt-1.5 text-[11px] font-semibold leading-snug text-ink-3 sm:hidden">
                    每回合只能提交一次；答错、重复或超时即淘汰。
                  </p>
                  {submitError && (
                    <Notice tone="error" className="mt-2">
                      {submitError}
                    </Notice>
                  )}
                </form>
              </div>
            ) : me && me.status !== 'alive' ? (
              <div className="rounded-lg border-2 border-dashed border-paper-3 bg-paper-2 p-2.5 sm:p-3">
                <p className="text-base font-black text-ink-3">
                  你已被淘汰，正在观战
                </p>
                <p className="mt-1 text-[13px] font-medium text-moss sm:text-sm">
                  {myEliminationReason
                    ? `淘汰原因：${myEliminationReason}。等待其他玩家分出胜负。`
                    : '等待其他玩家分出胜负。'}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border-2 border-ink bg-white p-2.5 sm:p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="eyebrow">NOW PLAYING · 当前作答</p>
                    <p className="mt-0.5 text-base font-black text-ink sm:text-xl">
                      等待 {currentPlayer?.nickname ?? '下一位玩家'} 作答…
                    </p>
                  </div>
                  <CountdownPill {...countdown} />
                </div>
                <p className="mt-1 text-[11px] font-medium text-moss sm:text-sm">
                  {currentPlayer?.online === false
                    ? '对方当前离线，超时后服务端会自动淘汰并轮到下一名存活玩家。'
                    : '答对后按座位顺序轮到下一名存活玩家；被淘汰的玩家会自动跳过。'}
                </p>
              </div>
            )}
          </section>

          <section className="sign-panel order-4 hidden min-h-0 flex-1 flex-col p-4 lg:order-none lg:flex">
            <div className="flex shrink-0 items-center justify-between gap-2">
              <p className="eyebrow">MEMORY · 记忆挑战</p>
              <span className="station-badge h-6 rounded-md bg-ink px-2 text-[10px] text-paper">
                已说出 {answers.length} 个答案
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 py-4 text-center">
              <p className="text-2xl font-black text-ink">靠记忆打赢这一局</p>
              <p className="max-w-md text-sm font-medium leading-relaxed text-moss">
                游戏中不会显示答题记录，只提示上一回合的结果。
                记住别人说过的答案，别重复、别超时。
              </p>
            </div>
          </section>
        </div>

        <aside className="contents lg:flex lg:min-h-0 lg:w-[320px] lg:shrink-0 lg:flex-col lg:gap-3">
          <section className="sign-panel order-3 flex min-h-0 flex-1 flex-col overflow-hidden p-0 lg:order-none">
            <TrainCar
              players={players}
              currentPlayerId={room.current_player_id}
              deadlineAt={room.deadline_at}
              serverNow={serverNow}
              totalSeconds={room.turn_duration}
              active={room.status === 'playing'}
            />
          </section>

          <section className="sign-panel hidden shrink-0 overflow-hidden bg-ink p-3 lg:block">
            <LoopLine
              tone="dark"
              players={players}
              currentPlayerId={room.current_player_id}
              centerTitle={`${alivePlayers.length}`}
              centerSubtitle="ALIVE · 存活人数"
              className="mx-auto w-full max-w-[150px]"
            />
            <p className="eyebrow mt-1 text-center text-[10px] text-paper-3">
              山手線 · 圆圈数字为座位号
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
