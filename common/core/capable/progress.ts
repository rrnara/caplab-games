// Capable's progression: XP and levels per Capability, difficulty from level, the Daily Climb,
// streaks with a weekly freeze, and badges. Pure functions over a small saved profile.
import { deriveSeed, seedFromString, createRng, pick, shuffle } from '../rng'
import type { Difficulty, Quality } from '../puzzles'
import { CAPABILITIES, CAPABILITY_KINDS, type Capability, type CapKind } from './puzzles'

export interface Profile {
  version: 1
  xp: Record<Capability, number>
  /** Puzzles played and criticals, per Capability. */
  played: Record<Capability, number>
  crits: Record<Capability, number>
  streak: { count: number; best: number; lastDate: string | null; freezeWeeks: string[] }
  /** Daily Climbs finished, by date (YYYY-MM-DD). */
  daily: Record<string, { grades: Quality[] }>
}

const zero = () => Object.fromEntries(CAPABILITIES.map((c) => [c, 0])) as Record<Capability, number>

export const newProfile = (): Profile => ({
  version: 1,
  xp: zero(),
  played: zero(),
  crits: zero(),
  streak: { count: 0, best: 0, lastDate: null, freezeWeeks: [] },
  daily: {},
})

// ── XP & levels ─────────────────────────────────────────────────────────────────────────────

export const XP_FOR: Record<Quality, number> = { crit: 30, ok: 20, miss: 5 }

/** XP a result earns: harder puzzles are worth a bit more. */
export const xpGain = (q: Quality, d: Difficulty) => Math.round(XP_FOR[q] * (1 + 0.25 * (d - 1)))

/** XP needed to go from `level` to `level + 1`: quick early on, then a steady climb. No cap. */
export const xpToNext = (level: number) => (level <= 10 ? 40 + 5 * level : 100 + 10 * (level - 10))

export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1
  let left = xp
  while (left >= xpToNext(level)) {
    left -= xpToNext(level)
    level++
  }
  return { level, into: left, need: xpToNext(level) }
}

/** Puzzle difficulty for a Capability level. */
export const difficultyFor = (level: number): Difficulty => (level <= 2 ? 1 : level <= 6 ? 2 : 3)

/** Record a result. Returns the new profile and any level reached. */
export function recordResult(p: Profile, cap: Capability, q: Quality, d: Difficulty): { profile: Profile; gained: number; levelUp: number | null } {
  const before = levelOf(p.xp[cap]).level
  const gained = xpGain(q, d)
  const profile: Profile = {
    ...p,
    xp: { ...p.xp, [cap]: p.xp[cap] + gained },
    played: { ...p.played, [cap]: p.played[cap] + 1 },
    crits: { ...p.crits, [cap]: p.crits[cap] + (q === 'crit' ? 1 : 0) },
  }
  const after = levelOf(profile.xp[cap]).level
  return { profile, gained, levelUp: after > before ? after : null }
}

// ── Sessions ────────────────────────────────────────────────────────────────────────────────

export type SessionKind = 'daily' | 'mix' | 'practice'

export interface SessionPuzzle {
  capability: Capability
  kind: CapKind
  difficulty: Difficulty
  seed: number
}

const levelsOf = (p: Profile) => Object.fromEntries(CAPABILITIES.map((c) => [c, levelOf(p.xp[c]).level])) as Record<Capability, number>

const puzzleFor = (cap: Capability, level: number, seed: number): SessionPuzzle => ({
  capability: cap,
  kind: pick(CAPABILITY_KINDS[cap], createRng(deriveSeed(seed, `kind:${cap}`))),
  difficulty: difficultyFor(level),
  seed: deriveSeed(seed, `board:${cap}`),
})

/** Daily Climb: one puzzle per Capability. Same puzzles for everyone on a date; difficulty follows your levels. */
export function dailyPlan(p: Profile, date: string): SessionPuzzle[] {
  const seed = seedFromString(`capable:${date}`)
  const levels = levelsOf(p)
  return CAPABILITIES.map((c) => puzzleFor(c, levels[c], seed))
}

/** Quick Mix: five random Capabilities. */
export function mixPlan(p: Profile, seed: number): SessionPuzzle[] {
  const levels = levelsOf(p)
  return shuffle(CAPABILITIES, createRng(seed))
    .slice(0, 5)
    .map((c, i) => puzzleFor(c, levels[c], deriveSeed(seed, `mix:${i}`)))
}

/** Practice: a few rounds of one Capability, cycling through its puzzles. */
export function practicePlan(p: Profile, cap: Capability, seed: number, rounds = 3): SessionPuzzle[] {
  const level = levelOf(p.xp[cap]).level
  const kinds = shuffle(CAPABILITY_KINDS[cap], createRng(seed))
  return Array.from({ length: rounds }, (_, i) => ({
    capability: cap,
    kind: kinds[i % kinds.length],
    difficulty: difficultyFor(level),
    seed: deriveSeed(seed, `practice:${i}`),
  }))
}

// ── Streaks ─────────────────────────────────────────────────────────────────────────────────

const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86400000)
/** Week id (Monday-based) for the weekly streak freeze. */
const weekOf = (date: string) => String(Math.floor((dayNumber(date) + 3) / 7))
const dateOf = (day: number) => new Date(day * 86400000).toISOString().slice(0, 10)

/**
 * Finish the Daily Climb on `date`. A streak survives one missed day per week (the freeze);
 * missing more resets it. Doing the climb twice on one day counts once.
 */
export function finishDaily(p: Profile, date: string, grades: Quality[]): Profile {
  const s = p.streak
  let count = 1
  let freezeWeeks = s.freezeWeeks
  if (s.lastDate === date) count = s.count
  else if (s.lastDate) {
    const gap = dayNumber(date) - dayNumber(s.lastDate)
    const missed = dateOf(dayNumber(date) - 1)
    if (gap === 1) count = s.count + 1
    else if (gap === 2 && !s.freezeWeeks.includes(weekOf(missed))) {
      count = s.count + 1
      freezeWeeks = [...s.freezeWeeks, weekOf(missed)].slice(-8)
    }
  }
  return {
    ...p,
    streak: { count, best: Math.max(s.best, count), lastDate: date, freezeWeeks },
    daily: { ...p.daily, [date]: p.daily[date] ?? { grades } },
  }
}

/** The streak as it stands today: 0 if it has already lapsed. */
export function currentStreak(p: Profile, today: string): number {
  const { lastDate, count, freezeWeeks } = p.streak
  if (!lastDate) return 0
  const gap = dayNumber(today) - dayNumber(lastDate)
  if (gap <= 1) return count
  if (gap === 2 && !freezeWeeks.includes(weekOf(dateOf(dayNumber(today) - 1)))) return count
  return 0
}

// ── Badges ──────────────────────────────────────────────────────────────────────────────────

export const TIERS = [
  { level: 5, name: 'Bronze', emoji: '🥉' },
  { level: 10, name: 'Silver', emoji: '🥈' },
  { level: 20, name: 'Gold', emoji: '🥇' },
  { level: 35, name: 'Platinum', emoji: '💎' },
] as const

export const tierOf = (level: number) => [...TIERS].reverse().find((t) => level >= t.level) ?? null

export interface Badge {
  id: string
  emoji: string
  name: string
  text: string
  earned: boolean
}

/** Breadth and habit badges. Badges never decay. */
export function badges(p: Profile): Badge[] {
  const levels = CAPABILITIES.map((c) => levelOf(p.xp[c]).level)
  const climbs = Object.keys(p.daily).length
  return [
    { id: 'first', emoji: '🧗', name: 'First Climb', text: 'Finish a Daily Climb', earned: climbs >= 1 },
    { id: 'all5', emoji: '🌈', name: 'All-Rounder', text: 'Level 5 in all six', earned: levels.every((l) => l >= 5) },
    { id: 'all10', emoji: '🦉', name: 'Polymath', text: 'Level 10 in all six', earned: levels.every((l) => l >= 10) },
    { id: 'streak7', emoji: '🔥', name: 'On a Roll', text: 'A 7-day streak', earned: p.streak.best >= 7 },
    { id: 'streak30', emoji: '☄️', name: 'Unstoppable', text: 'A 30-day streak', earned: p.streak.best >= 30 },
    { id: 'crit50', emoji: '🌟', name: 'Sharp', text: '50 criticals', earned: CAPABILITIES.reduce((n, c) => n + p.crits[c], 0) >= 50 },
  ]
}
