// Rangoli puzzles: patterns in coloured powder, and kolam drawn around a grid of dots.
//   Mirror Rangoli (vision): finish a symmetric pattern by filling the blank cells.
//   Find the Flaw (vision): every sector of the pattern matches but one. Tap it.
//   One-Line Kolam (logic): trace every line of the drawing in one stroke, never going over a line twice.
//   Petal Colours (logic): colour the petals so no two touching petals share a colour.
// Each board is built from a known answer, so every puzzle can be solved.
import { createRng, pick, shuffle, type Rng } from '../rng'
import type { Difficulty } from '../puzzles'

const ri = (rng: Rng, n: number) => Math.floor(rng.next() * n)

// ── Mirror Rangoli ──────────────────────────────────────────────────────────────────────────

/** v: mirrored left to right. vh: also top to bottom. d8: also across both diagonals. */
export type Symmetry = 'v' | 'vh' | 'd8'

export interface MirrorPuzzle {
  n: number
  sym: Symmetry
  /** Colours in play (1..colors); 0 is bare floor. */
  colors: number
  /** The finished pattern, row by row. */
  cells: number[]
  /** Cells left blank for the player to fill. */
  blanks: number[]
}

/** Every cell the symmetry maps a cell to, itself included. */
export function mirrorOrbit(n: number, sym: Symmetry, i: number): number[] {
  const r = Math.floor(i / n)
  const c = i % n
  const pts: [number, number][] = [[r, c], [r, n - 1 - c]]
  if (sym !== 'v') pts.push([n - 1 - r, c], [n - 1 - r, n - 1 - c])
  if (sym === 'd8') for (const [a, b] of [...pts]) pts.push([b, a])
  return [...new Set(pts.map(([a, b]) => a * n + b))]
}

export function makeMirror(seed: number, d: Difficulty): MirrorPuzzle {
  const rng = createRng(seed)
  const [n, sym, colors, blanks] = d === 1 ? [6, 'v' as const, 3, 5] : d === 2 ? [8, 'vh' as const, 3, 7] : [9, 'd8' as const, 4, 9]
  for (;;) {
    const cells = Array(n * n).fill(-1)
    for (let i = 0; i < n * n; i++) {
      if (cells[i] >= 0) continue
      const col = rng.next() < 0.3 ? 0 : 1 + ri(rng, colors)
      for (const j of mirrorOrbit(n, sym, i)) cells[j] = col
    }
    // Blanks: coloured cells, each with at least one partner left showing so its colour can be worked out.
    const chosen: number[] = []
    for (const i of shuffle(
      Array.from({ length: n * n }, (_, k) => k),
      rng,
    )) {
      if (chosen.length >= blanks) break
      if (cells[i] === 0) continue
      const orbit = mirrorOrbit(n, sym, i)
      if (orbit.filter((j) => j !== i && !chosen.includes(j)).length === 0) continue
      chosen.push(i)
    }
    const used = new Set(cells.filter((c) => c > 0))
    if (chosen.length === blanks && used.size === colors) return { n, sym, colors, cells, blanks: chosen }
  }
}

// ── Find the Flaw ───────────────────────────────────────────────────────────────────────────

export type MotifShape = 'dot' | 'petal' | 'diamond'
export interface MotifItem {
  shape: MotifShape
  /** Distance from the centre (0..1 of the radius), and angle within the sector (0..1). */
  r: number
  t: number
  size: number
  color: number
}
export interface FlawRound {
  sectors: number
  motif: MotifItem[]
  /** The sector that differs, and how its motif reads instead. */
  odd: number
  oddMotif: MotifItem[]
  centre: number
}

export const RANGOLI_COLORS = ['#FF4D6D', '#FFB703', '#3DDC97', '#4CC9F0', '#9B5DE5', '#FFFFFF', '#FF8C42']

export function makeFlaw(seed: number, d: Difficulty): FlawRound[] {
  const rng = createRng(seed)
  return [0, 1, 2].map(() => {
    const sectors = d === 1 ? 6 : d === 2 ? 8 : 12
    const count = d === 1 ? 4 : d === 2 ? 5 : 6
    const shapes: MotifShape[] = ['dot', 'petal', 'diamond']
    const motif: MotifItem[] = []
    // Rings outwards; on each, items sit at the sector's middle or in mirrored pairs.
    for (let k = 0; k < count; k++) {
      const r = 0.3 + (0.62 * (k + 0.5)) / count
      const shape = pick(shapes, rng)
      const color = ri(rng, RANGOLI_COLORS.length)
      const size = shape === 'dot' ? 0.05 : 0.09
      if (k % 2 === 1 && d > 1) motif.push({ shape, r, t: 0.25, size, color }, { shape, r, t: 0.75, size, color })
      else motif.push({ shape, r, t: 0.5, size, color })
    }
    // The flaw: one item recoloured, reshaped or missing. Harder levels are subtler.
    const oddMotif = motif.map((m) => ({ ...m }))
    const i = ri(rng, oddMotif.length)
    const change = d === 1 ? pick(['missing', 'color'] as const, rng) : d === 2 ? pick(['color', 'shape'] as const, rng) : pick(['color', 'shape', 'missing'] as const, rng)
    if (change === 'missing') oddMotif.splice(i, 1)
    else if (change === 'shape') oddMotif[i].shape = pick(shapes.filter((s) => s !== oddMotif[i].shape), rng)
    else oddMotif[i].color = pick(
      RANGOLI_COLORS.map((_, c) => c).filter((c) => c !== oddMotif[i].color),
      rng,
    )
    return { sectors, motif, odd: ri(rng, sectors), oddMotif, centre: ri(rng, RANGOLI_COLORS.length) }
  })
}

// ── One-Line Kolam ──────────────────────────────────────────────────────────────────────────

export interface KolamPuzzle {
  cols: number
  rows: number
  /** Lines between dots (dot = row * cols + col), straight or diagonal. */
  edges: [number, number][]
  /** One way to draw it, as a list of dots. */
  trail: number[]
}

const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`)

export function makeKolam(seed: number, d: Difficulty): KolamPuzzle {
  const rng = createRng(seed)
  const [cols, rows, len, branchy] = d === 1 ? [3, 3, 9, 1] : d === 2 ? [4, 4, 14, 2] : [4, 5, 19, 3]
  for (;;) {
    let at = ri(rng, cols * rows)
    const trail = [at]
    const used = new Set<string>()
    const edges: [number, number][] = []
    while (edges.length < len) {
      const r = Math.floor(at / cols)
      const c = at % cols
      const options: number[] = []
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue
          const nr = r + dr
          const nc = c + dc
          if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue
          const to = nr * cols + nc
          if (used.has(edgeKey(at, to))) continue
          // Diagonals can't cross a diagonal already drawn in the same square (keeps it readable).
          if (dr && dc && used.has(edgeKey(r * cols + nc, nr * cols + c))) continue
          options.push(to)
        }
      if (!options.length) break
      const to = pick(options, rng)
      used.add(edgeKey(at, to))
      edges.push([at, to])
      trail.push(to)
      at = to
    }
    if (edges.length < len) continue
    const deg = new Map<number, number>()
    for (const [a, b] of edges) {
      deg.set(a, (deg.get(a) ?? 0) + 1)
      deg.set(b, (deg.get(b) ?? 0) + 1)
    }
    // Wanted: dots where lines cross or branch, so the order matters.
    if ([...deg.values()].filter((x) => x >= 3).length < branchy) continue
    return { cols, rows, edges, trail }
  }
}

/** Can the edges not yet drawn still be drawn in one stroke starting from `at`? */
export function kolamCanFinish(p: KolamPuzzle, drawn: ReadonlySet<string>, at: number | null): boolean {
  const left = p.edges.filter(([a, b]) => !drawn.has(edgeKey(a, b)))
  if (!left.length) return true
  const deg = new Map<number, number>()
  const adj = new Map<number, number[]>()
  for (const [a, b] of left) {
    deg.set(a, (deg.get(a) ?? 0) + 1)
    deg.set(b, (deg.get(b) ?? 0) + 1)
    adj.set(a, [...(adj.get(a) ?? []), b])
    adj.set(b, [...(adj.get(b) ?? []), a])
  }
  const odd = [...deg.entries()].filter(([, x]) => x % 2).map(([v]) => v)
  if (at !== null) {
    if (!deg.has(at)) return false
    if (odd.length !== 0 && !(odd.length === 2 && odd.includes(at))) return false
  } else if (odd.length !== 0 && odd.length !== 2) return false
  // All remaining lines must hang together.
  const startV = at ?? left[0][0]
  const seen = new Set([startV])
  const stack = [startV]
  while (stack.length) for (const w of adj.get(stack.pop()!) ?? []) if (!seen.has(w)) (seen.add(w), stack.push(w))
  return [...deg.keys()].every((v) => seen.has(v))
}

/** Dots joined to `at` by a line not yet drawn. */
export function kolamMoves(p: KolamPuzzle, drawn: ReadonlySet<string>, at: number): number[] {
  return p.edges.filter(([a, b]) => (a === at || b === at) && !drawn.has(edgeKey(a, b))).map(([a, b]) => (a === at ? b : a))
}

/** A safe next dot (or starting dot): one that still leaves a way to finish. null if stuck. */
export function kolamHint(p: KolamPuzzle, drawn: ReadonlySet<string>, at: number | null): number | null {
  if (at === null) {
    const dots = [...new Set(p.edges.flat())]
    return dots.find((v) => kolamCanFinish(p, drawn, v)) ?? null
  }
  for (const to of kolamMoves(p, drawn, at)) {
    const next = new Set(drawn)
    next.add(edgeKey(at, to))
    if (kolamCanFinish(p, next, to)) return to
  }
  return null
}

export const kolamEdgeKey = edgeKey

// ── Petal Colours ───────────────────────────────────────────────────────────────────────────

export interface Petal {
  ring: number
  /** Angles in radians (a0 < a1, may run past 2π) and radii (0..1). */
  a0: number
  a1: number
  r0: number
  r1: number
}
export interface PetalPuzzle {
  petals: Petal[]
  /** Which petals touch. */
  touches: [number, number][]
  colors: number
  /** The one colouring that fits (0-based colour per petal). */
  answer: number[]
  /** Petals already coloured at the start. */
  given: number[]
}

function buildPetals(rings: { k: number; offset: number }[]): { petals: Petal[]; touches: [number, number][] } {
  const petals: Petal[] = [{ ring: 0, a0: 0, a1: Math.PI * 2, r0: 0, r1: 1 / (rings.length + 1) }]
  rings.forEach((ring, ri0) => {
    const r0 = (ri0 + 1) / (rings.length + 1)
    const r1 = (ri0 + 2) / (rings.length + 1)
    const span = (Math.PI * 2) / ring.k
    for (let i = 0; i < ring.k; i++) petals.push({ ring: ri0 + 1, a0: span * (i + ring.offset), a1: span * (i + 1 + ring.offset), r0, r1 })
  })
  const touches: [number, number][] = []
  const overlap = (p: Petal, q: Petal) => {
    // Arcs overlap by more than a sliver (any turn of the circle).
    for (const shift of [-Math.PI * 2, 0, Math.PI * 2]) if (Math.min(p.a1, q.a1 + shift) - Math.max(p.a0, q.a0 + shift) > 1e-6) return true
    return false
  }
  for (let i = 0; i < petals.length; i++)
    for (let j = i + 1; j < petals.length; j++) {
      const p = petals[i]
      const q = petals[j]
      if (p.ring === 0 || q.ring === 0) {
        if (Math.abs(p.ring - q.ring) === 1) touches.push([i, j])
      } else if (p.ring === q.ring) {
        const k = rings[p.ring - 1].k
        const ii = Math.round(p.a0 / ((Math.PI * 2) / k) - rings[p.ring - 1].offset)
        const jj = Math.round(q.a0 / ((Math.PI * 2) / k) - rings[p.ring - 1].offset)
        if ((ii + 1) % k === jj || (jj + 1) % k === ii) touches.push([i, j])
      } else if (Math.abs(p.ring - q.ring) === 1 && overlap(p, q)) touches.push([i, j])
    }
  return { petals, touches }
}

/** Count colourings (up to `limit`) that fit the given colours. */
export function countColourings(n: number, touches: [number, number][], colors: number, fixed: (number | null)[], limit = 2): number {
  const nb: number[][] = Array.from({ length: n }, () => [])
  for (const [a, b] of touches) (nb[a].push(b), nb[b].push(a))
  const col = fixed.slice()
  // Most-connected first, so dead ends show up early.
  const order = Array.from({ length: n }, (_, i) => i)
    .filter((i) => col[i] === null)
    .sort((a, b) => nb[b].length - nb[a].length)
  let found = 0
  const go = (k: number) => {
    if (found >= limit) return
    if (k === order.length) return void found++
    const v = order[k]
    for (let c = 0; c < colors; c++) {
      if (nb[v].some((w) => col[w] === c)) continue
      col[v] = c
      go(k + 1)
      col[v] = null
    }
  }
  if (fixed.every((c, i) => c === null || nb[i].every((w) => fixed[w] !== c))) go(0)
  return found
}

export function makePetals(seed: number, d: Difficulty): PetalPuzzle {
  const rng = createRng(seed)
  const rings = d === 1 ? [{ k: 6, offset: 0 }, { k: 6, offset: 0.5 }] : d === 2 ? [{ k: 6, offset: 0 }, { k: 12, offset: 0.25 }] : [{ k: 8, offset: 0 }, { k: 8, offset: 0.5 }, { k: 16, offset: 0.25 }]
  const colors = 4
  const { petals, touches } = buildPetals(rings)
  const n = petals.length
  const nb: number[][] = Array.from({ length: n }, () => [])
  for (const [a, b] of touches) (nb[a].push(b), nb[b].push(a))
  for (;;) {
    // A random colouring that fits.
    const answer: (number | null)[] = Array(n).fill(null)
    const order = Array.from({ length: n }, (_, i) => i)
    const fill = (k: number): boolean => {
      if (k === n) return true
      const v = order[k]
      for (const c of shuffle([0, 1, 2, 3].slice(0, colors), rng)) {
        if (nb[v].some((w) => answer[w] === c)) continue
        answer[v] = c
        if (fill(k + 1)) return true
        answer[v] = null
      }
      return false
    }
    if (!fill(0)) continue
    // Take colours away while the answer stays the only one.
    const shown: (number | null)[] = answer.slice()
    for (const i of shuffle(order, rng)) {
      const keep = shown[i]
      shown[i] = null
      if (countColourings(n, touches, colors, shown) !== 1) shown[i] = keep
    }
    // Leave enough to do, but not a wall of blanks: put a few colours back if too many were taken.
    const most = d === 1 ? 8 : d === 2 ? 12 : 20
    for (const i of shuffle(order, rng)) if (shown.filter((c) => c === null).length > most && shown[i] === null) shown[i] = answer[i]
    const given = shown.map((c, i) => (c === null ? -1 : i)).filter((i) => i >= 0)
    if (n - given.length < (d === 1 ? 5 : 8)) continue
    return { petals, touches, colors, answer: answer as number[], given }
  }
}
