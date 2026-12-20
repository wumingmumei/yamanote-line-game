import type {
  AnswerResult,
  EliminationReason,
  PlayerStatus,
  RoomStatus,
} from '../types/game'

export const RESULT_LABEL: Record<AnswerResult, string> = {
  correct: '正确',
  wrong: '错误',
  duplicate: '重复',
  timeout: '超时',
}

export const RESULT_TONE: Record<AnswerResult, string> = {
  correct: 'bg-line text-ink',
  wrong: 'bg-signal text-white',
  duplicate: 'bg-amber text-ink',
  timeout: 'bg-ink text-paper',
}

export const REASON_LABEL: Record<EliminationReason, string> = {
  wrong_answer: '回答错误',
  duplicate_answer: '答案重复',
  timeout: '回答超时',
  left_game: '主动离开',
}

export const PLAYER_STATUS_LABEL: Record<PlayerStatus, string> = {
  alive: '存活',
  eliminated: '已淘汰',
  left: '已离开',
}

export const ROOM_STATUS_LABEL: Record<RoomStatus, string> = {
  waiting: '等待中',
  playing: '进行中',
  finished: '已结束',
}
