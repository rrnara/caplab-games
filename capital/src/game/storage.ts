import AsyncStorage from '@react-native-async-storage/async-storage'
import { goalById, netWorth, type GameGoal, type GameState } from 'src/common/core/capital'

const SAVE_KEY = 'capital/save/v1'
const STATS_KEY = 'capital/stats/v1'
const PREFS_KEY = 'capital/prefs/v1'

/** How fast computer players move. */
export type Speed = 'relaxed' | 'normal' | 'fast'

export interface Prefs {
  speed: Speed
  /** Board color theme; more unlock by climbing the rival ladder. */
  boardTheme: string
  /** Board layout for new games: a BOARDS id, or 'random'. */
  boardLayout: string
  /** How new games are won and how long they run. Default: classic, standard. */
  gameGoal?: GameGoal
  /** Has seen the How to play pages (shown on first launch). */
  introSeen?: boolean
  /** One-time coach tips already dismissed. */
  tipsSeen?: string[]
}

const DEFAULT_PREFS: Prefs = { speed: 'normal', boardTheme: 'classic', boardLayout: 'random' }

export async function loadPrefs(): Promise<Prefs> {
  const raw = await AsyncStorage.getItem(PREFS_KEY)
  return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Prefs) } : DEFAULT_PREFS
}

export const savePrefs = (prefs: Prefs) => AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs))

export interface Stats {
  gamesPlayed: number
  /** Solo games (one person vs computer rivals) won. */
  wins: number
  bestNetWorth: number | null
  fastestZillionaireLaps: number | null
  /** Best single-player Daily Challenge net worth, by UTC date (YYYY-MM-DD). */
  daily: Record<string, number>
  /** Daily Challenge side goals completed, by date. */
  dailyGoals: Record<string, boolean>
  /** Rungs of the rival ladder beaten (0 = none). */
  ladderCleared: number
}

const EMPTY_STATS: Stats = {
  gamesPlayed: 0,
  wins: 0,
  bestNetWorth: null,
  fastestZillionaireLaps: null,
  daily: {},
  dailyGoals: {},
  ladderCleared: 0,
}

export const todayKey = (date = new Date()) => date.toISOString().slice(0, 10)

/** The in-progress game, plus which UTC date it is the Daily Challenge for (if any). */
export interface SavedGame {
  game: GameState
  dailyDate: string | null
  /** Daily Challenge side goal. */
  goalId?: string
  /** Rival ladder rung (0-based) this game is for. */
  ladderRung?: number
}

export async function loadGame(): Promise<SavedGame | null> {
  const raw = await AsyncStorage.getItem(SAVE_KEY)
  if (!raw) return null
  const saved = JSON.parse(raw) as SavedGame
  // Saves from an older rules version can't be resumed.
  return saved.game?.version === 6 ? saved : null
}

export const saveGame = (saved: SavedGame) => AsyncStorage.setItem(SAVE_KEY, JSON.stringify(saved))

export const clearGame = () => AsyncStorage.removeItem(SAVE_KEY)

export async function loadStats(): Promise<Stats> {
  const raw = await AsyncStorage.getItem(STATS_KEY)
  return raw ? { ...EMPTY_STATS, ...(JSON.parse(raw) as Stats) } : EMPTY_STATS
}

/** Records a finished game. Wins and personal bests count solo games (one person vs computer rivals). */
export async function recordFinishedGame(saved: SavedGame, s: GameState): Promise<Stats> {
  const { dailyDate } = saved
  const stats = await loadStats()
  stats.gamesPlayed++
  const people = s.players.filter((p) => !p.persona)
  if (people.length === 1 && s.phase.kind === 'gameOver') {
    const p = people[0]
    if (s.phase.winnerId === p.id) stats.wins++
    const worth = netWorth(s, p)
    if (stats.bestNetWorth === null || worth > stats.bestNetWorth) stats.bestNetWorth = worth
    if (s.phase.reason === 'zillionaire' && s.phase.winnerId === p.id) {
      const laps = Math.max(1, p.laps)
      if (stats.fastestZillionaireLaps === null || laps < stats.fastestZillionaireLaps) stats.fastestZillionaireLaps = laps
    }
    if (s.mode === 'daily' && dailyDate) {
      const prev = stats.daily[dailyDate]
      if (prev === undefined || worth > prev) stats.daily[dailyDate] = worth
      const goal = saved.goalId ? goalById(saved.goalId) : null
      if (goal?.check(s, p)) stats.dailyGoals = { ...stats.dailyGoals, [dailyDate]: true }
    }
    if (saved.ladderRung !== undefined && s.phase.winnerId === p.id)
      stats.ladderCleared = Math.max(stats.ladderCleared, saved.ladderRung + 1)
  }
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats))
  return stats
}
