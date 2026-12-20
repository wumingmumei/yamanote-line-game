export type RoomStatus = 'waiting' | 'playing' | 'finished'
export type PlayerStatus = 'alive' | 'eliminated' | 'left'
export type AnswerResult = 'correct' | 'wrong' | 'duplicate' | 'timeout'
export type EliminationReason =
  | 'wrong_answer'
  | 'duplicate_answer'
  | 'timeout'
  | 'left_game'

export interface Topic {
  id: string
  name: string
  description: string
}

export interface GameRoom {
  id: string
  room_code: string
  host_player_id: string | null
  topic: Topic
  status: RoomStatus
  max_players: number
  turn_duration: number
  round_number: number
  turn_number: number
  current_player_id: string | null
  turn_started_at: string | null
  deadline_at: string | null
  winner_player_id: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
}

export interface MeState {
  player_id: string
  nickname: string
  status: PlayerStatus
  is_host: boolean
}

export interface PlayerState {
  id: string
  nickname: string
  seat_order: number
  status: PlayerStatus
  is_host: boolean
  is_me: boolean
  joined_at: string
  eliminated_at: string | null
  elimination_reason: EliminationReason | null
  eliminated_turn: number | null
  left_at: string | null
  online: boolean
}

export interface AnswerRecord {
  id: string
  player_id: string
  nickname: string
  turn_number: number
  submitted_answer: string | null
  result: AnswerResult
  elimination_reason: EliminationReason | null
  submitted_at: string
  response_time_ms: number | null
  canonical_answer: string | null
}

export interface GameState {
  server_now: string
  room: GameRoom
  me: MeState | null
  players: PlayerState[]
  answers: AnswerRecord[]
}

export interface JoinResult {
  room_id: string
  room_code: string
  player_id: string
  state: GameState
}

export interface LeaveResult {
  room_deleted: boolean
  state?: GameState
}
