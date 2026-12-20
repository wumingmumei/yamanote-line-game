import { useEffect, useState } from 'react'
import { STATIONS } from '../data/stations'
import type { PlayerState } from '../types/game'

const CENTER = 200
const RADIUS = 148

function polar(angleDeg: number, radius: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: CENTER + radius * Math.cos(rad),
    y: CENTER + radius * Math.sin(rad),
  }
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return reduced
}

interface LoopLineProps {
  tone?: 'dark' | 'light'
  players?: PlayerState[]
  currentPlayerId?: string | null
  centerTitle?: string
  centerSubtitle?: string
  className?: string
}

export function LoopLine({
  tone = 'light',
  players,
  currentPlayerId = null,
  centerTitle = '山手線',
  centerSubtitle = 'YAMANOTE LINE · 30 STATIONS',
  className = '',
}: LoopLineProps) {
  const reducedMotion = usePrefersReducedMotion()
  const dark = tone === 'dark'

  const ringColor = dark ? '#9bc53d' : '#5a7f16'
  const idleDotFill = dark ? '#0c1a14' : '#fbfdf7'
  const idleDotStroke = dark ? '#9bc53d' : '#0c1a14'
  const titleColor = dark ? '#f3f6ee' : '#0c1a14'
  const subtitleColor = dark ? '#9bb0a3' : '#5e7467'

  const occupied = new Map<number, PlayerState>()
  if (players) {
    for (const player of players) {
      if (player.status === 'left') continue
      const seatIndex =
        ((player.seat_order % STATIONS.length) + STATIONS.length) %
        STATIONS.length
      if (!occupied.has(seatIndex)) occupied.set(seatIndex, player)
    }
  }

  const hasPlayers = Boolean(players && players.length > 0)

  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      role="img"
      aria-label="山手线环线示意图"
    >
      <circle
        cx={CENTER}
        cy={CENTER}
        r={RADIUS}
        fill="none"
        stroke={ringColor}
        strokeWidth={10}
      />
      <circle
        cx={CENTER}
        cy={CENTER}
        r={RADIUS - 22}
        fill="none"
        stroke={ringColor}
        strokeOpacity={0.28}
        strokeWidth={1}
        strokeDasharray="3 6"
      />

      {!hasPlayers && !reducedMotion && (
        <circle r={4.5} fill={dark ? '#f3f6ee' : '#0c1a14'}>
          <animateMotion
            dur="22s"
            repeatCount="indefinite"
            path="M 200 52 A 148 148 0 1 1 200 348 A 148 148 0 1 1 200 52"
          />
        </circle>
      )}

      {STATIONS.map((station, index) => {
        const { x, y } = polar(index * 12 - 90, RADIUS)
        const player = occupied.get(index)

        if (!player) {
          return (
            <circle
              key={station.code}
              cx={x}
              cy={y}
              r={hasPlayers ? 4.5 : 5.5}
              fill={idleDotFill}
              stroke={idleDotStroke}
              strokeWidth={hasPlayers ? 2 : 3}
            />
          )
        }

        const isCurrent = player.id === currentPlayerId
        const isAlive = player.status === 'alive'
        const fill = isAlive
          ? dark
            ? '#b9e04a'
            : '#9bc53d'
          : dark
            ? '#2a4034'
            : '#d3ddc7'
        const stroke =
          isCurrent && !dark ? '#0c1a14' : dark ? '#0c1a14' : '#0c1a14'
        const labelColor = isAlive
          ? '#0c1a14'
          : dark
            ? '#9bb0a3'
            : '#5e7467'

        return (
          <g key={station.code}>
            {isCurrent && (
              <circle
                cx={x}
                cy={y}
                r={14}
                fill="none"
                stroke={dark ? '#b9e04a' : '#0c1a14'}
                strokeWidth={2}
                className="animate-pulse-ring"
              />
            )}
            <circle
              cx={x}
              cy={y}
              r={10.5}
              fill={fill}
              stroke={stroke}
              strokeWidth={2}
            />
            <text
              x={x}
              y={y + 3.5}
              textAnchor="middle"
              fontFamily="'IBM Plex Mono', monospace"
              fontSize={10}
              fontWeight={700}
              fill={labelColor}
            >
              {player.seat_order + 1}
            </text>
          </g>
        )
      })}

      <text
        x={CENTER}
        y={CENTER - 4}
        textAnchor="middle"
        fontSize="30"
        fontWeight={900}
        fill={titleColor}
      >
        {centerTitle}
      </text>
      <text
        x={CENTER}
        y={CENTER + 22}
        textAnchor="middle"
        fontFamily="'IBM Plex Mono', monospace"
        fontSize="10.5"
        fontWeight={600}
        letterSpacing="0.14em"
        fill={subtitleColor}
      >
        {centerSubtitle}
      </text>
    </svg>
  )
}
