import { stationForSeat } from '../data/stations'
import type { PlayerState } from '../types/game'

interface SeatListProps {
  players: PlayerState[]
  maxPlayers: number
}

export function SeatList({ players, maxPlayers }: SeatListProps) {
  const active = players
    .filter((player) => player.status !== 'left')
    .sort((a, b) => a.seat_order - b.seat_order)
  const emptySeats = Math.max(0, maxPlayers - active.length)

  return (
    <ul className="flex flex-col gap-2.5">
      {active.map((player) => {
        const station = stationForSeat(player.seat_order)
        return (
          <li
            key={player.id}
            className={`flex items-center gap-3 rounded-lg border-2 border-ink px-3 py-2.5 ${
              player.is_me ? 'bg-[#f1f8dd]' : 'bg-white'
            }`}
          >
            <div className="flex w-14 shrink-0 flex-col items-center rounded-md border-2 border-ink bg-line px-1 py-1 leading-none">
              <span className="font-mono text-[10px] font-semibold text-ink-3">
                {station.code}
              </span>
              <span className="mt-0.5 text-[11px] font-bold text-ink">
                {station.name}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-base font-bold text-ink">
                  {player.nickname}
                </span>
                {player.is_host && (
                  <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold leading-none text-paper">
                    房主
                  </span>
                )}
                {player.is_me && (
                  <span className="rounded border border-ink bg-paper px-1.5 py-0.5 text-[10px] font-bold leading-none text-ink">
                    你
                  </span>
                )}
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-moss">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    player.online ? 'bg-line-deep' : 'bg-paper-3'
                  }`}
                  aria-hidden
                />
                {player.online ? '在线' : '离线'} · 座位 {player.seat_order + 1}
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-moss">
              {station.code}
            </span>
          </li>
        )
      })}

      {Array.from({ length: emptySeats }).map((_, index) => {
        const seatOrder = active.length + index
        const station = stationForSeat(seatOrder)
        return (
          <li
            key={`empty-${seatOrder}`}
            className="flex items-center gap-3 rounded-lg border-2 border-dashed border-paper-3 px-3 py-2.5 text-moss"
          >
            <div className="flex w-14 shrink-0 flex-col items-center rounded-md border-2 border-dashed border-paper-3 px-1 py-1 leading-none">
              <span className="font-mono text-[10px] font-semibold">
                {station.code}
              </span>
              <span className="mt-0.5 text-[11px] font-bold">
                {station.name}
              </span>
            </div>
            <span className="text-sm font-medium">空位 · 等待加入</span>
          </li>
        )
      })}
    </ul>
  )
}
