// Chart geometry: where ports, route cells and ships sit on screen.
import { otherEnd, routeBetween, routeById, type GameState, type Player, type Port, type Route } from 'src/common/core/captain'

export interface Pt {
  x: number
  y: number
}

const PAD = 30
export const chartHeight = (w: number) => Math.round(w * 1.04)

/** Port names sit under the island, except along the bottom edge where they go above. */
export const labelAbove = (pt: Pt, h: number) => pt.y > h * 0.85

export const portPoint = (port: Port, w: number, h: number): Pt => ({
  x: PAD + port.x * (w - 2 * PAD),
  y: PAD + port.y * (h - 2 * PAD),
})

function ends(s: GameState, r: Route, w: number, h: number) {
  const a = portPoint(s.ports.find((p) => p.id === r.a)!, w, h)
  const b = portPoint(s.ports.find((p) => p.id === r.b)!, w, h)
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const dx = b.x - a.x
  const dy = b.y - a.y
  // Control point pushed sideways by `bend` × length.
  const c = { x: mx - dy * r.bend * 2, y: my + dx * r.bend * 2 }
  return { a, b, c }
}

/** Point on a route `step` steps from its `a` end. */
export function routePoint(s: GameState, r: Route, step: number, w: number, h: number): Pt {
  const { a, b, c } = ends(s, r, w, h)
  const t = step / r.length
  const u = 1 - t
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }
}

export function routeSvg(s: GameState, r: Route, w: number, h: number) {
  const { a, b, c } = ends(s, r, w, h)
  return `M ${a.x} ${a.y} Q ${c.x} ${c.y} ${b.x} ${b.y}`
}

/** Small offsets so ships sharing a port or cell don't sit exactly on top of each other. */
const SPREAD: Pt[] = [
  { x: -12, y: -10 },
  { x: 12, y: -10 },
  { x: -12, y: 10 },
  { x: 12, y: 10 },
]

export function shipPoint(s: GameState, p: Player, index: number, w: number, h: number): Pt {
  const o = SPREAD[index % SPREAD.length]
  if (p.at.kind === 'port') {
    const pt = portPoint(s.ports.find((x) => x.id === (p.at.kind === 'port' ? p.at.port : ''))!, w, h)
    // Docked ships sit either side of the island; the 3rd and 4th go on the side away from its name.
    const away = labelAbove(pt, h) ? 34 : -34
    const dock = [
      { x: -31, y: -8 },
      { x: 31, y: -8 },
      { x: -16, y: away },
      { x: 16, y: away },
    ][index % 4]
    return { x: pt.x + dock.x, y: pt.y + dock.y }
  }
  const r = routeById(s, p.at.route)
  const step = p.at.from === r.a ? p.at.step : r.length - p.at.step
  const pt = routePoint(s, r, step, w, h)
  return { x: pt.x + o.x * 0.5, y: pt.y + o.y * 0.5 }
}

/** The cells a ship passes through between two states, for the sailing animation. Empty: just snap. */
export function moveTrack(prev: GameState, next: GameState, index: number, w: number, h: number): Pt[] {
  const before = prev.players[index]
  const after = next.players[index]
  let route: Route | undefined
  let from: string
  let start: number
  if (before.at.kind === 'port') {
    if (!before.heading) return []
    route = routeBetween(prev, before.at.port, before.heading)
    from = before.at.port
    start = 0
  } else {
    route = routeById(prev, before.at.route)
    from = before.at.from
    start = before.at.step
  }
  if (!route) return []
  let end: number
  if (after.at.kind === 'sea' && after.at.route === route.id) end = after.at.step
  else if (after.at.kind === 'port' && after.at.port === otherEnd(route, from)) end = route.length
  else return []
  const o = SPREAD[index % SPREAD.length]
  const pts: Pt[] = []
  for (let k = start + 1; k <= end; k++) {
    const pt = routePoint(prev, route, from === route.a ? k : route.length - k, w, h)
    pts.push({ x: pt.x + o.x * 0.5, y: pt.y + o.y * 0.5 })
  }
  // Settle onto the docking spot.
  if (after.at.kind === 'port') pts.push(shipPoint(next, after, index, w, h))
  return pts
}
