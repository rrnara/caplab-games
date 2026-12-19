import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'
import { actingPlayer, applyAction, chooseBotAction, type Action, type GameEvent, type GameState } from 'src/common/core/captive'
import { clearGame, loadPrefs, recordFinishedGame, saveGame, savePrefs, type SavedGame, type Speed, type Stats } from './storage'

/** Computer players roll quickly, then pause on their choice long enough to follow. */
const BOT_DELAY: Record<GameState['phase']['kind'], number> = {
  awaitRoll: 650,
  choose: 900,
  roundOver: 0,
  gameOver: 0,
}
const SPEED_FACTOR: Record<Speed, number> = { relaxed: 1.8, normal: 1, fast: 0.4 }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Owns the game state and plays computer turns. */
export function useCaptiveGame(saved: SavedGame) {
  const [game, setGame] = useState(saved.game)
  const gameRef = useRef(saved.game)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [rolling, setRolling] = useState(false)
  const [dice, setDice] = useState<number | null>(saved.game.lastRoll)
  const [speed, setSpeedState] = useState<Speed>('normal')
  const [paused, setPaused] = useState(false)
  /** Computer players wait while the hand-over screen is up. */
  const [held, setHeld] = useState(false)
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    loadPrefs().then((p) => setSpeedState(p.speed))
  }, [])
  const setSpeed = useCallback((v: Speed) => {
    setSpeedState(v)
    savePrefs({ speed: v })
  }, [])

  const setBusyBoth = (v: boolean) => {
    busyRef.current = v
    setBusy(v)
  }

  const commit = useCallback(
    async (next: GameState, events: GameEvent[], byBot: boolean) => {
      gameRef.current = next
      setGame(next)
      feedback(next, events, byBot)
      if (next.phase.kind === 'gameOver') {
        await clearGame()
        setStats(await recordFinishedGame({ ...saved, game: next }))
      } else await saveGame({ ...saved, game: next })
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
      if (action.type !== 'roll') return commit(next, events, !!actor.persona)
      setBusyBoth(true)
      setRolling(true)
      Haptics.impactAsync(actor.persona ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium)
      await sleep(actor.persona ? 350 : 550)
      setDice(next.lastRoll)
      setRolling(false)
      await sleep(150)
      await commit(next, events, !!actor.persona)
      setBusyBoth(false)
    },
    [commit],
  )

  useEffect(() => {
    if (busy || paused || held) return
    const kind = game.phase.kind
    if (kind === 'gameOver' || kind === 'roundOver') return
    if (!actingPlayer(game).persona) return
    const id = setTimeout(() => dispatch(chooseBotAction(gameRef.current)), BOT_DELAY[kind] * SPEED_FACTOR[speed])
    return () => clearTimeout(id)
  }, [game, busy, paused, held, speed, dispatch])

  const botActing = (game.phase.kind === 'awaitRoll' || game.phase.kind === 'choose') && !!actingPlayer(game).persona
  return { game, dispatch, busy, rolling, dice, stats, speed, setSpeed, paused, setPaused, setHeld, botActing }
}

function feedback(s: GameState, events: GameEvent[], byBot: boolean) {
  const kinds = new Set(events.map((e) => e.kind))
  const people = s.players.filter((p) => !p.persona).map((p) => p.id)
  if (kinds.has('gameOver')) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  const caught = events.find((e) => e.kind === 'catch' || e.kind === 'own')
  if (caught && caught.token !== undefined) {
    const ownerId = s.tokens[caught.token].ownerId
    if (ownerId && people.includes(ownerId)) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    if (!byBot) return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }
  if (kinds.has('bump') || kinds.has('tram') || kinds.has('fog')) return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
}
