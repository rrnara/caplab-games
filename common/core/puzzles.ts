// Puzzles shared by the Cap games (Captain's duels, Capital's takeovers and negotiations).
// Pure and seeded: the same seed always gives the same puzzle, so both sides of a duel (and
// every player of a daily game) face identical boards, and a solution can be checked by replaying it.
// Each game gives the same seven puzzles its own look (see the apps' puzzle skins).
import type { Traits } from './personas'
import { createRng, type Rng } from './rng'

export type PuzzleKind = 'fuse' | 'reef' | 'flags' | 'gunner' | 'pairs' | 'spot' | 'count'
export const PUZZLE_KINDS: PuzzleKind[] = ['fuse', 'reef', 'flags', 'gunner', 'pairs', 'spot', 'count']
export type Difficulty = 1 | 2 | 3
/** How well a player solved their puzzle: critical, solid, or fumbled. */
export type Quality = 'crit' | 'ok' | 'miss'
/** Grades as numbers, for comparing two players' results. */
export const QUALITY_RANK: Record<Quality, number> = { crit: 2, ok: 1, miss: 0 }

/** Seconds allowed, and the time to beat for a critical result. */
export const PUZZLE_TIMES: Record<PuzzleKind, Record<Difficulty, { limit: number; crit: number }>> = {
  fuse: { 1: { limit: 45, crit: 20 }, 2: { limit: 60, crit: 28 }, 3: { limit: 80, crit: 40 } },
  reef: { 1: { limit: 25, crit: 12 }, 2: { limit: 35, crit: 16 }, 3: { limit: 45, crit: 24 } },
  flags: { 1: { limit: 20, crit: 20 }, 2: { limit: 25, crit: 25 }, 3: { limit: 30, crit: 30 } },
  // Gunner: three shots, graded by hits; the clock only stops a stalled duel.
  gunner: { 1: { limit: 25, crit: 25 }, 2: { limit: 25, crit: 25 }, 3: { limit: 25, crit: 25 } },
  // Pairs: graded by wrong guesses; finish in time.
  pairs: { 1: { limit: 45, crit: 45 }, 2: { limit: 60, crit: 60 }, 3: { limit: 80, crit: 80 } },
  // Spot it: three quick rounds, graded by finds; each round has its own short clock.
  spot: { 1: { limit: 26, crit: 26 }, 2: { limit: 23, crit: 23 }, 3: { limit: 20, crit: 20 } },
  // Count: three quick questions, graded by right answers; each round has its own short clock.
  count: { 1: { limit: 31, crit: 31 }, 2: { limit: 34, crit: 34 }, 3: { limit: 31, crit: 31 } },
}

const ri = (rng: Rng, n: number) => Math.floor(rng.next() * n)

// ─── Directions ────────────────────────────────────────────────────────────────
export type Dir = 0 | 1 | 2 | 3 // N E S W
export const DR = [-1, 0, 1, 0]
export const DC = [0, 1, 0, -1]
export const opposite = (d: Dir) => ((d + 2) % 4) as Dir

// ─── Light the Fuse: rotate rope tiles to connect fuse to keg ──────────────────
export type FuseKind = 'straight' | 'corner'
export interface FuseTile {
  kind: FuseKind
  rot: number
  /** Part of the intended route (for hints and tests only; any connecting route wins). */
  path: boolean
}
export interface FusePuzzle {
  w: number
  h: number
  /** Row where the fuse enters from the left edge. */
  startRow: number
  /** Row where the keg sits beyond the right edge. */
  endRow: number
  tiles: FuseTile[]
  /** The intended route, in order from the fuse: tile index and the rotation that connects it. */
  route: { index: number; rot: number }[]
}

/** The two sides a tile opens to. */
export function openings(t: { kind: FuseKind; rot: number }): [Dir, Dir] {
  const r = ((t.rot % 4) + 4) % 4
  if (t.kind === 'straight') return r % 2 === 0 ? [1, 3] : [0, 2]
  return ([[0, 1], [1, 2], [2, 3], [3, 0]] as [Dir, Dir][])[r]
}

function tileFor(a: Dir, b: Dir): { kind: FuseKind; rot: number } {
  if (a === opposite(b)) return { kind: 'straight', rot: a % 2 === 1 ? 0 : 1 }
  for (let rot = 0; rot < 4; rot++) {
    const [x, y] = openings({ kind: 'corner', rot })
    if ((x === a && y === b) || (x === b && y === a)) return { kind: 'corner', rot }
  }
  throw new Error('unreachable')
}

const FUSE_SIZE: Record<Difficulty, { w: number; h: number; minLen: number }> = {
  1: { w: 4, h: 4, minLen: 6 },
  2: { w: 5, h: 5, minLen: 9 },
  3: { w: 6, h: 6, minLen: 13 },
}

export function makeFuse(seed: number, difficulty: Difficulty): FusePuzzle {
  const rng = createRng(seed)
  const { w, h, minLen } = FUSE_SIZE[difficulty]
  for (let attempt = 0; attempt < 400; attempt++) {
    const startRow = ri(rng, h)
    const path = walk(rng, w, h, startRow, minLen)
    if (!path) continue
    const tiles: FuseTile[] = Array.from({ length: w * h }, () => ({
      kind: rng.next() < 0.5 ? 'straight' : 'corner',
      rot: ri(rng, 4),
      path: false,
    }))
    const route: { index: number; rot: number }[] = []
    for (let i = 0; i < path.length; i++) {
      const [r, c] = path[i]
      const enter: Dir = i === 0 ? 3 : dirBetween(path[i], path[i - 1])
      const exit: Dir = i === path.length - 1 ? 1 : dirBetween(path[i], path[i + 1])
      const t = tileFor(enter, exit)
      // Scramble: always leave the route broken.
      const turn = t.kind === 'straight' ? 1 : 1 + ri(rng, 3)
      tiles[r * w + c] = { kind: t.kind, rot: (t.rot + turn) % 4, path: true }
      route.push({ index: r * w + c, rot: t.rot })
    }
    const endRow = path[path.length - 1][0]
    const p = { w, h, startRow, endRow, tiles, route }
    if (!fuseSolved(p)) return p
  }
  throw new Error('could not build fuse puzzle')
}

function dirBetween(from: [number, number], to: [number, number]): Dir {
  const dr = to[0] - from[0]
  const dc = to[1] - from[1]
  return (dr === -1 ? 0 : dc === 1 ? 1 : dr === 1 ? 2 : 3) as Dir
}

/** Random self-avoiding walk from the left edge to the right edge, at least minLen tiles. */
function walk(rng: Rng, w: number, h: number, startRow: number, minLen: number): [number, number][] | null {
  const seen = new Set<number>()
  const path: [number, number][] = []
  let steps = 0
  const go = (r: number, c: number): boolean => {
    if (++steps > 4000) return false
    seen.add(r * w + c)
    path.push([r, c])
    if (c === w - 1 && path.length >= minLen) return true
    const dirs = [0, 1, 2, 3].sort(() => rng.next() - 0.5) as Dir[]
    for (const d of dirs) {
      const nr = r + DR[d]
      const nc = c + DC[d]
      if (nr < 0 || nr >= h || nc < 0 || nc >= w || seen.has(nr * w + nc)) continue
      if (go(nr, nc)) return true
    }
    seen.delete(r * w + c)
    path.pop()
    return false
  }
  return go(startRow, 0) ? path : null
}

/** Follow the fuse from the left edge; true when it leaves the right edge at the keg's row. */
export function fuseTrace(p: FusePuzzle): { cells: number[]; solved: boolean } {
  let r = p.startRow
  let c = 0
  let enter: Dir = 3
  const cells: number[] = []
  for (let guard = 0; guard <= p.w * p.h; guard++) {
    const t = p.tiles[r * p.w + c]
    const [a, b] = openings(t)
    if (a !== enter && b !== enter) return { cells, solved: false }
    cells.push(r * p.w + c)
    const out = a === enter ? b : a
    if (c === p.w - 1 && out === 1) return { cells, solved: r === p.endRow }
    r += DR[out]
    c += DC[out]
    enter = opposite(out)
    if (r < 0 || r >= p.h || c < 0 || c >= p.w) return { cells, solved: false }
  }
  return { cells, solved: false }
}

export const fuseSolved = (p: FusePuzzle) => fuseTrace(p).solved

export function rotateTile(p: FusePuzzle, index: number): FusePuzzle {
  return { ...p, tiles: p.tiles.map((t, i) => (i === index ? { ...t, rot: (t.rot + 1) % 4 } : t)) }
}

/**
 * Hint: the first tile along the intended route that isn't turned to connect, and how many
 * taps (quarter turns clockwise) it needs. `rots` are the current rotations. Null when none.
 */
export function fuseHint(p: FusePuzzle, rots: number[]): { index: number; taps: number } | null {
  for (const step of p.route) {
    const t = p.tiles[step.index]
    const cur = ((rots[step.index] % 4) + 4) % 4
    const period = t.kind === 'straight' ? 2 : 4
    const taps = (((step.rot - cur) % period) + period) % period
    if (taps) return { index: step.index, taps }
  }
  return null
}

// ─── Reef Run: the ship slides until it hits a rock or the edge ────────────────
export interface ReefPuzzle {
  w: number
  h: number
  rocks: boolean[]
  start: number
  goal: number
  /** Fewest moves to the goal. */
  par: number
}

const REEF_SIZE: Record<Difficulty, { w: number; h: number; lo: number; hi: number; density: number }> = {
  1: { w: 6, h: 6, lo: 2, hi: 3, density: 0.16 },
  2: { w: 7, h: 7, lo: 3, hi: 5, density: 0.18 },
  3: { w: 8, h: 8, lo: 5, hi: 7, density: 0.2 },
}

/** Where a slide in direction d from `pos` stops. Passing over the goal stops there. */
export function slide(p: Pick<ReefPuzzle, 'w' | 'h' | 'rocks' | 'goal'>, pos: number, d: Dir): number {
  let r = Math.floor(pos / p.w)
  let c = pos % p.w
  for (;;) {
    const nr = r + DR[d]
    const nc = c + DC[d]
    if (nr < 0 || nr >= p.h || nc < 0 || nc >= p.w || p.rocks[nr * p.w + nc]) return r * p.w + c
    r = nr
    c = nc
    if (r * p.w + c === p.goal) return p.goal
  }
}

export function reefPar(p: Pick<ReefPuzzle, 'w' | 'h' | 'rocks' | 'goal' | 'start'>): number {
  const dist = new Map<number, number>([[p.start, 0]])
  const queue = [p.start]
  while (queue.length) {
    const pos = queue.shift()!
    if (pos === p.goal) return dist.get(pos)!
    for (const d of [0, 1, 2, 3] as Dir[]) {
      const next = slide(p, pos, d)
      if (!dist.has(next)) {
        dist.set(next, dist.get(pos)! + 1)
        queue.push(next)
      }
    }
  }
  return -1
}

/** Hint: the first move of a shortest way from `pos` to the goal. Null if there is none. */
export function reefHint(p: Pick<ReefPuzzle, 'w' | 'h' | 'rocks' | 'goal'>, pos: number): Dir | null {
  if (pos === p.goal) return null
  const first = new Map<number, Dir>()
  const seen = new Set([pos])
  const queue: number[] = []
  for (const d of [0, 1, 2, 3] as Dir[]) {
    const next = slide(p, pos, d)
    if (seen.has(next)) continue
    if (next === p.goal) return d
    seen.add(next)
    first.set(next, d)
    queue.push(next)
  }
  while (queue.length) {
    const at = queue.shift()!
    for (const d of [0, 1, 2, 3] as Dir[]) {
      const next = slide(p, at, d)
      if (seen.has(next)) continue
      if (next === p.goal) return first.get(at)!
      seen.add(next)
      first.set(next, first.get(at)!)
      queue.push(next)
    }
  }
  return null
}

export function makeReef(seed: number, difficulty: Difficulty): ReefPuzzle {
  const rng = createRng(seed)
  const { w, h, lo, hi, density } = REEF_SIZE[difficulty]
  for (let attempt = 0; attempt < 2000; attempt++) {
    const rocks = Array.from({ length: w * h }, () => rng.next() < density)
    const free = rocks.map((r, i) => (r ? -1 : i)).filter((i) => i >= 0)
    const start = free[ri(rng, free.length)]
    const goal = free[ri(rng, free.length)]
    if (start === goal) continue
    const par = reefPar({ w, h, rocks, start, goal })
    if (par >= lo && par <= hi) return { w, h, rocks, start, goal, par }
  }
  throw new Error('could not build reef puzzle')
}

// ─── Signal Flags: repeat the lookout's sequence ───────────────────────────────
export interface FlagsPuzzle {
  /** How many different flags are in play (indices into FLAG_DESIGNS). */
  flags: number[]
  sequence: number[]
}

const FLAGS_SIZE: Record<Difficulty, { flags: number; len: number }> = {
  1: { flags: 4, len: 4 },
  2: { flags: 6, len: 5 },
  3: { flags: 6, len: 7 },
}

export function makeFlags(seed: number, difficulty: Difficulty): FlagsPuzzle {
  const rng = createRng(seed)
  const { flags: n, len } = FLAGS_SIZE[difficulty]
  const pool = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => rng.next() - 0.5).slice(0, n)
  const sequence: number[] = []
  while (sequence.length < len) {
    const f = pool[ri(rng, n)]
    if (f !== sequence.at(-1)) sequence.push(f)
  }
  return { flags: pool.sort((a, b) => a - b), sequence }
}

/** 0 mistakes: crit. 1: ok. 2 or more (or out of time): miss. */
export const flagsQuality = (mistakes: number, finished: boolean): Quality =>
  !finished || mistakes >= 2 ? 'miss' : mistakes === 0 ? 'crit' : 'ok'

/** Grade a timed solve (fuse, reef). Reef also needs par moves for a crit. */
export function gradeSolve(kind: PuzzleKind, difficulty: Difficulty, seconds: number, solved: boolean, atPar = true): Quality {
  const t = PUZZLE_TIMES[kind][difficulty]
  if (!solved || seconds > t.limit) return 'miss'
  return seconds <= t.crit && atPar ? 'crit' : 'ok'
}

// ─── Gunner's Eye: fire as the swinging sight crosses the target ───────────────
export interface GunnerShot {
  /** Centre of the target band, 0..1 across the gauge. */
  target: number
  /** Milliseconds for the sight to cross the gauge once. */
  sweepMs: number
}
export interface GunnerPuzzle {
  shots: GunnerShot[]
  /** Half-width of the target band, 0..1. */
  zone: number
}

const GUNNER_SIZE: Record<Difficulty, { zone: number; sweepMs: [number, number] }> = {
  1: { zone: 0.09, sweepMs: [1300, 1500] },
  2: { zone: 0.07, sweepMs: [1000, 1200] },
  3: { zone: 0.055, sweepMs: [780, 920] },
}
export const GUNNER_SHOTS = 3

export function makeGunner(seed: number, difficulty: Difficulty): GunnerPuzzle {
  const rng = createRng(seed)
  const { zone, sweepMs } = GUNNER_SIZE[difficulty]
  const shots: GunnerShot[] = []
  for (let i = 0; i < GUNNER_SHOTS; i++) {
    const target = zone + 0.05 + rng.next() * (1 - 2 * (zone + 0.05))
    shots.push({ target, sweepMs: Math.round(sweepMs[0] + rng.next() * (sweepMs[1] - sweepMs[0])) })
  }
  return { shots, zone }
}

/** Where the sight is at time t (ms): it sweeps across and back, starting at the left. */
export function gunnerSight(shot: GunnerShot, t: number): number {
  const phase = (t / shot.sweepMs) % 2
  return phase <= 1 ? phase : 2 - phase
}

export const gunnerHit = (p: GunnerPuzzle, shot: number, pos: number) => Math.abs(pos - p.shots[shot].target) <= p.zone

/** All hits: crit. One miss: ok. More (or out of time): miss. */
export const gunnerQuality = (hits: number, finished: boolean): Quality =>
  !finished ? 'miss' : hits >= GUNNER_SHOTS ? 'crit' : hits >= GUNNER_SHOTS - 1 ? 'ok' : 'miss'

// ─── Spyglass Pairs: turn over cards two at a time to find matching pairs ─────
export interface PairsPuzzle {
  cols: number
  rows: number
  /** Symbol index per card, each appearing exactly twice. */
  cards: number[]
  /** Wrong guesses allowed for a critical. */
  critMisses: number
}

const PAIRS_SIZE: Record<Difficulty, { cols: number; rows: number; critMisses: number }> = {
  1: { cols: 4, rows: 3, critMisses: 4 },
  2: { cols: 4, rows: 4, critMisses: 6 },
  3: { cols: 4, rows: 5, critMisses: 8 },
}
export const PAIRS_SYMBOLS = 12

export function makePairs(seed: number, difficulty: Difficulty): PairsPuzzle {
  const rng = createRng(seed)
  const { cols, rows, critMisses } = PAIRS_SIZE[difficulty]
  const n = (cols * rows) / 2
  const pool = Array.from({ length: PAIRS_SYMBOLS }, (_, i) => i)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = ri(rng, i + 1)
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  const cards = [...pool.slice(0, n), ...pool.slice(0, n)]
  for (let i = cards.length - 1; i > 0; i--) {
    const j = ri(rng, i + 1)
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return { cols, rows, cards, critMisses }
}

export const pairsQuality = (p: PairsPuzzle, misses: number, finished: boolean): Quality =>
  !finished ? 'miss' : misses <= p.critMisses ? 'crit' : 'ok'

// ─── Spot it: find the one tile with this emoji on this colour ────────────────
export interface SpotTile {
  /** Index into the skin's symbols. */
  sym: number
  /** Index into the skin's background colours. */
  col: number
}
export interface SpotRound {
  tiles: SpotTile[]
  /** The one tile that matches both the symbol and the colour. */
  target: number
}
export interface SpotPuzzle {
  /** Hex board radius: 2 gives 19 tiles, 3 gives 37. */
  radius: number
  /** Axial (q, r) coordinates of each tile, row by row. */
  cells: { q: number; r: number }[]
  rounds: SpotRound[]
  /** Milliseconds to find each target. */
  roundMs: number
}

export const SPOT_ROUNDS = 3
export const SPOT_SYMBOLS = 12
export const SPOT_COLORS = 6

const SPOT_SIZE: Record<Difficulty, { radius: number; syms: number; cols: number; lookalikes: number; roundMs: number }> = {
  1: { radius: 2, syms: 6, cols: 4, lookalikes: 4, roundMs: 7000 },
  2: { radius: 3, syms: 8, cols: 5, lookalikes: 8, roundMs: 6000 },
  3: { radius: 3, syms: 10, cols: 6, lookalikes: 12, roundMs: 5000 },
}

/** Hex cells within `radius` of the centre, top row first. */
export function hexCells(radius: number) {
  const cells: { q: number; r: number }[] = []
  for (let r = -radius; r <= radius; r++)
    for (let q = Math.max(-radius, -r - radius); q <= Math.min(radius, -r + radius); q++) cells.push({ q, r })
  return cells
}

const shuffled = <T>(rng: Rng, items: T[]) => {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = ri(rng, i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function makeSpot(seed: number, difficulty: Difficulty): SpotPuzzle {
  const rng = createRng(seed)
  const { radius, syms, cols, lookalikes, roundMs } = SPOT_SIZE[difficulty]
  const cells = hexCells(radius)
  const n = cells.length
  const rounds: SpotRound[] = []
  for (let k = 0; k < SPOT_ROUNDS; k++) {
    // Each round picks its own symbols and colours from the full sets.
    const symPool = shuffled(rng, Array.from({ length: SPOT_SYMBOLS }, (_, i) => i)).slice(0, syms)
    const colPool = shuffled(rng, Array.from({ length: SPOT_COLORS }, (_, i) => i)).slice(0, cols)
    const want: SpotTile = { sym: symPool[0], col: colPool[0] }
    const tiles: SpotTile[] = []
    // Look-alikes: half share the symbol, half share the colour.
    for (let i = 0; i < lookalikes; i++)
      tiles.push(i % 2 === 0 ? { sym: want.sym, col: colPool[1 + ri(rng, cols - 1)] } : { sym: symPool[1 + ri(rng, syms - 1)], col: want.col })
    while (tiles.length < n - 1) {
      const t = { sym: symPool[ri(rng, syms)], col: colPool[ri(rng, cols)] }
      if (t.sym !== want.sym || t.col !== want.col) tiles.push(t)
    }
    const order = shuffled(rng, tiles)
    const target = ri(rng, n)
    order.splice(target, 0, want)
    rounds.push({ tiles: order, target })
  }
  return { radius, cells, rounds, roundMs }
}

/** All three found: crit. Two: ok. Fewer (or out of time): miss. */
export const spotQuality = (hits: number, finished: boolean): Quality =>
  !finished ? 'miss' : hits >= SPOT_ROUNDS ? 'crit' : hits >= SPOT_ROUNDS - 1 ? 'ok' : 'miss'

// ─── Count: how many of this emoji, or this colour, are on the board? ────────────
/** What a round asks about: an emoji, a colour, or (★★★ only) both together. */
export type CountAsk = { kind: 'sym'; sym: number } | { kind: 'col'; col: number } | { kind: 'both'; sym: number; col: number }
export interface CountRound {
  tiles: SpotTile[]
  ask: CountAsk
  answer: number
  /** Four choices in ascending order, one of them the answer. */
  options: number[]
}
export interface CountPuzzle {
  radius: number
  cells: { q: number; r: number }[]
  rounds: CountRound[]
  /** Milliseconds to answer each question. */
  roundMs: number
}

export const COUNT_ROUNDS = 3
export const COUNT_OPTIONS = 4

const COUNT_SIZE: Record<Difficulty, { radius: number; syms: number; cols: number; min: number; max: number; step: number; roundMs: number }> = {
  // ★ answers are spread two apart, so a rough count is enough.
  1: { radius: 2, syms: 4, cols: 4, min: 3, max: 7, step: 2, roundMs: 9000 },
  2: { radius: 3, syms: 5, cols: 5, min: 5, max: 10, step: 1, roundMs: 10000 },
  3: { radius: 3, syms: 6, cols: 6, min: 5, max: 11, step: 1, roundMs: 9000 },
}

export const countMatches = (ask: CountAsk, t: SpotTile) =>
  ask.kind === 'sym' ? t.sym === ask.sym : ask.kind === 'col' ? t.col === ask.col : t.sym === ask.sym && t.col === ask.col

export function makeCount(seed: number, difficulty: Difficulty): CountPuzzle {
  const rng = createRng(seed)
  const { radius, syms, cols, min, max, step, roundMs } = COUNT_SIZE[difficulty]
  const cells = hexCells(radius)
  const n = cells.length
  // One emoji question and one colour question; the third is either (or both together at ★★★).
  const kinds: CountAsk['kind'][] = shuffled(rng, ['sym', 'col', difficulty === 3 ? 'both' : rng.next() < 0.5 ? 'sym' : 'col'])
  const rounds: CountRound[] = kinds.map((kind) => {
    const symPool = shuffled(rng, Array.from({ length: SPOT_SYMBOLS }, (_, i) => i)).slice(0, syms)
    const colPool = shuffled(rng, Array.from({ length: SPOT_COLORS }, (_, i) => i)).slice(0, cols)
    const ask: CountAsk =
      kind === 'sym' ? { kind, sym: symPool[0] } : kind === 'col' ? { kind, col: colPool[0] } : { kind, sym: symPool[0], col: colPool[0] }
    // Both-at-once questions have fewer matches but plenty of half-matching decoys.
    const lo = kind === 'both' ? 3 : min
    const hi = kind === 'both' ? 7 : max
    const answer = lo + ri(rng, hi - lo + 1)
    const tiles: SpotTile[] = []
    for (let i = 0; i < answer; i++) tiles.push({ sym: symPool[0], col: colPool[0] })
    if (kind === 'both') for (let i = 0; i < 6; i++) tiles.push(i % 2 ? { sym: symPool[0], col: colPool[1 + ri(rng, cols - 1)] } : { sym: symPool[1 + ri(rng, syms - 1)], col: colPool[0] })
    while (tiles.length < n) {
      const t = { sym: symPool[ri(rng, syms)], col: colPool[ri(rng, cols)] }
      // Matching tiles of the asked emoji or colour come in any of the other colours or emoji.
      if (kind === 'sym' && t.sym === symPool[0] && tiles.length >= answer) t.sym = symPool[1 + ri(rng, syms - 1)]
      if (kind === 'col' && t.col === colPool[0]) t.col = colPool[1 + ri(rng, cols - 1)]
      if (kind === 'both' && t.sym === symPool[0] && t.col === colPool[0]) continue
      tiles.push(t)
    }
    // Spread the asked emoji's matches across colours (and the colour's across emoji), so they don't all look alike.
    if (kind === 'sym') for (let i = 0; i < answer; i++) tiles[i] = { sym: symPool[0], col: colPool[ri(rng, cols)] }
    if (kind === 'col') for (let i = 0; i < answer; i++) tiles[i] = { sym: symPool[ri(rng, syms)], col: colPool[0] }
    // Four choices around the answer, `step` apart, never below 1.
    const below = Math.min(ri(rng, COUNT_OPTIONS), Math.floor((answer - 1) / step))
    const options = Array.from({ length: COUNT_OPTIONS }, (_, k) => answer + (k - below) * step)
    return { tiles: shuffled(rng, tiles), ask, answer, options }
  })
  return { radius, cells, rounds, roundMs }
}

/** Which two wrong choices a hint rules out: the ones furthest from the answer. */
export const countHintOut = (r: CountRound) =>
  r.options
    .filter((o) => o !== r.answer)
    .sort((a, b) => Math.abs(b - r.answer) - Math.abs(a - r.answer))
    .slice(0, 2)

/** All three right: crit. Two: ok. Fewer (or out of time): miss. */
export const countQuality = (right: number, finished: boolean): Quality =>
  !finished ? 'miss' : right >= COUNT_ROUNDS ? 'crit' : right >= COUNT_ROUNDS - 1 ? 'ok' : 'miss'

// ─── Computer captains ─────────────────────────────────────────────────────────
/** Typical results by difficulty for an average player: [crit, ok] (the rest miss). */
const BOT_ODDS: Record<Difficulty, [number, number]> = { 1: [0.4, 0.5], 2: [0.28, 0.5], 3: [0.18, 0.47] }

/** How good a persona is at puzzles, 0..1: careful, crafty personas do better. */
export const puzzleSkill = (t: Traits) => Math.min(1, Math.max(0, 0.5 + 0.3 * (t.defensiveness - t.riskTolerance) + 0.3 * (t.guile - 0.5)))

/** A computer player's chances: { crit, ok, miss } at a difficulty for a skill 0..1. */
export function botOdds(difficulty: Difficulty, skill: number): Record<Quality, number> {
  const [crit, ok] = BOT_ODDS[difficulty]
  const shift = (skill - 0.5) * 0.3
  const pc = Math.max(0.05, crit + shift)
  const pm = Math.max(0.03, 1 - crit - ok - shift)
  return { crit: pc, ok: 1 - pc - pm, miss: pm }
}

/** A computer player's puzzle result. `skill` 0..1 shifts the odds. */
export function botQuality(rng: Rng, difficulty: Difficulty, skill: number): Quality {
  const o = botOdds(difficulty, skill)
  const r = rng.next()
  return r < o.crit ? 'crit' : r < o.crit + o.ok ? 'ok' : 'miss'
}
