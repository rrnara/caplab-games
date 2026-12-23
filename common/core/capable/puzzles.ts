// Capable's own puzzles: seeded generators, checks and grading. Every board is built from a known
// answer, so nothing unsolvable is ever served. The seven shared puzzles (common/core/puzzles.ts)
// join these under Capable names.
import { createRng, pick, shuffle, type Rng } from '../rng'
import type { Difficulty, PuzzleKind, Quality } from '../puzzles'
import { NEAR_CATEGORIES, ORDER_SETS, QUIZ, WORD_BANK } from './content'

export type Capability = 'numbers' | 'words' | 'knowledge' | 'logic' | 'vision' | 'memory'
export const CAPABILITIES: Capability[] = ['numbers', 'words', 'knowledge', 'logic', 'vision', 'memory']

/** Puzzles built for Capable. */
export type OwnKind = 'target' | 'estimate' | 'jumble' | 'oddword' | 'quiz' | 'order' | 'sequence' | 'lights' | 'turn' | 'grid' | 'mirror' | 'flaw' | 'kolam' | 'petals'
export type CapKind = OwnKind | PuzzleKind

/** Which puzzles train each Capability. Each puzzle counts toward exactly one. */
export const CAPABILITY_KINDS: Record<Capability, CapKind[]> = {
  numbers: ['target', 'estimate', 'count'],
  words: ['jumble', 'oddword'],
  knowledge: ['quiz', 'order'],
  logic: ['sequence', 'lights', 'fuse', 'reef', 'kolam', 'petals'],
  vision: ['turn', 'gunner', 'spot', 'mirror', 'flaw'],
  memory: ['grid', 'flags', 'pairs'],
}

export const capabilityOf = (kind: CapKind): Capability => CAPABILITIES.find((c) => CAPABILITY_KINDS[c].includes(kind))!

const SHARED: PuzzleKind[] = ['fuse', 'reef', 'flags', 'gunner', 'pairs', 'spot', 'count']
export const isShared = (kind: CapKind): kind is PuzzleKind => (SHARED as string[]).includes(kind)

/** Seconds allowed, and the time to beat for a critical, per difficulty. */
export const OWN_TIMES: Record<OwnKind, Record<Difficulty, { limit: number; crit: number }>> = {
  target: { 1: { limit: 60, crit: 25 }, 2: { limit: 90, crit: 40 }, 3: { limit: 120, crit: 60 } },
  estimate: { 1: { limit: 30, crit: 15 }, 2: { limit: 30, crit: 15 }, 3: { limit: 30, crit: 15 } },
  jumble: { 1: { limit: 45, crit: 20 }, 2: { limit: 60, crit: 30 }, 3: { limit: 75, crit: 40 } },
  oddword: { 1: { limit: 30, crit: 15 }, 2: { limit: 35, crit: 18 }, 3: { limit: 40, crit: 20 } },
  quiz: { 1: { limit: 40, crit: 20 }, 2: { limit: 45, crit: 24 }, 3: { limit: 50, crit: 28 } },
  order: { 1: { limit: 40, crit: 18 }, 2: { limit: 50, crit: 25 }, 3: { limit: 60, crit: 32 } },
  sequence: { 1: { limit: 45, crit: 20 }, 2: { limit: 60, crit: 28 }, 3: { limit: 75, crit: 35 } },
  lights: { 1: { limit: 45, crit: 15 }, 2: { limit: 60, crit: 25 }, 3: { limit: 90, crit: 40 } },
  turn: { 1: { limit: 40, crit: 18 }, 2: { limit: 50, crit: 24 }, 3: { limit: 60, crit: 30 } },
  grid: { 1: { limit: 30, crit: 12 }, 2: { limit: 35, crit: 15 }, 3: { limit: 40, crit: 18 } },
  mirror: { 1: { limit: 40, crit: 18 }, 2: { limit: 50, crit: 25 }, 3: { limit: 60, crit: 32 } },
  flaw: { 1: { limit: 30, crit: 12 }, 2: { limit: 35, crit: 16 }, 3: { limit: 45, crit: 22 } },
  kolam: { 1: { limit: 45, crit: 15 }, 2: { limit: 60, crit: 25 }, 3: { limit: 80, crit: 38 } },
  petals: { 1: { limit: 45, crit: 20 }, 2: { limit: 60, crit: 30 }, 3: { limit: 100, crit: 55 } },
}

/**
 * Grade a finished puzzle. Critical: no mistakes, under the critical time, no hints.
 * Solid: finished with at most `okMistakes`. Hints are free in Capable but cap the grade at Solid.
 */
export function gradeOwn(kind: OwnKind, difficulty: Difficulty, o: { seconds: number; solved: boolean; mistakes: number; hints: number; okMistakes?: number }): Quality {
  const t = OWN_TIMES[kind][difficulty]
  if (!o.solved || o.seconds > t.limit || o.mistakes > (o.okMistakes ?? 1)) return 'miss'
  if (o.mistakes === 0 && o.seconds <= t.crit && o.hints === 0) return 'crit'
  return 'ok'
}

/** Shared puzzles grade themselves; Capable only applies its hint rule. */
export const capForHints = (q: Quality, hints: number): Quality => (hints > 0 && q === 'crit' ? 'ok' : q)

// ── Multiple choice: Gut Check, One Odd Word, Speed Round, What's Next, Match the Turn ──────────

export interface ChoiceRound<P> {
  prompt: P
  options: string[]
  answer: number
}

/** Shuffle options (the first is right) and note where the answer landed. */
function choice<P>(prompt: P, right: string, wrong: string[], rng: Rng): ChoiceRound<P> {
  const options = shuffle([right, ...wrong], rng)
  return { prompt, options, answer: options.indexOf(right) }
}

/** Gut Check: dots flash; estimate how many. */
export interface EstimatePrompt {
  dots: { x: number; y: number; r: number }[]
  /** Milliseconds the dots stay up. */
  flash: number
}

export function makeEstimate(seed: number, d: Difficulty): ChoiceRound<EstimatePrompt>[] {
  const rng = createRng(seed)
  const [lo, hi] = d === 1 ? [5, 12] : d === 2 ? [10, 25] : [20, 45]
  return [0, 1, 2].map(() => {
    const n = lo + Math.floor(rng.next() * (hi - lo + 1))
    const dots: EstimatePrompt['dots'] = []
    let guard = 0
    while (dots.length < n && guard++ < 5000) {
      const r = 0.025 + rng.next() * 0.02
      const x = r + rng.next() * (1 - 2 * r)
      const y = r + rng.next() * (1 - 2 * r)
      if (dots.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + 0.01)) dots.push({ x, y, r })
    }
    const count = dots.length
    const step = Math.max(1, Math.round(count * (d === 1 ? 0.25 : d === 2 ? 0.2 : 0.15)))
    const offsets = shuffle([-2, -1, 1, 2], rng).slice(0, 3)
    const wrong = offsets.map((k) => Math.max(1, count + k * step)).filter((x, i, a) => x !== count && a.indexOf(x) === i)
    while (wrong.length < 3) wrong.push(count + step * (wrong.length + 3))
    return choice({ dots, flash: d === 1 ? 1500 : d === 2 ? 1200 : 1000 }, String(count), wrong.map(String), rng)
  })
}

/** One Odd Word: all but one share a category. */
export interface OddPrompt {
  /** The category the others share (shown after answering). */
  link: string
}

export function makeOddWord(seed: number, d: Difficulty): ChoiceRound<OddPrompt>[] {
  const rng = createRng(seed)
  return [0, 1, 2].map(() => {
    let main = pick(WORD_BANK, rng)
    let other = pick(
      WORD_BANK.filter((c) => c !== main),
      rng,
    )
    if (d === 3) {
      const [a, b] = pick(NEAR_CATEGORIES, rng)
      main = WORD_BANK.find((c) => c.id === a)!
      other = WORD_BANK.find((c) => c.id === b)!
      if (rng.next() < 0.5) [main, other] = [other, main]
    }
    const same = shuffle(main.words, rng).slice(0, d === 1 ? 3 : 4)
    const odd = pick(other.words, rng)
    const options = shuffle([odd, ...same], rng)
    return { prompt: { link: main.label }, options, answer: options.indexOf(odd) }
  })
}

/**
 * Speed Round: quick multiple choice. `avoid` lists recently asked questions; they're skipped
 * while enough fresh ones remain.
 */
export function makeQuiz(seed: number, d: Difficulty, avoid: readonly string[] = []): ChoiceRound<{ q: string }>[] {
  const rng = createRng(seed)
  const seen = new Set(avoid)
  const fresh = (qs: typeof QUIZ) => (qs.filter((q) => !seen.has(q.q)).length >= 4 ? qs.filter((q) => !seen.has(q.q)) : qs)
  // Mostly this difficulty, with an easier one mixed in.
  const pool = shuffle(
    fresh(QUIZ.filter((q) => q.difficulty === d)),
    rng,
  )
  const easier = shuffle(
    fresh(QUIZ.filter((q) => q.difficulty < d)),
    rng,
  )
  const picked = [...pool.slice(0, 3), ...(easier.length ? easier.slice(0, 1) : pool.slice(3, 4))]
  return shuffle(picked, rng).map((q) => choice({ q: q.q }, q.options[0], q.options.slice(1), rng))
}

/** What's Next: a number sequence with a hidden rule. */
export interface SequencePrompt {
  shown: number[]
  /** The rule, shown after answering. */
  rule: string
}

export function makeSequence(seed: number, d: Difficulty): ChoiceRound<SequencePrompt>[] {
  const rng = createRng(seed)
  const int = (a: number, b: number) => a + Math.floor(rng.next() * (b - a + 1))
  const rules: Record<Difficulty, (() => { terms: number[]; rule: string })[]> = {
    1: [
      () => {
        const a = int(1, 20)
        const k = int(2, 9)
        return { terms: [0, 1, 2, 3, 4, 5].map((i) => a + i * k), rule: `+${k} each time` }
      },
      () => {
        const a = int(1, 5)
        return { terms: [0, 1, 2, 3, 4, 5].map((i) => a * 2 ** i), rule: '×2 each time' }
      },
      () => {
        const a = int(60, 99)
        const k = int(2, 9)
        return { terms: [0, 1, 2, 3, 4, 5].map((i) => a - i * k), rule: `−${k} each time` }
      },
    ],
    2: [
      () => {
        const a = int(1, 6)
        return { terms: [0, 1, 2, 3, 4, 5].map((i) => (a + i) ** 2), rule: 'square numbers' }
      },
      () => {
        const a = int(1, 4)
        return { terms: [0, 1, 2, 3, 4, 5].map((i) => a * 3 ** i), rule: '×3 each time' }
      },
      () => {
        const a = int(1, 10)
        const [p, q] = [int(2, 6), int(7, 12)]
        const t = [a]
        for (let i = 1; i < 6; i++) t.push(t[i - 1] + (i % 2 ? p : q))
        return { terms: t, rule: `+${p}, +${q} alternating` }
      },
      () => {
        const a = int(1, 10)
        const t = [a]
        for (let i = 1; i < 6; i++) t.push(t[i - 1] + i)
        return { terms: t, rule: '+1, +2, +3… growing steps' }
      },
    ],
    3: [
      () => {
        const t = [int(1, 4), int(2, 6)]
        for (let i = 2; i < 6; i++) t.push(t[i - 1] + t[i - 2])
        return { terms: t, rule: 'add the two before' }
      },
      () => {
        const t = [int(1, 5)]
        for (let i = 1; i < 6; i++) t.push(i % 2 ? t[i - 1] * 2 : t[i - 1] + 3)
        return { terms: t, rule: '×2, +3 alternating' }
      },
      () => {
        const a = int(2, 9)
        const t = [a]
        for (let i = 1; i < 6; i++) t.push(t[i - 1] + 2 * i + 1)
        return { terms: t, rule: '+3, +5, +7… odd steps' }
      },
      () => {
        const a = int(1, 4)
        return { terms: [0, 1, 2, 3, 4, 5].map((i) => (a + i) ** 3), rule: 'cube numbers' }
      },
    ],
  }
  return [0, 1, 2].map(() => {
    const { terms, rule } = pick(rules[d], rng)()
    const answer = terms[5]
    const gap = Math.max(1, Math.abs(terms[5] - terms[4]))
    const candidates = [answer + gap, answer - gap, answer + 1, answer - 1, answer + 2 * gap, terms[4] * 2]
    const wrong = shuffle(
      candidates.filter((x, i, a) => x !== answer && x > 0 && a.indexOf(x) === i),
      rng,
    ).slice(0, 3)
    return choice({ shown: terms.slice(0, 5), rule }, String(answer), wrong.map(String), rng)
  })
}

/** Match the Turn: which shape is the reference, only turned (not flipped)? */
export interface TurnPrompt {
  /** Cells of the reference shape. Options are encoded as JSON cell lists. */
  shape: [number, number][]
}

type Cells = [number, number][]
const norm = (cells: Cells): Cells => {
  const r0 = Math.min(...cells.map((c) => c[0]))
  const c0 = Math.min(...cells.map((c) => c[1]))
  return cells.map(([r, c]): [number, number] => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
}
const rot = (cells: Cells): Cells => norm(cells.map(([r, c]): [number, number] => [c, -r]))
const flip = (cells: Cells): Cells => norm(cells.map(([r, c]): [number, number] => [r, -c]))
const key = (cells: Cells) => JSON.stringify(norm(cells))
const rotations = (cells: Cells) => {
  const out = [norm(cells)]
  for (let i = 0; i < 3; i++) out.push(rot(out[i]))
  return out
}

export function makeTurn(seed: number, d: Difficulty): ChoiceRound<TurnPrompt>[] {
  const rng = createRng(seed)
  const size = d === 1 ? 5 : d === 2 ? 6 : 7
  return [0, 1, 2].map(() => {
    // Grow a random shape until it's chiral (its mirror image isn't one of its rotations).
    for (;;) {
      const cells: Cells = [[0, 0]]
      while (cells.length < size) {
        const [r, c] = pick(cells, rng)
        const [dr, dc] = pick(
          [
            [0, 1],
            [1, 0],
            [0, -1],
            [-1, 0],
          ] as const,
          rng,
        )
        if (!cells.some((x) => x[0] === r + dr && x[1] === c + dc)) cells.push([r + dr, c + dc])
      }
      const shape = norm(cells)
      const turns = rotations(shape)
      const mirrors = rotations(flip(shape))
      if (mirrors.some((m) => turns.some((t) => key(t) === key(m)))) continue
      // Distinct-looking options: the reference turned once or more, and three mirror images.
      const right = turns[1 + Math.floor(rng.next() * 3)]
      const mirrorKeys = [...new Set(mirrors.map(key))]
      const need = d === 1 ? 2 : 3
      if (mirrorKeys.length < need) continue
      return choice({ shape }, key(right), shuffle(mirrorKeys, rng).slice(0, need), rng)
    }
  })
}

// ── Hit the Target ──────────────────────────────────────────────────────────────────────────

export type Op = '+' | '−' | '×'
export interface TargetStep {
  a: number
  op: Op
  b: number
  result: number
}
export interface TargetPuzzle {
  numbers: number[]
  target: number
  /** One way to get there (used for hints). */
  solution: TargetStep[]
}

export const applyOp = (a: number, op: Op, b: number) => (op === '+' ? a + b : op === '−' ? a - b : a * b)

export function makeTarget(seed: number, d: Difficulty): TargetPuzzle {
  const rng = createRng(seed)
  const count = d === 1 ? 4 : d === 2 ? 5 : 6
  const steps = d === 1 ? 2 : d === 2 ? 3 : 4
  const [lo, hi] = d === 1 ? [10, 60] : d === 2 ? [40, 200] : [100, 600]
  for (;;) {
    const numbers = Array.from({ length: count }, (_, i) => (d === 3 && i === 0 ? pick([10, 25, 50], rng) : 1 + Math.floor(rng.next() * 9)))
    const pool = [...numbers]
    const solution: TargetStep[] = []
    for (let s = 0; s < steps; s++) {
      const i = Math.floor(rng.next() * pool.length)
      const a = pool.splice(i, 1)[0]
      const j = Math.floor(rng.next() * pool.length)
      const b = pool.splice(j, 1)[0]
      const [x, y] = a >= b ? [a, b] : [b, a]
      const op = pick<Op>(x * y > hi ? ['+', '−'] : ['+', '−', '×', '×'], rng)
      const result = applyOp(x, op, y)
      if (result <= 0) break
      solution.push({ a: x, op, b: y, result })
      pool.push(result)
    }
    const target = solution.at(-1)?.result ?? 0
    if (solution.length === steps && target >= lo && target <= hi && !numbers.includes(target)) return { numbers, target, solution }
  }
}

// ── Jumble Rush ─────────────────────────────────────────────────────────────────────────────

export interface JumbleWord {
  word: string
  letters: string[]
  category: string
}

const sortLetters = (w: string) => [...w].sort().join('')

export function makeJumble(seed: number, d: Difficulty): JumbleWord[] {
  const rng = createRng(seed)
  const [lo, hi] = d === 1 ? [4, 5] : d === 2 ? [5, 6] : [7, 8]
  const words = WORD_BANK.flatMap((c) => c.words.filter((w) => w.length >= lo && w.length <= hi).map((w) => ({ w, label: c.label })))
  return shuffle(words, rng)
    .slice(0, 3)
    .map(({ w, label }) => {
      let letters = [...w]
      for (let i = 0; i < 10 && letters.join('') === w; i++) letters = shuffle([...w], rng)
      return { word: w, letters, category: label }
    })
}

/** Right if it's the word, or another word from the bank with the same letters (LEMON / MELON). */
export const jumbleCorrect = (j: JumbleWord, guess: string) =>
  guess === j.word || (sortLetters(guess) === sortLetters(j.word) && WORD_BANK.some((c) => c.words.includes(guess)))

// ── Put It in Order ─────────────────────────────────────────────────────────────────────────

export interface OrderRound {
  prompt: string
  /** Shown shuffled; `order` lists their indexes in the right order. */
  items: { name: string; note: string }[]
  order: number[]
}

export function makeOrder(seed: number, d: Difficulty): OrderRound[] {
  const rng = createRng(seed)
  const n = d === 1 ? 3 : d === 2 ? 4 : 5
  return shuffle(ORDER_SETS, rng)
    .slice(0, 2)
    .map((set) => {
      const items = shuffle(set.items, rng).slice(0, n)
      const sorted = [...items].sort((a, b) => (set.descending ? b.value - a.value : a.value - b.value))
      return { prompt: set.prompt, items: items.map(({ name, note }) => ({ name, note })), order: sorted.map((x) => items.indexOf(x)) }
    })
}

// ── Switch It Off (lights out) ──────────────────────────────────────────────────────────────

export interface LightsPuzzle {
  n: number
  /** Lit cells (true = on). */
  on: boolean[]
  /** Presses that clear the board, in any order. */
  presses: number[]
}

export function pressLight(n: number, on: boolean[], i: number): boolean[] {
  const next = [...on]
  const r = Math.floor(i / n)
  const c = i % n
  for (const [dr, dc] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const rr = r + dr
    const cc = c + dc
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) next[rr * n + cc] = !next[rr * n + cc]
  }
  return next
}

export function makeLights(seed: number, d: Difficulty): LightsPuzzle {
  const rng = createRng(seed)
  const n = d === 1 ? 3 : d === 2 ? 4 : 5
  const k = d === 1 ? 3 : d === 2 ? 5 : 7
  const presses = shuffle(
    Array.from({ length: n * n }, (_, i) => i),
    rng,
  ).slice(0, k)
  let on = Array<boolean>(n * n).fill(false)
  for (const i of presses) on = pressLight(n, on, i)
  return { n, on, presses }
}

/**
 * Presses still needed after the player's taps: pressing a cell twice cancels out, so it's the
 * puzzle's presses with each tapped cell toggled in or out.
 */
export function lightsRemaining(p: LightsPuzzle, taps: number[]): number[] {
  const set = new Set(p.presses)
  for (const t of taps) set.has(t) ? set.delete(t) : set.add(t)
  return [...set]
}

// ── Grid Recall ─────────────────────────────────────────────────────────────────────────────

export interface GridPuzzle {
  n: number
  lit: number[]
  /** Milliseconds the pattern shows. */
  flash: number
}

export function makeGrid(seed: number, d: Difficulty): GridPuzzle {
  const rng = createRng(seed)
  const n = d === 1 ? 4 : 5
  const count = d === 1 ? 4 : d === 2 ? 6 : 8
  return {
    n,
    lit: shuffle(
      Array.from({ length: n * n }, (_, i) => i),
      rng,
    ).slice(0, count),
    flash: d === 3 ? 1800 : 2200,
  }
}
