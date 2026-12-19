// Hex board: axial coordinates, distances, and fair terrain. Terrain is generated with the same
// rotational symmetry as the capitals (120° for 3 players, 180° for 2 and 4), so every capital
// looks out on the same land.
import { createRng, pickWeighted, type Rng } from '../rng'
import { realmById, type RealmDef } from './config'
import type { Cell, PerilKind, Terrain } from './types'

export const HEX_DIRS: [number, number][] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
]

export const hexDistance = (a: { q: number; r: number }, b: { q: number; r: number }) =>
  (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2

/** 60° clockwise turn about the centre. */
const rotate = ([q, r]: [number, number]): [number, number] => [-r, q + r]

/** All cells of a radius-R hex board, in a fixed order. */
export function hexCoords(radius: number): [number, number][] {
  const out: [number, number][] = []
  for (let q = -radius; q <= radius; q++)
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) out.push([q, r])
  return out
}

/** The six corners, going round. */
export function corners(radius: number): [number, number][] {
  const out: [number, number][] = [[radius, -radius]]
  for (let i = 1; i < 6; i++) out.push(rotate(out[i - 1]))
  return out
}

/** Which corners hold capitals, by player count: spread as evenly as a hexagon allows. */
/** Four rulers: close neighbours (corners 0–1, 3–4) are seated two apart in turn order. */
export const KINGDOM_CORNERS: Record<number, number[]> = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 3, 1, 4] }

export function neighbours(cells: Pick<Cell, 'q' | 'r'>[], index: number): number[] {
  const c = cells[index]
  const out: number[] = []
  for (const [dq, dr] of HEX_DIRS) {
    const j = cells.findIndex((x) => x.q === c.q + dq && x.r === c.r + dr)
    if (j >= 0) out.push(j)
  }
  return out
}

const SMALL_PERILS: PerilKind[] = ['avalanche', 'bandits', 'haunted']

export function makeBoard(seed: number, radius: number, playerIds: string[], realm: RealmDef = realmById(undefined)): Cell[] {
  const rng: Rng = createRng(seed)
  const n = playerIds.length
  const coords = hexCoords(radius)
  const key = (q: number, r: number) => `${q},${r}`
  const at = new Map(coords.map(([q, r], i) => [key(q, r), i]))
  const cells: Cell[] = coords.map(([q, r]) => ({ q, r, terrain: 'plain', owner: null, garrison: null }))
  const done = new Set<number>()
  // Symmetries that carry each capital onto the others: 120° turns for three; a half turn for two;
  // a half turn plus a mirror (swapping neighbouring capitals) for four.
  const turn = (steps: number) => (p: [number, number]) => {
    for (let k = 0; k < steps; k++) p = rotate(p)
    return p
  }
  const mirror = ([q, r]: [number, number]): [number, number] => [q, -q - r]
  const moves = n === 3 ? [turn(2)] : n === 2 ? [turn(3)] : [turn(3), mirror]
  const orbit = (q: number, r: number) => {
    const out = [at.get(key(q, r))!]
    for (let k = 0; k < out.length; k++)
      for (const m of moves) {
        const c = cells[out[k]]
        const [q2, r2] = m([c.q, c.r])
        const i = at.get(key(q2, r2))!
        if (!out.includes(i)) out.push(i)
      }
    return out
  }
  const set = (idxs: number[], terrain: Terrain, peril?: PerilKind) => {
    for (const i of idxs) {
      cells[i].terrain = terrain
      if (peril) cells[i].peril = peril
      done.add(i)
    }
  }

  // The centre: the dragon.
  set([at.get(key(0, 0))!], 'peril', 'dragon')
  // Capitals in their corners; empty corners are rich mines.
  const cs = corners(radius)
  const used = KINGDOM_CORNERS[n]
  used.forEach((ci, pi) => {
    const i = at.get(key(...cs[ci]))!
    cells[i].terrain = 'kingdom'
    cells[i].kingdomOf = playerIds[pi]
    cells[i].owner = playerIds[pi]
    done.add(i)
  })
  for (let ci = 0; ci < 6; ci++) if (!used.includes(ci)) set([at.get(key(...cs[ci]))!], 'mine')

  const nearKingdom = (i: number) => cells.some((k) => k.terrain === 'kingdom' && hexDistance(k, cells[i]) === 1)
  for (let i = 0; i < cells.length; i++) {
    if (done.has(i)) continue
    const group = orbit(cells[i].q, cells[i].r)
    if (nearKingdom(i)) {
      set(group, pickWeighted<Terrain>(['plain', 'farm'], (t) => (t === 'plain' ? 2 : 1), rng))
      continue
    }
    const t = pickWeighted<Terrain>(['plain', 'farm', 'mine', 'peril'], (x) => ({ ...realm.weights, tower: 0, kingdom: 0 })[x], rng)
    set(group, t, t === 'peril' ? SMALL_PERILS[Math.floor(rng.next() * SMALL_PERILS.length)] : undefined)
  }
  // One set of watchtowers (one per capital, the same distance from each), out in the open.
  const centre = { q: 0, r: 0 }
  for (let sets = 0, tries = 0; sets < realm.towers && tries < 400; tries++) {
    const i = Math.floor(rng.next() * cells.length)
    const d = hexDistance(cells[i], centre)
    if (cells[i].terrain !== 'plain' || nearKingdom(i) || d < 2 || d >= radius) continue
    // Two sets of towers keep apart.
    if (cells.some((c) => c.terrain === 'tower' && hexDistance(c, cells[i]) < 2)) continue
    set(orbit(cells[i].q, cells[i].r), 'tower')
    sets++
  }
  // Always at least two sets of small perils to fight.
  const orbitSize = n === 3 ? 3 : n === 2 ? 2 : 4
  for (let tries = 0; tries < 200 && cells.filter((c) => c.terrain === 'peril').length < 1 + realm.perils * orbitSize; tries++) {
    const i = Math.floor(rng.next() * cells.length)
    if (cells[i].terrain !== 'plain' || nearKingdom(i)) continue
    set(orbit(cells[i].q, cells[i].r), 'peril', SMALL_PERILS[Math.floor(rng.next() * SMALL_PERILS.length)])
  }
  return cells
}
