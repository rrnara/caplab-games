import type { GameGoal } from '../goal'
import type { Difficulty, PuzzleKind, Quality } from '../puzzles'
export type { Difficulty, PuzzleKind, Quality }
import type { PersonaId } from '../personas'

export type Tier = 'basic' | 'common' | 'rare' | 'legendary'

export interface Port {
  id: string
  name: string
  /** Position on the chart, 0..1 in both axes (portrait map). */
  x: number
  y: number
}

export type CellKind = 'sea' | 'event'

export interface Route {
  id: string
  a: string
  b: string
  /** Steps from a to b; cells 1..length-1 are open sea, step `length` is the far port. */
  length: number
  /** Rough waters: more events, bigger stakes. */
  rough: boolean
  /** Cell kinds indexed by step from `a` (index 0 and `length` are the ports). */
  cells: CellKind[]
  /** Curve bend for drawing, as a fraction of the route's length (sign picks the side). */
  bend: number
}

export interface CardDef {
  id: string
  name: string
  emoji: string
  kind: 'weapon' | 'shield'
  tier: Tier
  puzzle: PuzzleKind
  /** Damage for weapons, damage blocked for shields. */
  power: number
  text: string
  /** Weapons: damage to the attacker's own hull (ram). */
  selfDamage?: number
  /** Weapons: extra damage at the start of the next exchange. */
  burn?: number
  /** Weapons: share of the target's gold taken on a hit. */
  steal?: number
  /** Shields: damage sent back to the attacker. */
  reflect?: number
  /** Shields: a crit dodges everything; a miss blocks nothing. */
  dodge?: boolean
  cost: number
}

export interface Cargo {
  id: string
  goods: string
  emoji: string
  from: string
  to: string
  /** Hold slots taken. */
  size: 1 | 2
  reward: number
}

export type Upgrade = 'hold' | 'speed' | 'hull'

export type Offer =
  | { id: string; kind: 'card'; cardId: string; price: number }
  | { id: string; kind: 'upgrade'; upgrade: Upgrade; price: number }

export type Location = { kind: 'port'; port: string } | { kind: 'sea'; route: string; from: string; step: number }

export interface Ship {
  hold: number
  speed: number
  hullMax: number
  hull: number
  /** Upgrade levels bought, for value and caps. */
  upgrades: Record<Upgrade, number>
}

export interface Player {
  id: string
  name: string
  persona?: PersonaId
  gold: number
  ship: Ship
  at: Location
  /** Port the ship is sailing toward while at sea. */
  heading: string | null
  cargo: Cargo[]
  /** Card ids owned (weapons and shields). Basic cards are always available and not listed. */
  cards: string[]
  /** Can't be raided again before this round. */
  safeUntil: number
  stats: { delivered: number; raidsWon: number; raidsLost: number; plunder: number; crits: number; puzzles: number }
}

export interface Play {
  cardId: string
  quality: Quality
}

export interface Exchange {
  attackCard: string
  defendCard: string
  attackQ: Quality
  defendQ: Quality
  damage: number
  /** Damage back to the attacker: reflection, ram recoil and burn don't count here. */
  recoil: number
  burn: number
  stolen: number
  dodged: boolean
}

export type Phase =
  /** In port: trade, shop, then set a course. `rolled`: the turn's roll is spent (arrived this turn). */
  | { kind: 'port'; rolled: boolean; offers: Offer[]; cargo: Cargo[] }
  | { kind: 'awaitRoll' }
  | { kind: 'raidChoice'; targets: string[] }
  | { kind: 'challenge'; eventId: string; puzzle: PuzzleKind; difficulty: Difficulty; seed: number }
  | {
      kind: 'duel'
      attackerId: string
      defenderId: string
      /** 1-based exchange number. */
      exchange: number
      attack?: Play
      defend?: Play
      /** Cards each side has already played this raid (once each; basics are unlimited). */
      usedA: string[]
      usedD: string[]
      /** Burn damage waiting for the next exchange. */
      burn: number
      history: Exchange[]
      raid: number
    }
  | {
      kind: 'duelOver'
      attackerId: string
      defenderId: string
      outcome: 'sunk' | 'plundered' | 'repelled' | 'surrender' | 'attackerSunk'
      gold: number
      cargo: Cargo | null
      history: Exchange[]
    }
  | { kind: 'gameOver'; winnerId: string | null; reason: 'admiral' | 'rounds' }

export type Action =
  | { type: 'takeCargo'; cargoId: string }
  | { type: 'buy'; offerId: string }
  | { type: 'repair' }
  | { type: 'setCourse'; to: string }
  /** In port after arriving this turn: done trading, the course is chosen next turn. */
  | { type: 'endTurn' }
  | { type: 'roll' }
  | { type: 'raid'; targetId: string }
  | { type: 'noRaid' }
  /** hints: puzzle hints bought while solving, paid in gold. */
  | { type: 'duelPlay'; cardId: string; quality: Quality; hints?: number }
  | { type: 'surrender' }
  | { type: 'ack' }
  | { type: 'challenge'; quality: Quality; hints?: number }
  | { type: 'skip' }

export type EventKind =
  | 'turn'
  | 'hint'
  | 'roll'
  | 'arrive'
  | 'deliver'
  | 'cargo'
  | 'buy'
  | 'repair'
  | 'course'
  | 'prize'
  | 'hazard'
  | 'challenge'
  | 'raid'
  | 'exchange'
  | 'sunk'
  | 'repelled'
  | 'plundered'
  | 'surrender'
  | 'round'
  | 'admiral'
  | 'gameOver'

export interface GameEvent {
  kind: EventKind
  playerId: string
  text: string
  emoji: string
  amount?: number
  /** Whose turn it was: groups the feed. */
  turn: number
  big?: boolean
}

export interface Settings {
  rounds: number
  /** Gold that wins on the spot. null: no early win (a fixed-length game). */
  admiralGold: number | null
  /** The goal chosen at the start. Older saves have none: classic, standard. */
  goal?: GameGoal
}

export interface GameState {
  version: 1
  seed: number
  /** Which chart (MAPS). Older saves have none: the hub. */
  mapId?: string
  settings: Settings
  ports: Port[]
  routes: Route[]
  players: Player[]
  current: number
  round: number
  /** Global turn counter (for grouping and seeding). */
  turn: number
  phase: Phase
  lastRoll: number | null
  events: GameEvent[]
  raids: number
  /** The stretch of route sailed this move (from the route's `a` end), for raid range. */
  sailed: [number, number] | null
  rng: { dice: number; events: number; market: number }
  worthLog: number[][]
}
