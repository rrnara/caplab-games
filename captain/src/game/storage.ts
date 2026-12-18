import AsyncStorage from '@react-native-async-storage/async-storage'
import type { GameGoal, GameState } from 'src/common/core/captain'

const SAVE_KEY = 'captain:save'
const STATS_KEY = 'captain:stats'
const PREFS_KEY = 'captain:prefs'

export type Speed = 'relaxed' | 'normal' | 'fast'

export interface Prefs {
  speed: Speed
  /** Chart for new voyages: a map id, or 'random'. */
  map: string
  /** How new voyages are won and how long they run. Default: classic, standard. */
  goal?: GameGoal
  /** Has seen the How to play pages (shown on first launch). */
  introSeen?: boolean
  /** One-time coach tips already dismissed. */
  tipsSeen?: string[]
}

export async function loadPrefs(): Promise<Prefs> {
  const raw = await AsyncStorage.getItem(PREFS_KEY)
  return { speed: 'normal', map: 'random', ...(raw ? JSON.parse(raw) : {}) }
}

/** Saves the given preferences, keeping the rest. */
export async function savePrefs(prefs: Partial<Prefs>) {
  const now = await loadPrefs()
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ ...now, ...prefs }))
}

export interface Stats {
  played: number
  wins: number
  bestWorth: number
  raidsWon: number
  crits: number
  /** Daily voyages finished, by date. */
  daily: Record<string, boolean>
}

export const todayKey = (date = new Date()) => date.toISOString().slice(0, 10)

export interface SavedGame {
  game: GameState
  /** Set for the daily voyage: the date it belongs to. */
  dailyDate?: string
}

export async function loadGame(): Promise<SavedGame | null> {
  const raw = await AsyncStorage.getItem(SAVE_KEY)
  if (!raw) return null
  const saved = JSON.parse(raw) as SavedGame
  return saved.game?.version === 1 ? saved : null
}

export const saveGame = (saved: SavedGame) => AsyncStorage.setItem(SAVE_KEY, JSON.stringify(saved))
export const clearGame = () => AsyncStorage.removeItem(SAVE_KEY)

export async function loadStats(): Promise<Stats> {
  const raw = await AsyncStorage.getItem(STATS_KEY)
  return { played: 0, wins: 0, bestWorth: 0, raidsWon: 0, crits: 0, daily: {}, ...(raw ? JSON.parse(raw) : {}) }
}

export async function recordFinishedGame(saved: SavedGame, worth: (id: string) => number): Promise<Stats> {
  const s = saved.game
  const stats = await loadStats()
  const humans = s.players.filter((p) => !p.persona)
  stats.played++
  if (s.phase.kind === 'gameOver' && humans.some((h) => h.id === (s.phase.kind === 'gameOver' ? s.phase.winnerId : ''))) stats.wins++
  for (const h of humans) {
    stats.bestWorth = Math.max(stats.bestWorth, worth(h.id))
    stats.raidsWon += h.stats.raidsWon
    stats.crits += h.stats.crits
  }
  if (saved.dailyDate) stats.daily[saved.dailyDate] = true
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats))
  return stats
}
