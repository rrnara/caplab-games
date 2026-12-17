// Seeded PRNG (mulberry32). The state is a single 32-bit number, so it can be stored in
// serializable game state and resumed exactly. Same seed → same sequence on every device.
export interface Rng {
  next(): number
  readonly state: number
}

export function createRng(state: number): Rng {
  let a = state >>> 0
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0
      let t = a
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    get state() {
      return a
    },
  }
}

/** Hash a string (e.g. "capital:2026-12-16") into a 32-bit seed (FNV-1a). */
export function seedFromString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Independent sub-seed for a named stream, so streams don't affect each other. */
export const deriveSeed = (seed: number, label: string) => seedFromString(`${seed >>> 0}:${label}`)

export const rollDie = (rng: Rng, sides = 6) => 1 + Math.floor(rng.next() * sides)

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function pickWeighted<T>(items: readonly T[], weight: (item: T) => number, rng: Rng): T {
  const total = items.reduce((sum, it) => sum + weight(it), 0)
  let r = rng.next() * total
  for (const it of items) {
    r -= weight(it)
    if (r < 0) return it
  }
  return items[items.length - 1]
}

export const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng.next() * items.length)]
