import { useEffect, useRef, useState } from 'react'
import { errorMessage } from '../i18n/errors'
import { copyText } from '../lib/clipboard'
import { buildRoomInvite } from '../lib/invite'
import { listTopics, startGame, updateRoomSettings } from '../services/game'
import type { GameState, Topic } from '../types/game'
import { LoopLine } from './LoopLine'
import { Notice } from './Notice'
import { SeatList } from './SeatList'

const TURN_DURATION_OPTIONS = [10, 15, 20, 30, 45, 60]
const MAX_PLAYER_OPTIONS = [2, 3, 4, 5, 6, 8, 10, 12]

interface LobbyViewProps {
  state: GameState
  onApplyState: (next: GameState) => void
}

export function LobbyView({ state, onApplyState }: LobbyViewProps) {
  const { room, players, me } = state
  const isHost = Boolean(me?.is_host)
  const activePlayers = players.filter((player) => player.status !== 'left')

  const [topics, setTopics] = useState<Topic[]>([])
  const [topicsError, setTopicsError] = useState<string | null>(null)

  const [topicId, setTopicId] = useState(room.topic.id)
  const [turnDuration, setTurnDuration] = useState(room.turn_duration)
  const [maxPlayers, setMaxPlayers] = useState(room.max_players)
  const [saving, setSaving] = useState(false)
  const [starting, setStarting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [savedHint, setSavedHint] = useState(false)

  const inviteText = buildRoomInvite(room)
  const [inviteCopied, setInviteCopied] = useState(false)
  const [inviteHint, setInviteHint] = useState<string | null>(null)
  const inviteTimerRef = useRef<number | null>(null)
  const canShare = typeof navigator.share === 'function'

  useEffect(
    () => () => {
      if (inviteTimerRef.current) window.clearTimeout(inviteTimerRef.current)
    },
    [],
  )

  const showInviteHint = (hint: string) => {
    setInviteHint(hint)
    if (inviteTimerRef.current) window.clearTimeout(inviteTimerRef.current)
    inviteTimerRef.current = window.setTimeout(() => {
      setInviteHint(null)
      setInviteCopied(false)
    }, 2200)
  }

  const handleCopyInvite = async () => {
    const ok = await copyText(inviteText)
    setInviteCopied(ok)
    if (ok) {
      showInviteHint('已复制邀请内容，粘贴到 QQ / 微信发给好友即可。')
    } else {
      showInviteHint('复制失败，请长按上方邀请内容手动复制。')
    }
  }

  const handleShareInvite = async () => {
    if (!canShare) return
    try {
      await navigator.share({
        title: `山手线游戏 · 房间 ${room.room_code}`,
        text: inviteText,
      })
    } catch (caught: unknown) {
      if ((caught as Error | null)?.name !== 'AbortError') {
        showInviteHint('无法调起系统分享，请改用「复制邀请」。')
      }
    }
  }

  useEffect(() => {
    setTopicId(room.topic.id)
    setTurnDuration(room.turn_duration)
    setMaxPlayers(room.max_players)
  }, [room.topic.id, room.turn_duration, room.max_players])

  useEffect(() => {
    let active = true
    listTopics()
      .then((list) => {
        if (active) {
          setTopics(list)
          setTopicsError(null)
        }
      })
      .catch((caught: unknown) => {
        if (active) setTopicsError(errorMessage(caught))
      })
    return () => {
      active = false
    }
  }, [])

  const currentTopic =
    topics.find((topic) => topic.id === room.topic.id) ?? room.topic
  const dirty =
    topicId !== room.topic.id ||
    turnDuration !== room.turn_duration ||
    maxPlayers !== room.max_players
  const maxBelowCurrent = maxPlayers < activePlayers.length

  const handleSave = async () => {
    if (!isHost || saving || !dirty || maxBelowCurrent) return
    setSaving(true)
    setActionError(null)
    setSavedHint(false)
    try {
      const next = await updateRoomSettings({
        roomId: room.id,
        topicId,
        turnDuration,
        maxPlayers,
      })
      onApplyState(next)
      setSavedHint(true)
      window.setTimeout(() => setSavedHint(false), 2000)
    } catch (caught: unknown) {
      setActionError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  const handleStart = async () => {
    if (!isHost || starting || activePlayers.length < 2) return
    setStarting(true)
    setActionError(null)
    try {
      const next = await startGame(room.id)
      onApplyState(next)
    } catch (caught: unknown) {
      setActionError(errorMessage(caught))
      setStarting(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col gap-6">
        <section className="sign-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow">TOPIC · 当前主题</p>
              <h2 className="mt-1 text-2xl font-black leading-tight text-ink sm:text-3xl">
                {room.topic.name}
              </h2>
              <p className="mt-1.5 max-w-lg text-sm font-medium leading-relaxed text-moss">
                {room.topic.description}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="eyebrow">ROUND {room.round_number}</p>
              <p className="mt-1 font-mono text-lg font-bold text-ink">
                {activePlayers.length}
                <span className="text-moss"> / {room.max_players} 人</span>
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="station-badge h-8 rounded-md bg-paper-2 px-2.5 text-xs text-ink">
              房间号 {room.room_code}
            </span>
            <span className="station-badge h-8 rounded-md bg-paper-2 px-2.5 text-xs text-ink">
              每回合 {room.turn_duration} 秒
            </span>
            <span className="station-badge h-8 rounded-md bg-paper-2 px-2.5 text-xs text-ink">
              上限 {room.max_players} 人
            </span>
            <span className="station-badge h-8 rounded-md bg-line px-2.5 text-xs text-ink">
              等待房主开始
            </span>
          </div>
        </section>

        <section className="sign-panel p-5 sm:p-6">
          <p className="eyebrow">INVITE · 邀请好友</p>
          <h3 className="mt-1 text-lg font-black text-ink">把邀请发给好友</h3>
          <p className="mt-1.5 text-xs font-medium leading-relaxed text-moss">
            邀请内容已带有房间链接、主题简介和房间号，好友点开链接后输入昵称即可入座。
          </p>

          <pre className="mt-3 whitespace-pre-wrap break-all rounded-lg border-2 border-ink bg-paper-2 px-3 py-2.5 font-sans text-xs font-medium leading-relaxed text-ink">
            {inviteText}
          </pre>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-primary h-9 px-3.5 py-1 text-xs"
              onClick={() => void handleCopyInvite()}
            >
              {inviteCopied ? '已复制邀请' : '复制邀请'}
            </button>
            {canShare && (
              <button
                type="button"
                className="btn h-9 bg-white px-3.5 py-1 text-xs text-ink"
                onClick={() => void handleShareInvite()}
              >
                分享给好友…
              </button>
            )}
            {inviteHint && (
              <span className="text-xs font-semibold text-moss">
                {inviteHint}
              </span>
            )}
          </div>
        </section>

        <section className="sign-panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow">PLAYERS · 玩家列表</p>
              <h3 className="mt-1 text-lg font-black text-ink">
                入座顺序
                <span className="ml-2 font-mono text-sm font-semibold text-moss">
                  {activePlayers.length}/{room.max_players}
                </span>
              </h3>
            </div>
          </div>

          <div className="mt-4">
            <SeatList players={players} maxPlayers={room.max_players} />
          </div>

          <p className="mt-4 text-xs font-medium leading-relaxed text-moss">
            座位按加入顺序固定；等待期间房主离开会自动转交给下一位玩家。
            点击上方「复制邀请」发给朋友即可邀请加入。
          </p>
        </section>
      </div>

      <div className="flex flex-col gap-6">
        <section className="sign-panel overflow-hidden bg-ink p-4">
          <LoopLine
            tone="dark"
            players={players}
            centerTitle={`${activePlayers.length}/${room.max_players}`}
            centerSubtitle="SEATS ON LOOP · 座位"
            className="mx-auto w-full max-w-[300px]"
          />
          <p className="eyebrow mt-1 text-center text-paper-3">
            SEAT MAP · 数字对应座位顺序
          </p>
        </section>

        <section className="sign-panel p-5 sm:p-6">
          <p className="eyebrow">SETTINGS · 游戏设置</p>
          <h3 className="mt-1 text-lg font-black text-ink">
            {isHost ? '调整本局设置' : '当前房间设置'}
          </h3>

          <div className="mt-4 flex flex-col gap-4">
            <div>
              <label
                htmlFor="lobby-topic"
                className="mb-1.5 block text-sm font-bold text-ink"
              >
                主题
              </label>
              <select
                id="lobby-topic"
                className="field"
                value={topics.some((topic) => topic.id === topicId) ? topicId : room.topic.id}
                onChange={(event) => setTopicId(event.target.value)}
                disabled={!isHost}
              >
                {!topics.some((topic) => topic.id === room.topic.id) && (
                  <option value={room.topic.id}>{room.topic.name}</option>
                )}
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </select>
              {topicsError && (
                <p className="mt-1.5 text-xs font-medium text-[#7c1b15]">
                  {topicsError}
                </p>
              )}
              <p className="mt-1.5 text-xs font-medium text-moss">
                {currentTopic.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="lobby-duration"
                  className="mb-1.5 block text-sm font-bold text-ink"
                >
                  每回合时限
                </label>
                <select
                  id="lobby-duration"
                  className="field"
                  value={turnDuration}
                  onChange={(event) =>
                    setTurnDuration(Number(event.target.value))
                  }
                  disabled={!isHost}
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
                  htmlFor="lobby-max"
                  className="mb-1.5 block text-sm font-bold text-ink"
                >
                  人数上限
                </label>
                <select
                  id="lobby-max"
                  className="field"
                  value={maxPlayers}
                  onChange={(event) =>
                    setMaxPlayers(Number(event.target.value))
                  }
                  disabled={!isHost}
                >
                  {MAX_PLAYER_OPTIONS.map((count) => (
                    <option key={count} value={count}>
                      {count} 人
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {maxBelowCurrent && (
              <p className="text-xs font-semibold text-[#9a6410]">
                人数上限不能小于当前玩家数（{activePlayers.length} 人）。
              </p>
            )}

            {actionError && <Notice tone="error">{actionError}</Notice>}
            {savedHint && <Notice tone="success">房间设置已更新。</Notice>}

            {isHost ? (
              <>
                <button
                  type="button"
                  className="btn w-full bg-white text-ink"
                  onClick={handleSave}
                  disabled={!dirty || saving || maxBelowCurrent}
                >
                  {saving
                    ? '正在保存…'
                    : dirty
                      ? '保存设置'
                      : '设置已保存'}
                </button>

                <div className="border-t-2 border-dashed border-paper-3 pt-4">
                  <button
                    type="button"
                    className="btn btn-primary w-full text-base"
                    onClick={handleStart}
                    disabled={starting || activePlayers.length < 2}
                  >
                    {starting
                      ? '正在开始游戏…'
                      : activePlayers.length < 2
                        ? '至少 2 名玩家才能开始'
                        : `开始游戏 · ${activePlayers.length} 人`}
                  </button>
                  <p className="mt-2 text-center text-xs font-medium text-moss">
                    开始后将固定座位顺序，并禁止新玩家加入。
                  </p>
                </div>
              </>
            ) : (
              <Notice tone="info">
                只有房主可以修改设置和开始游戏。
                <br />
                请等待房主点击「开始游戏」。
              </Notice>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
