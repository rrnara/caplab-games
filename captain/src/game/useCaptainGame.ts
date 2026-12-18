import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Easing, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'
import {
  actingPlayer,
  applyAction,
  chooseBotAction,
  netWorth,
  type Action,
  type GameEvent,
  type GameState,
} from 'src/common/core/captain'
import { chartHeight, moveTrack, shipPoint } from './chart'
import { clearGame, loadPrefs, recordFinishedGame, saveGame, savePrefs, type SavedGame, type Speed, type Stats } from './storage'

const HOP_MS = 260
const BOT_ROLL_DELAY = 1100
const BOT_DECIDE_DELAY = 1500
/** Duels run slower so each card and result can be read. */
const BOT_DUEL_DELAY = 2200
const SPEED_FACTOR: Record<Speed, number> = { relaxed: 1.8, normal: 1, fast: 0.35 }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Owns the game state, animates ships, and plays computer turns. */
export function useCaptainGame(saved: SavedGame, mapW: number) {
  const mapH = chartHeight(mapW)
  const [game, setGame] = useState(saved.game)
  const gameRef = useRef(saved.game)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [rolling, setRolling] = useState(false)
  const [dice, setDice] = useState<number | null>(saved.game.lastRoll)
  const [latest, setLatest] = useState<GameEvent[]>([])
  const [speed, setSpeedState] = useState<Speed>('normal')
  const [paused, setPaused] = useState(false)
  /** Rivals wait while a sheet or puzzle is open. */
  const [held, setHeld] = useState(false)
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    loadPrefs().then((p) => setSpeedState(p.speed))
  }, [])
  const setSpeed = useCallback((v: Speed) => {
    setSpeedState(v)
    savePrefs({ speed: v })
  }, [])

  // Fixed number of hooks (max 4 ships); only players.length are used.
  const start = saved.game.players.map((p, i) => shipPoint(saved.game, p, i, mapW, mapH))
  const x0 = useSharedValue(start[0]?.x ?? 0)
  const y0 = useSharedValue(start[0]?.y ?? 0)
  const x1 = useSharedValue(start[1]?.x ?? 0)
  const y1 = useSharedValue(start[1]?.y ?? 0)
  const x2 = useSharedValue(start[2]?.x ?? 0)
  const y2 = useSharedValue(start[2]?.y ?? 0)
  const x3 = useSharedValue(start[3]?.x ?? 0)
  const y3 = useSharedValue(start[3]?.y ?? 0)
  const ships = [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    { x: x3, y: y3 },
  ].slice(0, saved.game.players.length)

  const setBusyBoth = (v: boolean) => {
    busyRef.current = v
    setBusy(v)
  }

  /** Glide every ship to where the state says it is (tows, docking spots). */
  const settle = useCallback(
    (s: GameState) => {
      s.players.forEach((p, i) => {
        const pt = shipPoint(s, p, i, mapW, mapH)
        ships[i].x.value = withTiming(pt.x, { duration: 350 })
        ships[i].y.value = withTiming(pt.y, { duration: 350 })
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mapW, mapH],
  )

  const commit = useCallback(
    async (next: GameState, events: GameEvent[], byBot: boolean) => {
      gameRef.current = next
      setGame(next)
      setLatest((prev) => [...prev, ...events])
      settle(next)
      if (!byBot || next.phase.kind === 'gameOver') feedback(events)
      if (next.phase.kind === 'gameOver') {
        await clearGame()
        setStats(await recordFinishedGame({ ...saved, game: next }, (id) => netWorth(next, next.players.find((p) => p.id === id)!)))
      } else await saveGame({ ...saved, game: next })
    },
    [saved, settle],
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
      setRolling(true)
      Haptics.impactAsync(actor.persona ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium)
      await sleep(600)
      setDice(next.lastRoll)
      setRolling(false)
      await sleep(200)
      const i = prev.current
      const track = moveTrack(prev, next, i, mapW, mapH)
      if (track.length) {
        const ease = { duration: HOP_MS, easing: Easing.inOut(Easing.quad) }
        ships[i].x.value = withSequence(...track.map((p) => withTiming(p.x, ease)))
        ships[i].y.value = withSequence(...track.map((p) => withTiming(p.y, ease)))
        for (let k = 0; k < track.length; k++) {
          await sleep(HOP_MS)
          if (!actor.persona) Haptics.selectionAsync()
        }
      }
      await sleep(100)
      await commit(next, events, !!actor.persona)
      setBusyBoth(false)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commit, mapW, mapH],
  )

  // Computer captains act on their own, including off-turn in a duel.
  useEffect(() => {
    if (busy || paused || held || game.phase.kind === 'gameOver') return
    if (!actingPlayer(game).persona) return
    const k = game.phase.kind
    const base = k === 'awaitRoll' ? BOT_ROLL_DELAY : k === 'duel' || k === 'duelOver' ? BOT_DUEL_DELAY : BOT_DECIDE_DELAY
    const id = setTimeout(() => dispatch(chooseBotAction(gameRef.current)), base * SPEED_FACTOR[speed])
    return () => clearTimeout(id)
  }, [game, busy, paused, held, speed, dispatch])

  const botActing = game.phase.kind !== 'gameOver' && !!actingPlayer(game).persona

  return { game, dispatch, busy, rolling, dice, latest, ships, stats, speed, setSpeed, paused, setPaused, setHeld, botActing, mapH }
}

function feedback(events: GameEvent[]) {
  const kinds = new Set(events.map((e) => e.kind))
  if (kinds.has('admiral')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  if (kinds.has('sunk') || kinds.has('hazard')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
  if (['deliver', 'prize', 'plundered', 'buy'].some((k) => kinds.has(k as GameEvent['kind'])))
    return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
}
