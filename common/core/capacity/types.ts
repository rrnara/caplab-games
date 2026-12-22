// Capacity: route water through a pipe network so every bucket fills to its line.
// Levels are hand-made data; the simulation is pure and deterministic, so the same settings and
// the same taps at the same ticks always give the same result (that is what replay and rewind use).

/** Board coordinates: x 0..6 across, y 0..10 down. */
export type Pt = [number, number]

export type NodeKind = 'source' | 'join' | 'split' | 'gate' | 'bucket' | 'drain' | 'tank'

interface Base {
  id: string
  x: number
  y: number
}

/** Where water comes from: `rate` units a second until `supply` runs out. */
export interface SourceNode extends Base {
  kind: 'source'
  rate: number
  supply: number
}
/** Two or more pipes meeting: everything in goes out the one pipe leaving it. */
export interface JoinNode extends Base {
  kind: 'join'
}
/** Sends a share of the flow down its first pipe and the rest down its second.
 *  `shares` are the settings it can be turned to (1 = all down the first pipe). */
export interface SplitNode extends Base {
  kind: 'split'
  shares: number[]
  /** Index into `shares` the level starts at. */
  start: number
  /** Can be turned while water runs. */
  live?: boolean
  /** Can't be changed at all (part of the scenery). */
  fixed?: boolean
}
/** A valve: open lets water through, closed holds it back (nothing is lost). */
export interface GateNode extends Base {
  kind: 'gate'
  open: boolean
  live?: boolean
  fixed?: boolean
}
/** A bucket to fill to its line: within `tol` of `target` counts. Water past `cap` spills. */
export interface BucketNode extends Base {
  kind: 'bucket'
  target: number
  tol: number
  cap: number
  /** Emoji shown on the bucket. */
  icon: string
  name: string
}
/** A drain: anything that reaches it is wasted. */
export interface DrainNode extends Base {
  kind: 'drain'
}
/** A holding tank: stores what flows in (spilling past `cap`), and lets out `rate` a second while its outlet is open. */
export interface TankNode extends Base {
  kind: 'tank'
  cap: number
  rate: number
  open: boolean
  live?: boolean
  fixed?: boolean
}

export type Node = SourceNode | JoinNode | SplitNode | GateNode | BucketNode | DrainNode | TankNode
export type ControlNode = SplitNode | GateNode | TankNode

export interface Pipe {
  id: string
  from: string
  to: string
  /** Most it can carry, in units a second. Push more through and it bursts. */
  cap: number
  /** Bend points between its two ends. */
  via: Pt[]
  /** Share of what passes that leaks away (0..1). */
  leak?: number
  /** Seconds into a run when it clogs; it stays shut until tapped. */
  clogAt?: number
}

/** When an action in a written solution happens. */
export type When = { bucket: string; atLeast: number } | { tank: string; atLeast: number } | { time: number }
/** A known way to earn three stars: settings before Go, then taps while water runs. */
export interface Solution {
  set: Record<string, number>
  live: { when: When; toggle: string; say: string }[]
}

export type ChapterId = 1 | 2 | 3

export interface Level {
  id: string
  chapter: ChapterId
  name: string
  /** One line shown before the run. */
  tip: string
  /** false: water is already running when the level opens (no planning). */
  planning: boolean
  nodes: Node[]
  pipes: Pipe[]
  solution: Solution
}

/** What the player has done: settings before Go, then taps during the run (by tick). */
export interface Action {
  tick: number
  kind: 'toggle' | 'clear'
  id: string
}

export interface SimState {
  tick: number
  /** Setting per control: gate/tank 0 closed, 1 open; split an index into its shares. */
  setting: Record<string, number>
  supply: Record<string, number>
  /** Water in each bucket and tank. */
  fill: Record<string, number>
  waste: number
  burst: string[]
  /** Pipes clogged right now. */
  clogged: string[]
  /** Clogs already cleared (they don't come back). */
  cleared: string[]
  /** Units a second through each pipe on the last tick (for drawing). */
  flow: Record<string, number>
  /** Did any water move on the last tick? */
  moving: boolean
  done: boolean
}

export interface Grade {
  /** Per bucket: hit the line? */
  hits: Record<string, boolean>
  solved: boolean
  waste: number
  bursts: number
  stars: 0 | 1 | 2 | 3
}
