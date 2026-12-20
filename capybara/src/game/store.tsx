import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { advance, createPond, type PondState } from 'src/common/core/capybara'

const POND_KEY = 'capybara:pond'
const PREFS_KEY = 'capybara:prefs'

export interface Prefs {
  introSeen?: boolean
  /** One-time hints the player has dismissed. */
  tipsSeen?: string[]
}

interface Ctx {
  pond: PondState | null
  prefs: Prefs
  /** Replace the pond with a new state (from one of the engine's actions). */
  commit: (next: PondState) => void
  setPrefs: (p: Partial<Prefs>) => void
  /** Start over with a brand-new pond. */
  reset: () => void
}

const PondContext = createContext<Ctx | null>(null)

export function PondProvider({ children }: { children: ReactNode }) {
  const [pond, setPond] = useState<PondState | null>(null)
  const [prefs, setPrefsState] = useState<Prefs>({})
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    ;(async () => {
      const [raw, rawPrefs] = await Promise.all([AsyncStorage.getItem(POND_KEY), AsyncStorage.getItem(PREFS_KEY)])
      const now = Date.now()
      let p: PondState | null = null
      try {
        p = raw ? (JSON.parse(raw) as PondState) : null
      } catch {
        p = null
      }
      if (!p || p.version !== 1) p = createPond((now ^ (Math.random() * 0x7fffffff)) >>> 0, now)
      setPrefsState(rawPrefs ? JSON.parse(rawPrefs) : {})
      setPond(advance(p, now))
    })()
  }, [])

  // Save shortly after every change.
  useEffect(() => {
    if (!pond) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => AsyncStorage.setItem(POND_KEY, JSON.stringify(pond)), 400)
  }, [pond])

  // Life goes on: every few seconds, and whenever the app comes back.
  useEffect(() => {
    const tick = () => setPond((p) => (p ? advance(p, Date.now()) : p))
    const id = setInterval(tick, 4000)
    const sub = AppState.addEventListener('change', (st) => st === 'active' && tick())
    return () => {
      clearInterval(id)
      sub.remove()
    }
  }, [])

  const commit = useCallback((next: PondState) => setPond(next), [])
  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((old) => {
      const merged = { ...old, ...p }
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(merged))
      return merged
    })
  }, [])
  const reset = useCallback(() => {
    const now = Date.now()
    setPond(createPond((now ^ (Math.random() * 0x7fffffff)) >>> 0, now))
  }, [])

  return <PondContext.Provider value={{ pond, prefs, commit, setPrefs, reset }}>{children}</PondContext.Provider>
}

export function usePond() {
  const ctx = useContext(PondContext)
  if (!ctx) throw new Error('usePond outside PondProvider')
  return ctx
}

/** The current time, refreshed every `ms` milliseconds. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

export function formatLeft(ms: number) {
  const s = Math.ceil(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.ceil(s / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}
