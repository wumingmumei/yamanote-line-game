import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LoopLine } from '../components/LoopLine'
import { Notice } from '../components/Notice'
import { errorMessage } from '../i18n/errors'
import {
  isValidRoomCode,
  normalizeRoomCodeInput,
} from '../lib/format'
import {
  loadRememberedRoom,
  loadStoredNickname,
  rememberRoom,
  storeNickname,
} from '../lib/storage'
import { createRoom, joinRoom, listTopics } from '../services/game'
import type { Topic } from '../types/game'

const TURN_DURATION_OPTIONS = [10, 15, 20, 30, 45, 60]
const MAX_PLAYER_OPTIONS = [2, 3, 4, 5, 6, 8, 10, 12]

const RULES = [
  {
    code: '01',
    title: '轮流作答',
    body: '按座位顺序进行，每人每回合只能提交一个答案。',
  },
  {
    code: '02',
    title: '即错即汰',
    body: '答错、重复、超时或中途离开，都会立即被淘汰。',
  },
  {
    code: '03',
    title: '限时回合',
    body: '倒计时由服务端裁定，关掉网页也照样生效。',
  },
  {
    code: '04',
    title: '最后存活者胜',
    body: '只剩一名存活玩家时结束，并展示完整答题记录。',
  },
]

export function HomePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [remembered] = useState(() => loadRememberedRoom())

  // Invite links look like /?code=ABC123 and prefill the join form.
  const [inviteCode] = useState(() => {
    const raw = normalizeRoomCodeInput(searchParams.get('code') ?? '')
    return isValidRoomCode(raw) ? raw : ''
  })
  const joinFormRef = useRef<HTMLFormElement>(null)
  const joinNicknameRef = useRef<HTMLInputElement>(null)

  const [topics, setTopics] = useState<Topic[]>([])
  const [topicsLoading, setTopicsLoading] = useState(true)
  const [topicsError, setTopicsError] = useState<string | null>(null)
  const [topicsReloadKey, setTopicsReloadKey] = useState(0)

  const [nickname, setNickname] = useState(() => loadStoredNickname())
  const [topicId, setTopicId] = useState('')
  const [turnDuration, setTurnDuration] = useState(20)
  const [maxPlayers, setMaxPlayers] = useState(4)

  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const [joinCode, setJoinCode] = useState(inviteCode)
  const [joinNickname, setJoinNickname] = useState(() => loadStoredNickname())
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setTopicsLoading(true)
    setTopicsError(null)
    listTopics()
      .then((list) => {
        if (!active) return
        setTopics(list)
        setTopicId((current) => {
          if (current) return current
          return list.length > 0 ? list[0].id : ''
        })
      })
      .catch((caught: unknown) => {
        if (!active) return
        setTopicsError(errorMessage(caught))
      })
      .finally(() => {
        if (active) setTopicsLoading(false)
      })
    return () => {
      active = false
    }
  }, [topicsReloadKey])

  useEffect(() => {
    if (!inviteCode) return
    const timer = window.setTimeout(() => {
      joinFormRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      joinNicknameRef.current?.focus({ preventScroll: true })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [inviteCode])

  const selectedTopic = topics.find((topic) => topic.id === topicId)

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    if (creating) return
    const trimmed = nickname.trim()
    if (trimmed.length < 1 || trimmed.length > 16) {
      setCreateError('昵称长度需要在 1–16 个字符之间。')
      return
    }
    if (!topicId) {
      setCreateError('请先选择游戏主题。')
      return
    }
    setCreating(true)
    setCreateError(null)
    try {
      const result = await createRoom({
        nickname: trimmed,
        topicId,
        turnDuration,
        maxPlayers,
      })
      storeNickname(trimmed)
      rememberRoom({
        roomId: result.room_id,
        roomCode: result.room_code,
        nickname: trimmed,
      })
      navigate(`/room/${result.room_id}`)
    } catch (caught: unknown) {
      setCreateError(errorMessage(caught))
      setCreating(false)
    }
  }

  const handleJoin = async (event: FormEvent) => {
    event.preventDefault()
    if (joining) return
    const trimmed = joinNickname.trim()
    if (!isValidRoomCode(joinCode)) {
      setJoinError('请输入 6 位房间号。')
      return
    }
    if (trimmed.length < 1 || trimmed.length > 16) {
      setJoinError('昵称长度需要在 1–16 个字符之间。')
      return
    }
    setJoining(true)
    setJoinError(null)
    try {
      const result = await joinRoom(joinCode, trimmed)
      storeNickname(trimmed)
      rememberRoom({
        roomId: result.room_id,
        roomCode: result.room_code,
        nickname: trimmed,
      })
      navigate(`/room/${result.room_id}`)
    } catch (caught: unknown) {
      setJoinError(errorMessage(caught))
      setJoining(false)
    }
  }

  return (
    <div className="min-h-svh bg-paper">
      <header className="border-b-2 border-ink bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="station-badge h-10 w-10 bg-line text-xs text-ink">
              JY
            </span>
            <div>
              <p className="text-xl font-black leading-none tracking-tight text-ink">
                山手线游戏
              </p>
              <p className="eyebrow mt-1">YAMANOTE LINE GAME</p>
            </div>
          </div>
          <span className="hidden items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1.5 text-xs font-bold text-ink sm:inline-flex">
            <span
              className="inline-block h-2 w-2 rounded-full bg-line-deep"
              aria-hidden
            />
            多人实时答题 · 服务端判定
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        {remembered && (
          <div className="sign-panel-flat mb-7 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-line px-4 py-3">
            <p className="text-sm font-bold text-ink">
              上次的房间{' '}
              <span className="font-mono tracking-[0.18em]">
                {remembered.roomCode}
              </span>{' '}
              还在进行中？
            </p>
            <Link
              to={`/room/${remembered.roomId}`}
              className="btn btn-ink h-9 px-3.5 py-1 text-xs"
            >
              回到房间
            </Link>
          </div>
        )}

        <section className="grid items-stretch gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="flex flex-col justify-center">
            <p className="eyebrow">TOKYO LOOP · ELIMINATION QUIZ</p>
            <h1 className="mt-3 text-4xl font-black leading-[1.12] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
              绕
              <span className="mx-1.5 inline-block -rotate-1 rounded-md border-2 border-ink bg-line px-2.5 pb-1 shadow-[3px_3px_0_0_#0c1a14]">
                山手线
              </span>
              一圈，
              <br />
              说出别人没说过的站。
            </h1>
            <p className="mt-4 max-w-xl text-base font-medium leading-relaxed text-ink-3 sm:text-lg">
              创建房间，把邀请链接发给朋友。大家轮流说出主题里的答案，
              答错、重复或超时立刻淘汰——活到最后的玩家获胜。
            </p>

            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {RULES.map((rule) => (
                <div
                  key={rule.code}
                  className="sign-panel-flat flex gap-3 rounded-lg p-3.5"
                >
                  <span className="station-badge h-8 w-10 shrink-0 rounded-md bg-ink text-xs text-paper">
                    {rule.code}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-ink">{rule.title}</p>
                    <p className="mt-0.5 text-xs font-medium leading-relaxed text-moss">
                      {rule.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="sign-panel relative flex flex-col overflow-hidden bg-ink p-5 text-paper sm:p-6">
            <div className="absolute inset-x-0 top-0 h-2 bg-line" aria-hidden />
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow text-paper-3">ROUTE MAP · 线路图</p>
              <span className="font-mono text-xs font-semibold text-line">
                30 STATIONS
              </span>
            </div>
            <LoopLine
              tone="dark"
              className="mx-auto my-2 w-full max-w-[380px] flex-1"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink-3 pt-3 font-mono text-[11px] font-semibold text-paper-3">
              <span>JY01 東京</span>
              <span className="text-line">LOOP LINE</span>
              <span>JY30 神田</span>
            </div>
          </div>
        </section>

        <section
          id="play"
          className="mt-10 grid gap-6 md:grid-cols-2"
          aria-label="开始游戏"
        >
          {inviteCode && (
            <div className="sign-panel-flat rounded-lg bg-line px-4 py-3 text-sm font-bold text-ink md:col-span-2">
              好友邀请你加入房间{' '}
              <span className="font-mono tracking-[0.18em]">{inviteCode}</span>
              ，房间号已自动填好，输入昵称即可入座。
            </div>
          )}
          <form
            onSubmit={handleCreate}
            className="sign-panel flex flex-col p-5 sm:p-6"
          >
            <p className="eyebrow">CREATE ROOM</p>
            <h2 className="mt-1 text-2xl font-black text-ink">创建房间</h2>
            <p className="mt-1 text-sm font-medium text-moss">
              你是房主，可以设置主题、时限和人数上限。
            </p>

            <div className="mt-5 flex flex-col gap-4">
              <div>
                <label
                  htmlFor="create-nickname"
                  className="mb-1.5 block text-sm font-bold text-ink"
                >
                  你的昵称
                </label>
                <input
                  id="create-nickname"
                  className="field"
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  maxLength={16}
                  placeholder="1–16 个字符"
                  autoComplete="nickname"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="create-topic"
                  className="mb-1.5 block text-sm font-bold text-ink"
                >
                  游戏主题
                </label>
                <select
                  id="create-topic"
                  className="field"
                  value={topicId}
                  onChange={(event) => setTopicId(event.target.value)}
                  disabled={topicsLoading || topics.length === 0}
                  required
                >
                  {topicsLoading && <option value="">正在加载主题…</option>}
                  {!topicsLoading &&
                    topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.name}
                      </option>
                    ))}
                </select>
                {selectedTopic && (
                  <p className="mt-1.5 text-xs font-medium text-moss">
                    {selectedTopic.description}
                  </p>
                )}
                {topicsError && (
                  <div className="mt-2">
                    <Notice tone="error">
                      {topicsError}
                      <button
                        type="button"
                        className="ml-2 underline"
                        onClick={() => setTopicsReloadKey((key) => key + 1)}
                      >
                        重试
                      </button>
                    </Notice>
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="create-duration"
                    className="mb-1.5 block text-sm font-bold text-ink"
                  >
                    每回合时限
                  </label>
                  <select
                    id="create-duration"
                    className="field"
                    value={turnDuration}
                    onChange={(event) =>
                      setTurnDuration(Number(event.target.value))
                    }
                  >
                    {TURN_DURATION_OPTIONS.map((seconds) => (
                      <option key={seconds} value={seconds}>
                        {seconds} 秒
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="create-max"
                    className="mb-1.5 block text-sm font-bold text-ink"
                  >
                    人数上限
                  </label>
                  <select
                    id="create-max"
                    className="field"
                    value={maxPlayers}
                    onChange={(event) =>
                      setMaxPlayers(Number(event.target.value))
                    }
                  >
                    {MAX_PLAYER_OPTIONS.map((count) => (
                      <option key={count} value={count}>
                        {count} 人
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {createError && <Notice tone="error">{createError}</Notice>}

              <button
                type="submit"
                className="btn btn-primary mt-1 w-full"
                disabled={
                  creating || topicsLoading || topics.length === 0 || !topicId
                }
              >
                {creating ? '正在创建房间…' : '创建房间 →'}
              </button>
            </div>
          </form>

          <form
            ref={joinFormRef}
            onSubmit={handleJoin}
            className="sign-panel flex flex-col bg-ink p-5 text-paper sm:p-6"
          >
            <p className="eyebrow text-paper-3">JOIN ROOM</p>
            <h2 className="mt-1 text-2xl font-black text-paper">加入房间</h2>
            <p className="mt-1 text-sm font-medium text-paper-3">
              用好友发来的房间号或邀请链接，输入昵称即可入座。
            </p>

            <div className="mt-5 flex flex-col gap-4">
              <div>
                <label
                  htmlFor="join-code"
                  className="mb-1.5 block text-sm font-bold text-paper"
                >
                  房间号
                </label>
                <input
                  id="join-code"
                  className="field text-center font-mono text-2xl font-bold uppercase tracking-[0.32em] placeholder:tracking-[0.32em] placeholder:text-paper-3"
                  value={joinCode}
                  onChange={(event) =>
                    setJoinCode(normalizeRoomCodeInput(event.target.value))
                  }
                  placeholder="ABC123"
                  maxLength={6}
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="join-nickname"
                  className="mb-1.5 block text-sm font-bold text-paper"
                >
                  你的昵称
                </label>
                <input
                  ref={joinNicknameRef}
                  id="join-nickname"
                  className="field"
                  value={joinNickname}
                  onChange={(event) => setJoinNickname(event.target.value)}
                  maxLength={16}
                  placeholder="同一个房间内不能重名"
                  autoComplete="nickname"
                  required
                />
              </div>

              {joinError && <Notice tone="error">{joinError}</Notice>}

              <button
                type="submit"
                className="btn btn-primary mt-1 w-full"
                disabled={joining}
              >
                {joining ? '正在加入房间…' : '加入房间 →'}
              </button>

              <p className="text-xs font-medium leading-relaxed text-paper-3">
                房间不存在、人数已满或游戏已经开始时都无法加入；
                游戏过程中刷新页面不会掉线，会从服务端恢复当前局面。
              </p>
            </div>
          </form>
        </section>

        <footer className="mt-12 border-t-2 border-ink pt-5 text-center text-xs font-medium leading-relaxed text-moss">
          所有答题判定、回合推进与超时淘汰都在 Supabase 服务端完成 ·
          标准答案库不会下发到浏览器
        </footer>
      </main>
    </div>
  )
}
