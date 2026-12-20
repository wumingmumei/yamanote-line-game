export class AppError extends Error {
  code: string

  constructor(code: string, message?: string) {
    super(message ?? code)
    this.name = 'AppError'
    this.code = code
  }
}

const ERROR_MESSAGES: Record<string, string> = {
  SUPABASE_NOT_CONFIGURED: '尚未配置 Supabase 环境变量，请检查 .env.local。',
  AUTH_FAILED: '匿名登录失败，请检查 Supabase Anonymous Auth 是否已开启。',
  NOT_AUTHENTICATED: '登录状态已失效，请刷新页面重试。',
  ROOM_NOT_FOUND: '找不到这个房间，请检查房间号是否正确。',
  NOT_IN_ROOM: '你已经不在这个房间中。',
  INVALID_NICKNAME: '昵称长度需要在 1–16 个字符之间。',
  INVALID_SETTINGS: '房间设置不合法，请检查人数与答题时限。',
  TOPIC_NOT_FOUND: '所选主题不存在或已下架。',
  RATE_LIMITED: '操作太频繁了，请稍等一会儿再试。',
  ROOM_CODE_GENERATION_FAILED: '生成房间号失败，请重试。',
  ROOM_ALREADY_STARTED: '游戏已经开始，无法加入或修改设置。',
  ROOM_FULL: '房间人数已满。',
  NICKNAME_TAKEN: '这个昵称在房间内已被使用，换一个吧。',
  NOT_HOST: '只有房主可以执行这个操作。',
  MAX_PLAYERS_BELOW_CURRENT: '人数上限不能小于当前房间内的玩家数。',
  NOT_ENOUGH_PLAYERS: '至少需要 2 名玩家才能开始游戏。',
  ROOM_NOT_FINISHED: '当前对局尚未结束。',
  GAME_NOT_PLAYING: '游戏当前不在进行中。',
  NOT_YOUR_TURN: '还没轮到你作答。',
  PLAYER_ELIMINATED: '你已经被淘汰，无法继续作答。',
  EMPTY_ANSWER: '请输入答案后再提交。',
  UNKNOWN_ERROR: '操作失败，请稍后重试。',
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error
  }

  const raw =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message ?? '')
      : String(error ?? '')
  const code = raw.split('\n')[0].trim()

  if (code in ERROR_MESSAGES) {
    return new AppError(code)
  }
  return new AppError('UNKNOWN_ERROR', code || undefined)
}

export function errorMessage(error: unknown): string {
  const appError = toAppError(error)
  return ERROR_MESSAGES[appError.code] ?? ERROR_MESSAGES.UNKNOWN_ERROR
}

export function errorCode(error: unknown): string {
  return toAppError(error).code
}

export function friendlyMessageForCode(code: string): string {
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES.UNKNOWN_ERROR
}
