import AsyncStorage from '@react-native-async-storage/async-storage'
import type { GameGoal, GameState } from 'src/common/core/capture'

const SAVE_KEY = 'capture:save'
const STATS_KEY = 'capture:stats'
const PREFS_KEY = 'capture:prefs'

export type Speed = 'relaxed' | 'normal' | 'fast'

export interface Prefs {
  speed: Speed
  /** How new campaigns are won and how long they run. Default: classic, standard. */
  goal?: GameGoal
  /** Rival rulers in a new campaign (1–3). */
  rivals: number
  /** Realm for new campaigns (REALMS id), or 'random' for a different one each time. */
  realm?: string
  /** Has seen the How to play pages (shown on first launch). */
  introSeen?: boolean
  /** Which version of the pages was last seen (GUIDE_VERSION): new pages show once more. */
  introVersion?: number
  /** One-time coach tips already dismissed. */
  tipsSeen?: string[]
}

export async function loadPrefs(): Promise<Prefs> {
  const raw = await AsyncStorage.getItem(PREFS_KEY)
  return { speed: 'normal', rivals: 2, ...(raw ? JSON.parse(raw) : {}) }
}

/** Saves the given preferences, keeping the rest. */
export async function savePrefs(prefs: Partial<Prefs>) {
  const now = await loadPrefs()
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ ...now, ...prefs }))
}

export interface Stats {
  played: number
  wins: number
  bestLand: number
  capitals: number
  crits: number
  /** Daily campaigns finished, by date. */
  daily: Record<string, boolean>
}

export const todayKey = (date = new Date()) => date.toISOString().slice(0, 10)

export interface SavedGame {
  game: GameState
  /** Set for the daily campaign: the date it belongs to. */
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
  return { played: 0, wins: 0, bestLand: 0, capitals: 0, crits: 0, daily: {}, ...(raw ? JSON.parse(raw) : {}) }
}

export async function recordFinishedGame(saved: SavedGame, land: (id: string) => number): Promise<Stats> {
  const s = saved.game
  const stats = await loadStats()
  const humans = s.players.filter((p) => !p.persona)
  const winnerId = s.phase.kind === 'gameOver' ? s.phase.winnerId : null
  stats.played++
  if (humans.some((h) => h.id === winnerId)) stats.wins++
  for (const h of humans) {
    stats.bestLand = Math.max(stats.bestLand, land(h.id))
    stats.capitals += h.stats.kingdoms
    stats.crits += h.stats.crits
  }
  if (saved.dailyDate) stats.daily[saved.dailyDate] = true
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats))
  return stats
}
