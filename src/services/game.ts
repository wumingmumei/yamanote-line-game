import type {
  GameState,
  JoinResult,
  LeaveResult,
  Topic,
} from '../types/game'
import { callRpc } from './rpc'

export function listTopics(): Promise<Topic[]> {
  return callRpc<Topic[]>('list_topics')
}

export function createRoom(params: {
  nickname: string
  topicId: string
  turnDuration: number
  maxPlayers: number
}): Promise<JoinResult> {
  return callRpc<JoinResult>('create_room', {
    p_nickname: params.nickname,
    p_topic_id: params.topicId,
    p_turn_duration: params.turnDuration,
    p_max_players: params.maxPlayers,
  })
}

export function joinRoom(
  roomCode: string,
  nickname: string,
): Promise<JoinResult> {
  return callRpc<JoinResult>('join_room', {
    p_room_code: roomCode,
    p_nickname: nickname,
  })
}

export function leaveRoom(roomId: string): Promise<LeaveResult> {
  return callRpc<LeaveResult>('leave_room', { p_room_id: roomId })
}

export function updateRoomSettings(params: {
  roomId: string
  topicId: string
  turnDuration: number
  maxPlayers: number
}): Promise<GameState> {
  return callRpc<GameState>('update_room_settings', {
    p_room_id: params.roomId,
    p_topic_id: params.topicId,
    p_turn_duration: params.turnDuration,
    p_max_players: params.maxPlayers,
  })
}

export function startGame(roomId: string): Promise<GameState> {
  return callRpc<GameState>('start_game', { p_room_id: roomId })
}

export function restartGame(roomId: string): Promise<GameState> {
  return callRpc<GameState>('restart_game', { p_room_id: roomId })
}

export function submitAnswer(
  roomId: string,
  answer: string,
): Promise<GameState> {
  return callRpc<GameState>('submit_answer', {
    p_room_id: roomId,
    p_answer: answer,
  })
}

export function processTimeout(roomId: string): Promise<GameState> {
  return callRpc<GameState>('process_timeout', { p_room_id: roomId })
}

export function getGameState(roomId: string): Promise<GameState> {
  return callRpc<GameState>('get_game_state', { p_room_id: roomId })
}

export function heartbeat(
  roomId: string,
): Promise<{ server_now: string }> {
  return callRpc<{ server_now: string }>('heartbeat', {
    p_room_id: roomId,
  })
}
