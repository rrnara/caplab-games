import AsyncStorage from '@react-native-async-storage/async-storage'
import type { GameState } from 'src/common/core/captive'

const SAVE_KEY = 'captive:save'
const STATS_KEY = 'captive:stats'
const PREFS_KEY = 'captive:prefs'

export type Speed = 'relaxed' | 'normal' | 'fast'

export interface Prefs {
  speed: Speed
  /** Nights in a new match: 3, 5 or 7. */
  rounds: number
  /** District for new matches (DISTRICTS id), or 'random' for a different one each time. */
  district?: string
  introSeen?: boolean
  introVersion?: number
  tipsSeen?: string[]
}

export async function loadPrefs(): Promise<Prefs> {
  const raw = await AsyncStorage.getItem(PREFS_KEY)
  return { speed: 'normal', rounds: 5, ...(raw ? JSON.parse(raw) : {}) }
}

export async function savePrefs(prefs: Partial<Prefs>) {
  const now = await loadPrefs()
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ ...now, ...prefs }))
}

export interface Stats {
  played: number
  wins: number
  catches: number
  survived: number
  nights: number
  daily: Record<string, boolean>
}

export const todayKey = (date = new Date()) => date.toISOString().slice(0, 10)

export interface SavedGame {
  game: GameState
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
  return { played: 0, wins: 0, catches: 0, survived: 0, nights: 0, daily: {}, ...(raw ? JSON.parse(raw) : {}) }
}

export async function recordFinishedGame(saved: SavedGame): Promise<Stats> {
  const s = saved.game
  const stats = await loadStats()
  const humans = s.players.filter((p) => !p.persona)
  const winnerId = s.phase.kind === 'gameOver' ? s.phase.winnerId : null
  stats.played++
  if (humans.some((h) => h.id === winnerId)) stats.wins++
  for (const h of humans) {
    stats.catches += h.stats.catches
    stats.survived += h.stats.survived
    stats.nights += s.settings.rounds
  }
  if (saved.dailyDate) stats.daily[saved.dailyDate] = true
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats))
  return stats
}
