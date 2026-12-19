import { createRng, deriveSeed, shuffle } from '../rng'
import { districtById, type DistrictDef } from './config'
import type { Tile } from './types'

/** Grid cells [col,row] of a square spiral, from the top-left corner clockwise inward. The last cell is the middle. */
export function spiral(size: number): [number, number][] {
  const out: [number, number][] = []
  let top = 0
  let left = 0
  let bottom = size - 1
  let right = size - 1
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) out.push([c, top])
    for (let r = top + 1; r <= bottom; r++) out.push([right, r])
    if (top < bottom) for (let c = right - 1; c >= left; c--) out.push([c, bottom])
    if (left < right) for (let r = bottom - 1; r > top; r--) out.push([left, r])
    top++
    left++
    bottom--
    right--
  }
  return out
}

/** The path's special squares, spread out: never on a start, never next to another special. */
export function makeTiles(seed: number, district: DistrictDef = districtById(undefined)): Tile[] {
  const length = district.size * district.size - 1
  const rng = createRng(deriveSeed(seed, 'board'))
  const tiles: Tile[] = Array.from({ length }, () => ({ kind: 'street', jump: 0 }))
  const kinds = shuffle(
    Object.entries(district.tiles).flatMap(([k, n]) => Array<Tile['kind']>(n).fill(k as Tile['kind'])),
    rng,
  )
  const starts = new Set(district.starts)
  const [lo, hi] = district.jump
  const free = (i: number) => !starts.has(i) && [i - 1, i, i + 1].every((j) => j < 0 || j >= length || tiles[j].kind === 'street')
  for (const kind of kinds) {
    // Hideouts and trams mostly in the middle stretch; fog anywhere.
    const spots = shuffle(
      Array.from({ length }, (_, i) => i).filter((i) => i >= 2 && i <= length - 2 && free(i)),
      rng,
    )
    const i = spots[0]
    if (i === undefined) break
    const jump = kind === 'fog' ? district.fogDrift : lo + Math.floor(rng.next() * (hi - lo + 1))
    tiles[i] = { kind, jump: kind === 'hideout' ? Math.min(jump, i) : jump }
  }
  return tiles
}
