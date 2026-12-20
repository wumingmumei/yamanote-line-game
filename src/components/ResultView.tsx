import { useState } from 'react'
import { stationForSeat } from '../data/stations'
import { errorMessage } from '../i18n/errors'
import { PLAYER_STATUS_LABEL, REASON_LABEL } from '../i18n/labels'
import { restartGame } from '../services/game'
import type { GameState, PlayerState } from '../types/game'
import { AnswerLog } from './AnswerLog'
import { LoopLine } from './LoopLine'
import { Notice } from './Notice'

interface ResultViewProps {
  state: GameState
  onApplyState: (next: GameState) => void
  onLeave: () => void
  leaving: boolean
}

function rankScore(player: PlayerState, winnerId: string | null): number {
  if (player.id === winnerId) return 3
  if (player.status === 'alive') return 2
  if (player.status === 'eliminated') return 1
  return 0
}

function outTime(player: PlayerState): number {
  const iso = player.eliminated_at ?? player.left_at
  return iso ? Date.parse(iso) : 0
}

export function ResultView({
  state,
  onApplyState,
  onLeave,
  leaving,
}: ResultViewProps) {
  const { room, players, answers, me } = state
  const isHost = Boolean(me?.is_host)

  const [restarting, setRestarting] = useState(false)
  const [restartError, setRestartError] = useState<string | null>(null)

  const winner =
    players.find((player) => player.id === room.winner_player_id) ?? null
  const winnerStation = winner ? stationForSeat(winner.seat_order) : null

  const stats = new Map<string, { correct: number; total: number }>()
  for (const answer of answers) {
    const entry = stats.get(answer.player_id) ?? { correct: 0, total: 0 }
    entry.total += 1
    if (answer.result === 'correct') entry.correct += 1
    stats.set(answer.player_id, entry)
  }

  const ranked = [...players].sort((a, b) => {
    const diff = rankScore(b, winner?.id ?? null) - rankScore(a, winner?.id ?? null)
    if (diff !== 0) return diff
    if (rankScore(a, winner?.id ?? null) === 1) {
      return outTime(b) - outTime(a)
    }
    return a.seat_order - b.seat_order
  })

  const winnerStats = winner ? stats.get(winner.id) : undefined

  const handleRestart = async () => {
    if (restarting) return
    setRestarting(true)
    setRestartError(null)
    try {
      const next = await restartGame(room.id)
      onApplyState(next)
    } catch (caught: unknown) {
      setRestartError(errorMessage(caught))
      setRestarting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="sign-panel relative overflow-hidden bg-ink p-5 text-paper sm:p-7">
        <div className="absolute inset-x-0 top-0 h-2 bg-line" aria-hidden />
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
          <div className="min-w-0">
            <p className="eyebrow text-paper-3">WINNER · 本局优胜者</p>
            {winner ? (
              <>
                <h2 className="mt-2 break-words text-4xl font-black leading-tight text-line-bright sm:text-5xl">
                  {winner.nickname}
                </h2>
                <p className="mt-2.5 text-sm font-semibold text-paper-3">
                  {winnerStation
                    ? `座位 ${winnerStation.code} ${winnerStation.name} · `
                    : ''}
                  存活到最后
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="station-badge h-8 rounded-md bg-line px-2.5 text-xs text-ink">
                    答对 {winnerStats?.correct ?? 0} 次
                  </span>
                  <span className="station-badge h-8 rounded-md bg-ink-3 px-2.5 text-xs text-paper">
                    共作答 {winnerStats?.total ?? 0} 次
                  </span>
                  <span className="station-badge h-8 rounded-md bg-ink-3 px-2.5 text-xs text-paper">
                    第 {room.round_number} 轮
                  </span>
                </div>
              </>
            ) : (
              <h2 className="mt-2 text-3xl font-black leading-tight text-line-bright sm:text-4xl">
                本局无人存活
              </h2>
            )}
          </div>

          <LoopLine
            tone="dark"
            players={players}
            currentPlayerId={winner?.id ?? null}
            centerTitle={winner ? 'WIN' : 'END'}
            centerSubtitle="ROUND FINISHED"
            className="mx-auto w-full max-w-[230px]"
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <section className="sign-panel p-5 sm:p-6">
            <p className="eyebrow">FINAL RANKING · 最终排名</p>
            <h3 className="mt-1 text-lg font-black text-ink">
              玩家最终状态
              <span className="ml-2 font-mono text-sm font-semibold text-moss">
                {players.length} 人
              </span>
            </h3>

            <ol className="mt-4 flex flex-col gap-2.5">
              {ranked.map((player, index) => {
                const station = stationForSeat(player.seat_order)
                const entry = stats.get(player.id) ?? { correct: 0, total: 0 }
                const isWinner = player.id === winner?.id
                const reason =
                  player.elimination_reason !== null
                    ? `${REASON_LABEL[player.elimination_reason]}${
                        player.eliminated_turn
                          ? ` · 第 ${player.eliminated_turn} 回合`
                          : ''
                      }`
                    : PLAYER_STATUS_LABEL[player.status]

                return (
                  <li
                    key={player.id}
                    className={`rounded-lg border-2 border-ink px-3 py-2.5 ${
                      isWinner
                        ? 'bg-line'
                        : player.is_me
                          ? 'bg-[#f1f8dd]'
                          : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`station-badge h-10 w-10 shrink-0 rounded-lg text-sm ${
                          isWinner
                            ? 'bg-ink text-paper'
                            : 'bg-paper-2 text-ink'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-black text-ink">
                          <span className="truncate">{player.nickname}</span>
                          {player.is_me && (
                            <span className="rounded border border-ink bg-paper px-1.5 py-0.5 text-[10px] font-bold leading-none">
                              你
                            </span>
                          )}
                          {isWinner && (
                            <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold leading-none text-paper">
                              获胜
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-xs font-medium leading-snug text-moss">
                          {station.code} {station.name} ·{' '}
                          {isWinner ? '存活到最后' : reason}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[11px] font-semibold leading-relaxed text-moss">
                        <p>答对 {entry.correct}</p>
                        <p>作答 {entry.total}</p>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>

          <section className="sign-panel p-5 sm:p-6">
            <AnswerLog answers={answers} emptyHint="本局没有答题记录。" />
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <section className="sign-panel p-5 sm:p-6">
            <p className="eyebrow">NEXT · 下一步</p>
            <h3 className="mt-1 text-lg font-black text-ink">本局结束</h3>

            <div className="mt-4 flex flex-col gap-3">
              {restartError && <Notice tone="error">{restartError}</Notice>}

              {isHost ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary w-full"
                    onClick={handleRestart}
                    disabled={restarting}
                  >
                    {restarting ? '正在重置房间…' : '再来一局 · 回到等待大厅'}
                  </button>
                  <p className="text-xs font-medium leading-relaxed text-moss">
                    仍在房间内的玩家会保留座位回到等待大厅，
                    可以调整主题与设置后再开一局。
                  </p>
                </>
              ) : (
                <Notice tone="info">
                  等待房主决定是否再来一局。房主开始新一轮后，
                  你会自动回到等待大厅。
                </Notice>
              )}

              <button
                type="button"
                className="btn btn-danger w-full"
                onClick={onLeave}
                disabled={leaving}
              >
                {leaving ? '正在离开…' : '离开房间并返回首页'}
              </button>
            </div>
          </section>

          <section className="sign-panel-flat rounded-lg bg-paper-2 p-4 text-xs font-medium leading-relaxed text-ink-3">
            <p className="font-bold text-ink">成绩如何判定</p>
            <p className="mt-1">
              完整答题顺序、淘汰原因与胜负全部由服务端记录；
              被淘汰的玩家保留当时的答题记录与淘汰原因。
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
