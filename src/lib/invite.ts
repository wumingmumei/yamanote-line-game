import type { GameRoom } from '../types/game'

export function roomInviteUrl(roomCode: string): string {
  const path = `${import.meta.env.BASE_URL}?code=${encodeURIComponent(roomCode)}`
  return new URL(path, window.location.origin).toString()
}

export function buildRoomInvite(
  room: Pick<
    GameRoom,
    'room_code' | 'topic' | 'turn_duration' | 'max_players'
  >,
): string {
  return [
    `【山手线游戏】邀请你加入房间 ${room.room_code}`,
    `主题：${room.topic.name} —— ${room.topic.description}`,
    `房间号：${room.room_code} ｜ 每回合 ${room.turn_duration} 秒 ｜ 最多 ${room.max_players} 人`,
    `点链接直接入座：${roomInviteUrl(room.room_code)}`,
  ].join('\n')
}
