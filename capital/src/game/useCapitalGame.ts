import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Easing, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'
import { actingPlayer, applyAction, chooseBotAction, type Action, type GameEvent, type GameState } from 'src/common/core/capital'
import {
  clearGame,
  loadPrefs,
  recordFinishedGame,
  saveGame,
  savePrefs,
  type SavedGame,
  type Speed,
  type Stats,
} from './storage'

const HOP_MS = 210
/** Pause before a computer player rolls (time to read the last turn), and before it decides. */
const BOT_ROLL_DELAY = 1500
const BOT_DECIDE_DELAY = 2000
const SPEED_FACTOR: Record<Speed, number> = { relaxed: 1.8, normal: 1, fast: 0.35 }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Owns the authoritative game state, sequences animations, and plays computer turns. */
export function useCapitalGame(saved: SavedGame) {
  const [game, setGame] = useState(saved.game)
  const gameRef = useRef(saved.game)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [rolling, setRolling] = useState(false)
  const [dice, setDice] = useState<number | null>(saved.game.lastRoll)
  const [highlight, setHighlight] = useState<number | null>(null)
  /** Everything since the last human action, so rivals' turns can be read back. */
  const [latest, setLatest] = useState<GameEvent[]>([])
  const [speed, setSpeedState] = useState<Speed>('normal')
  const [boardTheme, setBoardTheme] = useState('classic')
  /** Rivals wait while paused, or while a sheet (portfolio, company) is open. */
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    loadPrefs().then((p) => {
      setSpeedState(p.speed)
      setBoardTheme(p.boardTheme)
    })
  }, [])
  const setSpeed = useCallback((v: Speed) => {
    setSpeedState(v)
    loadPrefs().then((p) => savePrefs({ ...p, speed: v }))
  }, [])
  const [stats, setStats] = useState<Stats | null>(null)

  // Fixed count of hooks (max 4 players); only the first players.length are used.
  const pos = saved.game.players.map((p) => p.position)
  const p0 = useSharedValue(pos[0] ?? 0)
  const p1 = useSharedValue(pos[1] ?? 0)
  const p2 = useSharedValue(pos[2] ?? 0)
  const p3 = useSharedValue(pos[3] ?? 0)
  const progress = [p0, p1, p2, p3].slice(0, saved.game.players.length)

  const setBusyBoth = (v: boolean) => {
    busyRef.current = v
    setBusy(v)
  }

  const commit = useCallback(
    async (next: GameState, events: GameEvent[], byBot = false) => {
      gameRef.current = next
      setGame(next)
      setLatest((prev) => [...prev, ...events])
      if (!byBot || next.phase.kind === 'gameOver') feedback(events)
      if (next.phase.kind === 'gameOver') {
        await clearGame()
        setStats(await recordFinishedGame(saved, next))
      } else {
        await saveGame({ ...saved, game: next })
      }
    },
    [saved],
  )

  const dispatch = useCallback(
    async (action: Action) => {
      if (busyRef.current) return
      const prev = gameRef.current
      const actor = actingPlayer(prev)
      const next = applyAction(prev, action)
      const events = next.events.slice(prev.events.length)
      if (!actor.persona) setLatest([])

      if (action.type !== 'roll') return commit(next, events, !!actor.persona)

      setBusyBoth(true)
      setHighlight(null)
      setRolling(true)
      Haptics.impactAsync(actor.persona ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium)
      await sleep(650)
      setDice(next.lastRoll)
      setRolling(false)
      await sleep(250)

      const i = prev.current
      const after = next.players[i]
      const n = prev.board.length
      const steps = after.status === 'finished' ? n - actor.position : (next.lastRoll ?? 0)
      const base = Math.round(progress[i].value)
      progress[i].value = withSequence(
        ...Array.from({ length: steps }, (_, k) =>
          withTiming(base + k + 1, { duration: HOP_MS, easing: Easing.inOut(Easing.quad) }),
        ),
      )
      for (let k = 0; k < steps; k++) {
        await sleep(HOP_MS)
        if (!actor.persona) Haptics.selectionAsync()
      }
      await sleep(120)
      if (after.status !== 'finished') setHighlight(after.position)

      await commit(next, events, !!actor.persona)
      setBusyBoth(false)
    },
    [commit, progress],
  )

  // Computer players take their turns on their own.
  useEffect(() => {
    if (busy || paused || held || game.phase.kind === 'gameOver') return
    // The decider may not be the player whose turn it is (a bid or tip-off answered off-turn).
    if (!actingPlayer(game).persona) return
    const delay = (game.phase.kind === 'awaitRoll' ? BOT_ROLL_DELAY : BOT_DECIDE_DELAY) * SPEED_FACTOR[speed]
    const id = setTimeout(() => dispatch(chooseBotAction(gameRef.current)), delay)
    return () => clearTimeout(id)
  }, [game, busy, paused, held, speed, dispatch])

  const botActing = game.phase.kind !== 'gameOver' && !!actingPlayer(game).persona

  return {
    game,
    dispatch,
    busy,
    rolling,
    dice,
    highlight,
    latest,
    progress,
    stats,
    speed,
    setSpeed,
    paused,
    setPaused,
    setHeld,
    botActing,
    boardTheme,
  }
}

function feedback(events: GameEvent[]) {
  const kinds = new Set(events.map((e) => e.kind))
  if (kinds.has('zillionaire')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  if (kinds.has('bankrupt') || kinds.has('crimeCaught') || kinds.has('crime'))
    return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
  if (kinds.has('tax') || kinds.has('crimePaid')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
  if (['income', 'lap', 'crimeEscaped', 'buy', 'bidAccepted', 'stakeBought', 'reward', 'contractPaid'].some((k) => kinds.has(k as GameEvent['kind'])))
    return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
}
