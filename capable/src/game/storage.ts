import AsyncStorage from '@react-native-async-storage/async-storage'
import { newProfile, type Profile } from 'src/common/core/capable'

const PROFILE_KEY = 'capable:profile'
const PREFS_KEY = 'capable:prefs'

export interface Prefs {
  /** Has seen the How to play pages (shown on first launch). */
  introSeen?: boolean
  /** One-time coach tips already dismissed. */
  tipsSeen?: string[]
}

export async function loadPrefs(): Promise<Prefs> {
  const raw = await AsyncStorage.getItem(PREFS_KEY)
  return raw ? (JSON.parse(raw) as Prefs) : {}
}
export const savePrefs = (prefs: Prefs) => AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs))

export async function loadProfile(): Promise<Profile> {
  const raw = await AsyncStorage.getItem(PROFILE_KEY)
  return raw ? { ...newProfile(), ...(JSON.parse(raw) as Profile) } : newProfile()
}
export const saveProfile = (p: Profile) => AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p))

/** Local date as YYYY-MM-DD (the Daily Climb changes at local midnight). */
export function todayKey(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const RUN_KEY = 'capable:dailyRun'

/** Today's Daily Climb in progress, so leaving mid-climb picks up where you stopped. */
export interface DailyRun {
  date: string
  grades: import('src/common/core/capable').Quality[]
}

export async function loadDailyRun(date: string): Promise<DailyRun> {
  const raw = await AsyncStorage.getItem(RUN_KEY)
  const run = raw ? (JSON.parse(raw) as DailyRun) : null
  return run && run.date === date ? run : { date, grades: [] }
}
export const saveDailyRun = (run: DailyRun) => AsyncStorage.setItem(RUN_KEY, JSON.stringify(run))

// Recently asked Speed Round questions, so the next rounds pick fresh ones. Loaded once into a
// module cache (the home screen warms it) and written back in the background.
const SEEN_KEY = 'capable:quizSeen'
const SEEN_MAX = 120
let seenQuiz: string[] = []
export async function loadSeenQuiz() {
  const raw = await AsyncStorage.getItem(SEEN_KEY)
  if (raw) seenQuiz = JSON.parse(raw) as string[]
}
export const recentQuiz = (): readonly string[] => seenQuiz
export function rememberQuiz(qs: string[]) {
  seenQuiz = [...seenQuiz.filter((q) => !qs.includes(q)), ...qs].slice(-SEEN_MAX)
  void AsyncStorage.setItem(SEEN_KEY, JSON.stringify(seenQuiz))
}
