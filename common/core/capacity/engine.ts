// Capacity's water simulation, grading, hints and solver. Pure functions over level data.
//
// Flow is worked out fresh every tick: water moves instantly along open pipes from sources and
// open tanks to buckets, tanks and drains. A route that ends at a closed valve holds its water back
// (nothing is lost); a pipe pushed past its capacity bursts and sprays everything it gets from
// then on; leaks lose their share as they pass.
import type { Action, BucketNode, ControlNode, Grade, Level, Node, Pipe, SimState, Solution, TankNode, When } from './types'

/** Seconds per tick. */
export const DT = 0.05
export const TICKS_PER_SECOND = 1 / DT
/** A run never goes past this (a safety stop for levels where everything is shut). */
export const MAX_TICKS = 20 * 180
const EPS = 1e-6

export const isControl = (n: Node): n is ControlNode => n.kind === 'gate' || n.kind === 'split' || n.kind === 'tank'
export const controls = (lv: Level) => lv.nodes.filter(isControl)
export const buckets = (lv: Level) => lv.nodes.filter((n): n is BucketNode => n.kind === 'bucket')
export const nodeById = (lv: Level, id: string) => lv.nodes.find((n) => n.id === id)!
export const outPipes = (lv: Level, id: string) => lv.pipes.filter((p) => p.from === id)
export const inPipes = (lv: Level, id: string) => lv.pipes.filter((p) => p.to === id)
/** Any control that can be changed while water runs? */
export const hasLive = (lv: Level) => controls(lv).some((c) => c.live)
/** Is there anything to do once water runs (live controls or clogs to clear)? Those runs end on Done. */
export const interactive = (lv: Level) => hasLive(lv) || lv.pipes.some((p) => p.clogAt !== undefined)
export const totalSupply = (lv: Level) => lv.nodes.reduce((s, n) => s + (n.kind === 'source' ? n.supply : 0), 0)

/** Settings a control can take: gates and tanks 2 (shut, open), splits one per share. */
export const settingCount = (c: ControlNode) => (c.kind === 'split' ? c.shares.length : 2)
export const startSetting = (c: ControlNode) => (c.kind === 'split' ? c.start : c.open ? 1 : 0)
export const startSettings = (lv: Level): Record<string, number> => Object.fromEntries(controls(lv).map((c) => [c.id, startSetting(c)]))

/** Nodes upstream first. Levels are drawn so water only ever runs one way. */
export function topoOrder(lv: Level): string[] {
  const indeg = new Map(lv.nodes.map((n) => [n.id, 0]))
  for (const p of lv.pipes) indeg.set(p.to, (indeg.get(p.to) ?? 0) + 1)
  const queue = lv.nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id)
  const order: string[] = []
  while (queue.length) {
    const id = queue.shift()!
    order.push(id)
    for (const p of outPipes(lv, id)) {
      indeg.set(p.to, indeg.get(p.to)! - 1)
      if (indeg.get(p.to) === 0) queue.push(p.to)
    }
  }
  if (order.length !== lv.nodes.length) throw new Error(`level ${lv.id}: pipes loop back`)
  return order
}

const orderCache = new WeakMap<Level, string[]>()
const orderOf = (lv: Level) => {
  let o = orderCache.get(lv)
  if (!o) orderCache.set(lv, (o = topoOrder(lv)))
  return o
}

export function startSim(lv: Level, setting: Record<string, number> = startSettings(lv)): SimState {
  const fill: Record<string, number> = {}
  const supply: Record<string, number> = {}
  for (const n of lv.nodes) {
    if (n.kind === 'bucket' || n.kind === 'tank') fill[n.id] = 0
    if (n.kind === 'source') supply[n.id] = n.supply
  }
  return { tick: 0, setting: { ...setting }, supply, fill, waste: 0, burst: [], clogged: [], cleared: [], flow: {}, moving: false, done: false }
}

const share = (lv: Level, s: SimState, id: string) => {
  const n = nodeById(lv, id)
  return n.kind === 'split' ? n.shares[s.setting[id]] : 1
}

/** Can water entering this node go anywhere right now? */
function accepting(lv: Level, s: SimState): { node: Map<string, boolean>; pipe: Map<string, boolean> } {
  const node = new Map<string, boolean>()
  const pipe = new Map<string, boolean>()
  const order = orderOf(lv)
  for (let i = order.length - 1; i >= 0; i--) {
    const n = nodeById(lv, order[i])
    const outs = outPipes(lv, n.id)
    for (const p of outs) pipe.set(p.id, s.burst.includes(p.id) ? true : s.clogged.includes(p.id) ? false : node.get(p.to)!)
    let ok: boolean
    switch (n.kind) {
      case 'bucket':
      case 'drain':
      case 'tank':
      case 'source':
        ok = true
        break
      case 'gate':
        ok = s.setting[n.id] === 1 && outs.some((p) => pipe.get(p.id))
        break
      case 'split': {
        const f = share(lv, s, n.id)
        ok = (f > EPS && !!pipe.get(outs[0]?.id)) || (f < 1 - EPS && !!pipe.get(outs[1]?.id))
        break
      }
      default:
        ok = outs.some((p) => pipe.get(p.id))
    }
    node.set(n.id, ok)
  }
  return { node, pipe }
}

/** One tick of water. Returns a new state. */
export function step(lv: Level, prev: SimState): SimState {
  if (prev.done) return prev
  const s: SimState = {
    ...prev,
    tick: prev.tick + 1,
    supply: { ...prev.supply },
    fill: { ...prev.fill },
    burst: prev.burst.slice(),
    clogged: prev.clogged.slice(),
    cleared: prev.cleared,
    flow: {},
    moving: false,
  }
  const secs = prev.tick * DT
  for (const p of lv.pipes)
    if (p.clogAt !== undefined && secs >= p.clogAt && !s.clogged.includes(p.id) && !s.cleared.includes(p.id)) s.clogged.push(p.id)

  const acc = accepting(lv, s)
  const inflow = new Map<string, number>()
  const add = (id: string, v: number) => inflow.set(id, (inflow.get(id) ?? 0) + v)
  // What each source and open tank lets out this tick (tanks from what they held before it).
  const emitted = new Map<string, number>()
  for (const n of lv.nodes) {
    const out = outPipes(lv, n.id)[0]
    if (!out || !acc.pipe.get(out.id)) continue
    if (n.kind === 'source' && s.supply[n.id] > EPS) {
      const v = Math.min(n.rate * DT, s.supply[n.id])
      s.supply[n.id] -= v
      emitted.set(n.id, v)
    }
    if (n.kind === 'tank' && s.setting[n.id] === 1 && s.fill[n.id] > EPS) {
      const v = Math.min(n.rate * DT, s.fill[n.id])
      s.fill[n.id] -= v
      emitted.set(n.id, v)
    }
  }

  const send = (p: Pipe, v: number) => {
    if (v <= EPS) return
    s.moving = true
    s.flow[p.id] = (s.flow[p.id] ?? 0) + v / DT
    if (!s.burst.includes(p.id) && v / DT > p.cap + EPS) s.burst.push(p.id)
    if (s.burst.includes(p.id)) {
      s.waste += v
      return
    }
    const lost = v * (p.leak ?? 0)
    s.waste += lost
    add(p.to, v - lost)
  }

  for (const id of orderOf(lv)) {
    const n = nodeById(lv, id)
    const outs = outPipes(lv, id)
    const v = (inflow.get(id) ?? 0) + (emitted.get(id) ?? 0)
    switch (n.kind) {
      case 'source':
      case 'join':
      case 'gate':
        if (n.kind === 'gate' && s.setting[id] !== 1) break
        if (outs[0]) send(outs[0], emitted.get(id) ?? v)
        break
      case 'tank': {
        const got = inflow.get(id) ?? 0
        s.fill[id] += got
        if (s.fill[id] > n.cap) {
          s.waste += s.fill[id] - n.cap
          s.fill[id] = n.cap
        }
        if (outs[0] && emitted.get(id)) send(outs[0], emitted.get(id)!)
        break
      }
      case 'split': {
        const f = share(lv, s, id)
        const a = !!acc.pipe.get(outs[0]?.id)
        const b = !!acc.pipe.get(outs[1]?.id)
        let first = v * f
        let second = v - first
        // A blocked branch's share goes down the other one, if that passage is open at all.
        if (!a && f < 1 - EPS) {
          second += first
          first = 0
        }
        if (!b && f > EPS) {
          first += second
          second = 0
        }
        if (outs[0]) send(outs[0], first)
        if (outs[1]) send(outs[1], second)
        break
      }
      case 'bucket':
        s.fill[id] += v
        if (s.fill[id] > n.cap) {
          s.waste += s.fill[id] - n.cap
          s.fill[id] = n.cap
        }
        break
      case 'drain':
        s.waste += v
        break
    }
  }

  // Runs with nothing to tap end once water stops; others when every drop has been used (or on Done).
  const left = Object.values(s.supply).reduce((a, b) => a + b, 0) + lv.nodes.reduce((a, n) => a + (n.kind === 'tank' ? s.fill[n.id] : 0), 0)
  if (!interactive(lv) && !s.moving) s.done = true
  if (left <= EPS && !s.moving) s.done = true
  if (s.tick >= MAX_TICKS) s.done = true
  return s
}

/** Apply a tap during the run. */
export function act(lv: Level, s: SimState, a: Omit<Action, 'tick'>): SimState {
  if (s.done) return s
  if (a.kind === 'clear') {
    if (!s.clogged.includes(a.id)) return s
    return { ...s, clogged: s.clogged.filter((x) => x !== a.id), cleared: [...s.cleared, a.id] }
  }
  const c = nodeById(lv, a.id)
  if (!isControl(c) || !c.live) return s
  return { ...s, setting: { ...s.setting, [a.id]: (s.setting[a.id] + 1) % settingCount(c) } }
}

/** Replay a run from its settings and taps, up to a tick (or to the end). */
export function replay(lv: Level, setting: Record<string, number>, actions: Action[], upto = MAX_TICKS): SimState {
  let s = startSim(lv, setting)
  let i = 0
  while (!s.done && s.tick < upto) {
    while (i < actions.length && actions[i].tick <= s.tick) s = act(lv, s, actions[i++])
    s = step(lv, s)
  }
  return s
}

/** Waste allowed for three and two stars, from the written solution's own waste. */
const bandCache = new WeakMap<Level, { three: number; two: number }>()
export function starBands(lv: Level) {
  let b = bandCache.get(lv)
  if (!b) {
    const w = playSolution(lv, lv.solution, false).waste
    const three = Math.ceil(w * 2 + 1) / 2
    b = { three, two: three + Math.max(3, Math.round(totalSupply(lv) * 0.15)) }
    bandCache.set(lv, b)
  }
  return b
}

/** Grade a finished run. Every bucket on its line solves it; bursts cap it at one star. */
export function grade(lv: Level, s: SimState, hintsUsed = 0, bands = starBands(lv)): Grade {
  const hits = Object.fromEntries(buckets(lv).map((b) => [b.id, Math.abs(s.fill[b.id] - b.target) <= b.tol + EPS]))
  const solved = Object.values(hits).every(Boolean)
  const bursts = s.burst.length
  let stars: Grade['stars'] = !solved ? 0 : bursts ? 1 : s.waste <= bands.three + EPS ? 3 : s.waste <= bands.two + EPS ? 2 : 1
  if (stars > 0) stars = Math.max(1, stars - hintsUsed) as Grade['stars']
  return { hits, solved, waste: s.waste, bursts, stars }
}

const whenMet = (s: SimState, w: When) => ('time' in w ? s.tick * DT >= w.time - EPS : 'bucket' in w ? s.fill[w.bucket] >= w.atLeast - EPS : s.fill[w.tank] >= w.atLeast - EPS)

/** Play a written solution: its settings, then each tap once its moment comes; clogs cleared after half a second. */
export function playSolution(lv: Level, sol: Solution, graded = true): SimState & { grade?: Grade; actions: Action[] } {
  const setting = { ...startSettings(lv), ...sol.set }
  let s = startSim(lv, setting)
  const actions: Action[] = []
  let next = 0
  const clogSeen = new Map<string, number>()
  while (!s.done) {
    while (next < sol.live.length && whenMet(s, sol.live[next].when)) {
      const a = { tick: s.tick, kind: 'toggle' as const, id: sol.live[next++].toggle }
      actions.push(a)
      s = act(lv, s, a)
    }
    for (const id of s.clogged) {
      if (!clogSeen.has(id)) clogSeen.set(id, s.tick)
      if (s.tick - clogSeen.get(id)! >= 10) {
        const a = { tick: s.tick, kind: 'clear' as const, id }
        actions.push(a)
        s = act(lv, s, a)
      }
    }
    s = step(lv, s)
    // A live level ends (as if on Done) once the solution has nothing left to do and water has stopped.
    if (interactive(lv) && next >= sol.live.length && !s.moving && s.clogged.length === 0) break
  }
  const out = { ...s, done: true, actions }
  return graded ? { ...out, grade: grade(lv, out, 0, graded ? starBands(lv) : { three: Infinity, two: Infinity }) } : out
}

/** Every combination of settings (before Go) that earns three stars without touching anything during the run.
 *  Only for levels with nothing to tap. */
export function solvePlan(lv: Level, limit = 50000): Record<string, number>[] {
  const cs = controls(lv).filter((c) => !c.fixed)
  const found: Record<string, number>[] = []
  const setting = startSettings(lv)
  let tried = 0
  const go = (i: number) => {
    if (tried > limit) return
    if (i === cs.length) {
      tried++
      const s = replay(lv, setting, [])
      if (grade(lv, s).stars === 3) found.push({ ...setting })
      return
    }
    for (let k = 0; k < settingCount(cs[i]); k++) {
      setting[cs[i].id] = k
      go(i + 1)
    }
  }
  go(0)
  return found
}

/** Labels for controls, in reading order: A, B, C… */
export function controlLabels(lv: Level): Record<string, string> {
  const cs = controls(lv)
    .filter((c) => !c.fixed)
    .slice()
    .sort((a, b) => a.y - b.y || a.x - b.x)
  return Object.fromEntries(cs.map((c, i) => [c.id, String.fromCharCode(65 + i)]))
}

/** How a split setting reads: "all left", "¾ · ¼"… (first pipe · second pipe). */
export function shareLabel(f: number) {
  const frac = (v: number) => ({ 0: '0', 0.25: '¼', 0.5: '½', 0.75: '¾', 1: '1' })[v] ?? `${Math.round(v * 100)}%`
  return `${frac(f)}·${frac(Math.round((1 - f) * 100) / 100)}`
}

/** The next hint for this level, given the settings so far: a setting that's wrong, then each tap in order. */
export function hintFor(lv: Level, setting: Record<string, number>, shown: number): { id?: string; text: string } | null {
  const labels = controlLabels(lv)
  const sol = { ...startSettings(lv), ...lv.solution.set }
  const wrong = controls(lv).filter((c) => !c.fixed && setting[c.id] !== sol[c.id])
  const hints: { id?: string; text: string }[] = wrong.map((c) => ({
    id: c.id,
    text:
      c.kind === 'split'
        ? `Set ${labels[c.id]} to ${shareLabel(c.shares[sol[c.id]])}.`
        : `${sol[c.id] ? 'Open' : 'Close'} ${labels[c.id]}${c.kind === 'tank' ? '’s outlet' : ''}.`,
  }))
  for (const a of lv.solution.live) hints.push({ id: a.toggle, text: fillNames(lv, a.say) })
  return hints[shown] ?? null
}

/** Write control letters and bucket names into a solution line: "Close {g} when {b} reaches 10". */
export function fillNames(lv: Level, text: string) {
  const labels = controlLabels(lv)
  return text.replace(/\{(\w+)\}/g, (_, id: string) => {
    const n = lv.nodes.find((x) => x.id === id)
    return labels[id] ?? (n?.kind === 'bucket' ? n.name : id)
  })
}

/** Where a point sits along a pipe's drawn line, 0..1 (for icons and long-press). */
export function pipePoints(lv: Level, p: Pipe): [number, number][] {
  const a = nodeById(lv, p.from)
  const b = nodeById(lv, p.to)
  // Into a bucket, a pipe drops straight down from its last bend, anywhere over the bucket's mouth.
  const last = p.via[p.via.length - 1]
  const end: [number, number] = b.kind === 'bucket' && last ? [Math.max(b.x - 0.4, Math.min(b.x + 0.4, last[0])), b.y] : [b.x, b.y]
  return [[a.x, a.y], ...p.via, end]
}

export function pointAlong(pts: [number, number][], t: number): [number, number] {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]))
  let d = lens.reduce((a, b) => a + b, 0) * t
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const u = lens[i] ? Math.min(1, d / lens[i]) : 0
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]
    }
    d -= lens[i]
  }
  return pts[0]
}

/** Distance from a point to a pipe's line, in board units. */
export function distToPipe(pts: [number, number][], x: number, y: number) {
  let best = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i]
    const [bx, by] = pts[i + 1]
    const dx = bx - ax
    const dy = by - ay
    const l2 = dx * dx + dy * dy || 1
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2))
    best = Math.min(best, Math.hypot(x - (ax + u * dx), y - (ay + u * dy)))
  }
  return best
}

export type { TankNode }
