import type { PersonaId } from '../personas'

/** A street square's effect when a token stops on it. */
export type TileKind = 'street' | 'tram' | 'hideout' | 'fog'

export interface Tile {
  kind: TileKind
  /** How far a tram carries a token ahead, a hideout pulls it back, or fog drifts it either way. */
  jump: number
}

/** One of the six characters on the board. Four are fugitives (one per player), two are decoys. */
export interface Token {
  id: number
  /** Squares along the path; the Lamp (Reveal) is at board.length. */
  pos: number
  /** Caught under the Lamp this round. */
  out: boolean
  /** Set when it's caught: whose fugitive it was (null for a decoy). */
  ownerId?: string | null
}

export interface PlayerStats {
  survived: number
  catches: number
  decoys: number
  /** Times they caught their own fugitive. */
  ownGoals: number
}

export interface Player {
  id: string
  name: string
  persona?: PersonaId
  score: number
  /** Secret: the token this player protects this round. Only their own screen and bot may read it. */
  fugitive: number
  /** Their fugitive was caught this round: they hunt for the rest of it. */
  caught: boolean
  stats: PlayerStats
}

/** Public record of one move, enough for anyone to replay what they saw. */
export interface MoveRecord {
  playerId: string
  token: number
  roll: number
  /** Every token's square before the move (-1 for caught). */
  before: number[]
  to: number
  /** Set if the move caught the token. */
  caught?: boolean
  /** A token knocked back by landing on it. */
  bumped?: number
}

/** Where a token would end up with this roll (fog is shown as its range). */
export interface MoveOption {
  token: number
  /** Square it reaches before any tile effect. */
  land: number
  /** Square after the tile effect; >= length means caught. Fog: the middle (no drift). */
  to: number
  tile: TileKind
  /** Fog's possible results. */
  fog?: [number, number]
  caught: boolean
  /** Chance it's caught by this move (fog can go either way). */
  catchChance: number
  bumps?: number
}

export interface RoundScore {
  playerId: string
  survive: number
  catches: number
}

export type Phase =
  | { kind: 'awaitRoll' }
  | { kind: 'choose'; roll: number; options: MoveOption[] }
  | { kind: 'roundOver'; scores: RoundScore[]; owners: Record<number, string | null> }
  | { kind: 'gameOver'; winnerId: string }

export type Action = { type: 'roll' } | { type: 'move'; token: number } | { type: 'next' }

export type EventKind = 'move' | 'tram' | 'hideout' | 'fog' | 'bump' | 'catch' | 'decoy' | 'own' | 'round' | 'gameOver'

export interface GameEvent {
  kind: EventKind
  text: string
  playerId?: string
  token?: number
  round: number
}

export interface Settings {
  rounds: number
  /** Turns per player in a round before it ends with the survivors scoring. */
  turnsEach: number
}

export interface GameState {
  version: 1
  seed: number
  settings: Settings
  /** Which district (DISTRICTS) the streets come from. */
  district: string
  /** The board is size × size squares. */
  size: number
  /** How far a bumped token is knocked back. */
  bump: number
  /** The path: tiles[0..length-1]; the Lamp sits at index length. */
  tiles: Tile[]
  /** Where each token starts every round. */
  starts: number[]
  tokens: Token[]
  players: Player[]
  current: number
  round: number
  /** Moves taken this round. */
  turn: number
  phase: Phase
  lastRoll: number | null
  history: MoveRecord[]
  events: GameEvent[]
  /** Scores after each finished round, per player (for the standings chart). */
  scoreLog: number[][]
  rng: { dice: number; deal: number }
}

export interface NewPlayer {
  name: string
  persona?: PersonaId
}
