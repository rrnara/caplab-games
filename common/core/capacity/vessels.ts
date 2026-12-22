// Turn-based water puzzles: measuring with jugs, and raising a boat through canal locks.
// Water comes in whole units. A solver (breadth-first search) finds the fewest moves for par,
// proves each level can be solved, and gives the next move for a hint.
//
// Measuring: pour one tank into another (until the first is empty or the second full), fill a
// tank from the tap, or empty it down the drain.
// Locks: tanks stand at different heights. Opening a valve between two lets water run from the
// higher surface to the lower until they're level (an odd unit stays on the higher side), but
// never below the valve and never past a tank's top. A pump lifts one unit uphill. The boat needs
// a unit of water under it, and can only move to the next chamber when both surfaces are level.

export type VesselKind = 'jug' | 'chamber' | 'basin'

export interface Vessel {
  id: string
  kind: VesselKind
  name: string
  /** Most it holds. */
  cap: number
  start: number
  /** Column on the board (0..6), and the height of its floor in units (locks; jugs stand at 0). */
  x: number
  floor: number
}

export interface Valve {
  id: string
  a: string
  b: string
}

export interface Pump {
  id: string
  /** Lifts one unit from `from` up into `to`. */
  from: string
  to: string
}

export type VesselGoal = { kind: 'amounts'; amounts: Record<string, number> } | { kind: 'boat'; to: string }

export interface VesselLevel {
  id: string
  chapter: 4 | 5
  name: string
  tip: string
  vessels: Vessel[]
  /** Measuring: a tap that fills any jug, and a drain that empties any. */
  tap?: boolean
  drain?: boolean
  valves: Valve[]
  pumps: Pump[]
  /** Locks: where the boat starts (a chamber id). */
  boat?: string
  goal: VesselGoal
}

export type VesselMove =
  | { kind: 'pour'; from: string; to: string }
  | { kind: 'fill'; to: string }
  | { kind: 'empty'; from: string }
  | { kind: 'valve'; id: string }
  | { kind: 'pump'; id: string }
  | { kind: 'boat'; to: string }

export interface VesselState {
  amounts: Record<string, number>
  boat?: string
}

export const vesselById = (lv: VesselLevel, id: string) => lv.vessels.find((v) => v.id === id)!
export const startVessels = (lv: VesselLevel): VesselState => ({ amounts: Object.fromEntries(lv.vessels.map((v) => [v.id, v.start])), boat: lv.boat })
/** Height of a tank's water surface (its floor plus what's in it). */
export const surface = (lv: VesselLevel, s: VesselState, id: string) => vesselById(lv, id).floor + s.amounts[id]

/** Chambers the boat can pass between are next to each other in the list, joined by a valve. */
const neighbours = (lv: VesselLevel, id: string) =>
  lv.valves.filter((v) => (v.a === id || v.b === id) && [v.a, v.b].every((x) => vesselById(lv, x).kind === 'chamber')).map((v) => (v.a === id ? v.b : v.a))

/** Apply a move; null if it isn't allowed or changes nothing. */
export function applyMove(lv: VesselLevel, s: VesselState, m: VesselMove): VesselState | null {
  const a = { ...s.amounts }
  switch (m.kind) {
    case 'pour': {
      if (m.from === m.to) return null
      const room = vesselById(lv, m.to).cap - a[m.to]
      const v = Math.min(a[m.from], room)
      if (v <= 0) return null
      a[m.from] -= v
      a[m.to] += v
      return { ...s, amounts: a }
    }
    case 'fill': {
      if (!lv.tap || a[m.to] >= vesselById(lv, m.to).cap) return null
      a[m.to] = vesselById(lv, m.to).cap
      return { ...s, amounts: a }
    }
    case 'empty': {
      if (!lv.drain || a[m.from] <= 0) return null
      // Locks: the boat's chamber can't be drained from under it.
      if (s.boat === m.from) return null
      a[m.from] = 0
      return { ...s, amounts: a }
    }
    case 'valve': {
      const vl = lv.valves.find((v) => v.id === m.id)
      if (!vl) return null
      const A = vesselById(lv, vl.a)
      const B = vesselById(lv, vl.b)
      const sa = A.floor + a[A.id]
      const sb = B.floor + a[B.id]
      if (sa === sb) return null
      const [hi, lo] = sa > sb ? [A, B] : [B, A]
      const sill = Math.max(A.floor, B.floor)
      const sHi = hi.floor + a[hi.id]
      const sLo = lo.floor + a[lo.id]
      if (sHi <= sill) return null
      let move: number
      if (sLo >= sill) move = Math.floor((sHi - sLo) / 2)
      else {
        // Pours over the sill until the low tank comes up to it, then the two level out.
        const toSill = sill - sLo
        const spare = sHi - sill
        move = spare <= toSill ? spare : toSill + Math.floor((spare - toSill) / 2)
      }
      move = Math.min(move, lo.cap - a[lo.id])
      if (move <= 0) return null
      // The boat's chamber can't be left dry.
      if (s.boat === hi.id && a[hi.id] - move < 1) move = a[hi.id] - 1
      if (move <= 0) return null
      a[hi.id] -= move
      a[lo.id] += move
      return { ...s, amounts: a }
    }
    case 'pump': {
      const p = lv.pumps.find((x) => x.id === m.id)
      if (!p || a[p.from] <= 0 || a[p.to] >= vesselById(lv, p.to).cap) return null
      if (s.boat === p.from && a[p.from] <= 1) return null
      a[p.from] -= 1
      a[p.to] += 1
      return { ...s, amounts: a }
    }
    case 'boat': {
      if (!s.boat || !neighbours(lv, s.boat).includes(m.to)) return null
      if (surface(lv, s, s.boat) !== surface(lv, s, m.to)) return null
      if (a[m.to] < 1) return null
      return { ...s, boat: m.to }
    }
  }
}

export function goalMet(lv: VesselLevel, s: VesselState) {
  const g = lv.goal
  return g.kind === 'boat' ? s.boat === g.to : Object.entries(g.amounts).every(([id, n]) => s.amounts[id] === n)
}

/** Every move worth trying in a level. */
export function allMoves(lv: VesselLevel): VesselMove[] {
  const ms: VesselMove[] = []
  const jugs = lv.vessels.filter((v) => v.kind === 'jug')
  for (const a of jugs) for (const b of jugs) if (a !== b) ms.push({ kind: 'pour', from: a.id, to: b.id })
  if (lv.tap) for (const v of jugs) ms.push({ kind: 'fill', to: v.id })
  if (lv.drain) for (const v of jugs) ms.push({ kind: 'empty', from: v.id })
  for (const v of lv.valves) ms.push({ kind: 'valve', id: v.id })
  for (const p of lv.pumps) ms.push({ kind: 'pump', id: p.id })
  if (lv.boat) for (const v of lv.vessels) if (v.kind === 'chamber') ms.push({ kind: 'boat', to: v.id })
  return ms
}

const keyOf = (lv: VesselLevel, s: VesselState) => lv.vessels.map((v) => s.amounts[v.id]).join(',') + (s.boat ? `|${s.boat}` : '')

/** Fewest moves from a state to the goal, and the path. null if it can't be done. */
export function solveVessels(lv: VesselLevel, from: VesselState = startVessels(lv), limit = 400000): VesselMove[] | null {
  if (goalMet(lv, from)) return []
  const moves = allMoves(lv)
  const seen = new Map<string, { prev: string | null; move: VesselMove | null }>()
  const startKey = keyOf(lv, from)
  seen.set(startKey, { prev: null, move: null })
  let frontier: { key: string; s: VesselState }[] = [{ key: startKey, s: from }]
  while (frontier.length && seen.size < limit) {
    const next: typeof frontier = []
    for (const { key, s } of frontier) {
      for (const m of moves) {
        const t = applyMove(lv, s, m)
        if (!t) continue
        const k = keyOf(lv, t)
        if (seen.has(k)) continue
        seen.set(k, { prev: key, move: m })
        if (goalMet(lv, t)) {
          const path: VesselMove[] = []
          let cur: string | null = k
          while (cur && seen.get(cur)!.move) {
            path.unshift(seen.get(cur)!.move!)
            cur = seen.get(cur)!.prev
          }
          return path
        }
        next.push({ key: k, s: t })
      }
    }
    frontier = next
  }
  return null
}

const parCache = new WeakMap<VesselLevel, number>()
export function vesselPar(lv: VesselLevel) {
  if (!parCache.has(lv)) parCache.set(lv, solveVessels(lv)?.length ?? Infinity)
  return parCache.get(lv)!
}

/** Stars for a solve: par for three, a little over for two. Each hint costs one. */
export function vesselStars(lv: VesselLevel, moves: number, hints = 0): 0 | 1 | 2 | 3 {
  const par = vesselPar(lv)
  const raw = moves <= par ? 3 : moves <= par + Math.max(2, Math.ceil(par / 4)) ? 2 : 1
  return Math.max(1, raw - hints) as 1 | 2 | 3
}

/** How a move reads, for hints. */
export function describeMove(lv: VesselLevel, m: VesselMove) {
  const n = (id: string) => vesselById(lv, id).name
  switch (m.kind) {
    case 'pour':
      return `Pour ${n(m.from)} into ${n(m.to)}.`
    case 'fill':
      return `Fill ${n(m.to)} from the tap.`
    case 'empty':
      return `Empty ${n(m.from)} down the drain.`
    case 'valve': {
      const v = lv.valves.find((x) => x.id === m.id)!
      return `Open the valve between ${n(v.a)} and ${n(v.b)}.`
    }
    case 'pump': {
      const p = lv.pumps.find((x) => x.id === m.id)!
      return `Pump a unit from ${n(p.from)} up to ${n(p.to)}.`
    }
    case 'boat':
      return `Move the boat into ${n(m.to)}.`
  }
}
