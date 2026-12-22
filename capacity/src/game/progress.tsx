// Saved progress: best stars per level and per daily puzzle, and the preferred speed.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CHAPTERS, LEVELS, levelsIn, VESSEL_CHAPTERS, VESSEL_LEVELS, vesselLevelsIn } from 'src/common/core/capacity'

const KEY = 'capacity:progress'

export interface Progress {
  stars: Record<string, number>
  daily: Record<string, number>
  speed: number
  seenIntro: boolean
}

const EMPTY: Progress = { stars: {}, daily: {}, speed: 1, seenIntro: false }

interface Ctx {
  progress: Progress
  loaded: boolean
  record: (levelId: string, stars: number) => void
  setSpeed: (speed: number) => void
  markIntro: () => void
  reset: () => void
}

const ProgressContext = createContext<Ctx | null>(null)

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(EMPTY)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setProgress({ ...EMPTY, ...JSON.parse(raw) }))
      .finally(() => setLoaded(true))
  }, [])

  const save = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((p) => {
      const next = fn(p)
      AsyncStorage.setItem(KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const value = useMemo<Ctx>(
    () => ({
      progress,
      loaded,
      record: (id, stars) =>
        save((p) =>
          id.startsWith('daily-')
            ? { ...p, daily: { ...p.daily, [id.slice(6)]: Math.max(p.daily[id.slice(6)] ?? 0, stars) } }
            : { ...p, stars: { ...p.stars, [id]: Math.max(p.stars[id] ?? 0, stars) } },
        ),
      setSpeed: (speed) => save((p) => ({ ...p, speed })),
      markIntro: () => save((p) => ({ ...p, seenIntro: true })),
      reset: () => save(() => EMPTY),
    }),
    [progress, loaded, save],
  )
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

export function useProgress() {
  const c = useContext(ProgressContext)
  if (!c) throw new Error('useProgress needs ProgressProvider')
  return c
}

/** Every level in play order: the pipe chapters, then the turn-based ones. */
export const ALL_LEVELS: { id: string; name: string; chapter: number }[] = [...LEVELS, ...VESSEL_LEVELS]
const inChapter = (ch: number): { id: string }[] => (ch <= 3 ? levelsIn(ch as 1 | 2 | 3) : vesselLevelsIn(ch))
/** Where a level is played: the pipe board or the jugs-and-locks board. */
export const levelRoute = (id: string) => (Number(id.split('-')[0]) >= 4 ? `/vessel?id=${id}` : `/play?id=${id}`)

export const totalStars = (p: Progress) => ALL_LEVELS.reduce((s, l) => s + (p.stars[l.id] ?? 0), 0)
export const chapterStars = (p: Progress, ch: number) => inChapter(ch).reduce((s, l) => s + (p.stars[l.id] ?? 0), 0)
export const chapterOpen = (p: Progress, ch: number) => totalStars(p) >= [...CHAPTERS, ...VESSEL_CHAPTERS].find((c) => c.id === ch)!.needStars
/** A level opens once its chapter is open and the one before it in the chapter has a star. */
export function levelOpen(p: Progress, id: string) {
  const lv = ALL_LEVELS.find((l) => l.id === id)
  if (!lv || !chapterOpen(p, lv.chapter)) return false
  const inCh = inChapter(lv.chapter)
  const i = inCh.findIndex((l) => l.id === id)
  return i === 0 || (p.stars[inCh[i - 1].id] ?? 0) > 0
}

export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
