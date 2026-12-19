// Screen layout for the hex board: pointy-top hexes, centred.
import type { GameState } from 'src/common/core/capture'

const SQRT3 = Math.sqrt(3)

/** Hex size (centre to corner) that fits a board of this radius in `width`. */
export const hexSize = (radius: number, width: number) => width / (SQRT3 * (2 * radius + 1)) - 0.3

export const boardHeight = (radius: number, width: number) => hexSize(radius, width) * (3 * radius + 2) + 4

export function hexCenter(q: number, r: number, size: number, width: number, height: number) {
  return { x: width / 2 + size * SQRT3 * (q + r / 2), y: height / 2 + size * 1.5 * r }
}

/** SVG path for one hex (slightly inset so edges show). */
export function hexPath(cx: number, cy: number, size: number) {
  let d = ''
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30)
    d += `${i ? 'L' : 'M'}${(cx + size * Math.cos(a)).toFixed(1)} ${(cy + size * Math.sin(a)).toFixed(1)} `
  }
  return d + 'Z'
}

/** Where an army stands: its square's centre, nudged so armies sharing a square don't overlap. */
export function armyPoint(game: GameState, index: number, size: number, width: number, height: number) {
  const p = game.players[index]
  const c = game.cells[p.at]
  const base = hexCenter(c.q, c.r, size, width, height)
  const together = game.players.filter((x) => x.at === p.at)
  if (together.length < 2) return { x: base.x + size * 0.45, y: base.y + size * 0.4 }
  const k = together.indexOf(p)
  const a = (Math.PI * 2 * k) / together.length
  return { x: base.x + Math.cos(a) * size * 0.5, y: base.y + Math.sin(a) * size * 0.5 }
}
