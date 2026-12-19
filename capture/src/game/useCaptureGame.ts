import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSharedValue, withTiming } from 'react-native-reanimated'
import { actingPlayer, applyAction, chooseBotAction, finalScore, type Action, type GameEvent, type GameState } from 'src/common/core/capture'
import { armyPoint, boardHeight, hexSize } from './hex'
import { clearGame, loadPrefs, recordFinishedGame, saveGame, savePrefs, type SavedGame, type Speed, type Stats } from './storage'

/** Computer rulers move briskly; their attacks pause long enough to read. */
const BOT_DELAY: Record<GameState['phase']['kind'], number> = {
  awaitRoll: 500,
  move: 700,
  land: 900,
  defend: 900,
  attackOver: 1300,
  market: 280,
  gameOver: 0,
}
const SPEED_FACTOR: Record<Speed, number> = { relaxed: 1.8, normal: 1, fast: 0.35 }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Owns the game state, moves the armies, and plays computer turns. */
export function useCaptureGame(saved: SavedGame, boardW: number) {
  const radius = saved.game.radius
  const size = hexSize(radius, boardW)
  const boardH = boardHeight(radius, boardW)
  const [game, setGame] = useState(saved.game)
  const gameRef = useRef(saved.game)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [rolling, setRolling] = useState(false)
  const [dice, setDice] = useState<number | null>(saved.game.lastRoll)
  const [speed, setSpeedState] = useState<Speed>('normal')
  const [paused, setPaused] = useState(false)
  /** Rivals wait while a sheet, puzzle or hand-over screen is open. */
  const [held, setHeld] = useState(false)
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    loadPrefs().then((p) => setSpeedState(p.speed))
  }, [])
  const setSpeed = useCallback((v: Speed) => {
    setSpeedState(v)
    savePrefs({ speed: v })
  }, [])

  // Fixed number of hooks (max 4 armies); only players.length are used.
  const start = saved.game.players.map((_, i) => armyPoint(saved.game, i, size, boardW, boardH))
  const x0 = useSharedValue(start[0]?.x ?? 0)
  const y0 = useSharedValue(start[0]?.y ?? 0)
  const x1 = useSharedValue(start[1]?.x ?? 0)
  const y1 = useSharedValue(start[1]?.y ?? 0)
  const x2 = useSharedValue(start[2]?.x ?? 0)
  const y2 = useSharedValue(start[2]?.y ?? 0)
  const x3 = useSharedValue(start[3]?.x ?? 0)
  const y3 = useSharedValue(start[3]?.y ?? 0)
  const armies = [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    { x: x3, y: y3 },
  ].slice(0, saved.game.players.length)

  const setBusyBoth = (v: boolean) => {
    busyRef.current = v
    setBusy(v)
  }

  const settle = useCallback(
    (s: GameState) => {
      s.players.forEach((_, i) => {
        const pt = armyPoint(s, i, size, boardW, boardH)
        armies[i].x.value = withTiming(pt.x, { duration: 450 })
        armies[i].y.value = withTiming(pt.y, { duration: 450 })
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size, boardW, boardH],
  )

  const commit = useCallback(
    async (next: GameState, events: GameEvent[], byBot: boolean) => {
      gameRef.current = next
      setGame(next)
      settle(next)
      feedback(events, byBot)
      if (next.phase.kind === 'gameOver') {
        await clearGame()
        setStats(await recordFinishedGame({ ...saved, game: next }, (id) => finalScore(next, id)))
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
      if (action.type !== 'roll') return commit(next, events, !!actor.persona)
      setBusyBoth(true)
      setRolling(true)
      Haptics.impactAsync(actor.persona ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium)
      await sleep(600)
      setDice(next.lastRoll)
      setRolling(false)
      await sleep(250)
      await commit(next, events, !!actor.persona)
      setBusyBoth(false)
    },
    [commit],
  )

  // Computer rulers act on their own.
  useEffect(() => {
    if (busy || paused || held || game.phase.kind === 'gameOver') return
    if (!actingPlayer(game).persona) return
    const id = setTimeout(() => dispatch(chooseBotAction(gameRef.current)), BOT_DELAY[game.phase.kind] * SPEED_FACTOR[speed])
    return () => clearTimeout(id)
  }, [game, busy, paused, held, speed, dispatch])

  const botActing = game.phase.kind !== 'gameOver' && !!actingPlayer(game).persona
  return { game, dispatch, busy, rolling, dice, armies, stats, speed, setSpeed, paused, setPaused, setHeld, botActing, size, boardH }
}

function feedback(events: GameEvent[], byBot: boolean) {
  const kinds = new Set(events.map((e) => e.kind))
  if (kinds.has('gameOver') || kinds.has('kingdom')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  // A rival hitting your land: a warning buzz.
  if (byBot && events.some((e) => /\byour\b/i.test(e.text) && e.kind !== 'income')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
  if (byBot) return
  if (kinds.has('fail')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
  if (['claim', 'conquer', 'raid', 'peril', 'siege', 'buy'].some((k) => kinds.has(k as GameEvent['kind'])))
    return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
}
