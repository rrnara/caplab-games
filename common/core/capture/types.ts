import type { GameGoal } from '../goal'
import type { Difficulty, PuzzleKind, Quality } from '../puzzles'
import type { PersonaId } from '../personas'
export type { Difficulty, PuzzleKind, Quality }

export type Terrain = 'plain' | 'farm' | 'mine' | 'tower' | 'peril' | 'kingdom'
export type PerilKind = 'dragon' | 'avalanche' | 'bandits' | 'haunted'
export type Tier = 'basic' | 'common' | 'rare' | 'legendary'

/** The puzzle an attacker of a garrisoned square must solve, chosen by its owner. */
export interface Trap {
  kind: PuzzleKind
  difficulty: Difficulty
}

/** A face-down Shield card on an owned square, with an optional trap. */
export interface Garrison {
  /** New id each time a garrison is set, so old scouting reports go stale. */
  id: number
  shield: string
  trap: Trap | null
  /** Shown to everyone after an attack springs it (the owner can re-set it to hide it again). */
  revealed: boolean
}

export interface Cell {
  /** Axial hex coordinates. */
  q: number
  r: number
  terrain: Terrain
  peril?: PerilKind
  owner: string | null
  /** Kingdom squares: the player whose capital it is (a captured capital still counts as a kingdom). */
  kingdomOf?: string
  /** Fortification left: only while a capital is held by its founder. */
  fort?: number
  /** Sieged since its owner's last turn: no repairs this time. */
  hit?: boolean
  garrison: Garrison | null
}

export interface CardDef {
  id: string
  name: string
  emoji: string
  kind: 'weapon' | 'shield'
  tier: Tier
  /** Weapons: the puzzle played on an unguarded square. Shields: the puzzle to hold the line in a live defense. */
  puzzle?: PuzzleKind
  /** Damage for weapons, defense for shields. */
  power: number
  text: string
  cost: number
  /** Weapons: extra damage against a capital's fortification. */
  siege?: number
  /** Weapons: raid loot multiplier. */
  loot?: number
  /** Shields: gold a failed attacker pays the owner. */
  spikes?: number
}

export type AttackMode = 'raid' | 'conquer' | 'siege' | 'peril'

export interface Offer {
  id: string
  cardId: string
  price: number
}

/** A Scout's report on one garrison, private to the scout. */
export interface Intel {
  shield: string
  trap: Trap | null
}

export interface PuzzleRecord {
  crit: number
  ok: number
  miss: number
}

export interface Player {
  id: string
  name: string
  persona?: PersonaId
  gold: number
  /** The army's square (index into cells). */
  at: number
  /** Weapon cards owned. The basic weapon is always available and not listed. */
  weapons: string[]
  /** Shield cards owned but not placed. Placed ones live in garrisons. */
  shields: string[]
  /** Scouting reports by garrison id. */
  intel: Record<number, Intel>
  /** Public puzzle history: how this player has done at each puzzle when attacking. */
  history: Record<PuzzleKind, PuzzleRecord>
  stats: { claimed: number; conquered: number; raids: number; perils: number; kingdoms: number; plunder: number; crits: number; puzzles: number }
}

export interface AttackResult {
  attackerId: string
  defenderId: string | null
  cell: number
  mode: AttackMode
  cardId: string
  /** null: an unguarded square taken without a fight. */
  quality: Quality | null
  puzzle: Trap | null
  /** Whether the puzzle was the defender's trap. */
  trapped: boolean
  damage: number
  /** What the damage had to reach (raid and conquer), or the shield it had to get past (siege). */
  defense: number
  success: boolean
  gold: number
  /** Siege: fortification left (0 = captured). */
  fortLeft?: number
  /** The garrison's shield, revealed by the attack. */
  shield?: string
  cardLost: boolean
  /** Gold paid to the owner by spikes. */
  spikes: number
  /** A live defense: how the owner held the line (their Shield was scaled by it). */
  defendQ?: Quality
  /** A peril's prize card, if it gave one. */
  prize?: string
  /** Extra gold from the bank for landing the blow that took a capital. */
  bounty?: number
}

/** An attack waiting on the defender's puzzle (a person defending against a computer ruler). */
export interface PendingAttack {
  cell: number
  mode: AttackMode
  cardId: string
  quality: Quality
}

export type Phase =
  | { kind: 'awaitRoll' }
  | { kind: 'move'; roll: number; targets: number[] }
  /** Landed on a square that can be fought for. `options` is empty when there's nothing to do here. */
  | { kind: 'land'; cell: number; options: AttackMode[] }
  /** A computer ruler attacks a person's garrison: the person solves a puzzle to hold the line. */
  | { kind: 'defend'; pending: PendingAttack }
  | { kind: 'attackOver'; result: AttackResult }
  | { kind: 'market'; offers: Offer[] }
  | { kind: 'gameOver'; winnerId: string | null; reason: 'kingdoms' | 'land' | 'rounds' }

export type Action =
  | { type: 'roll' }
  | { type: 'move'; cell: number }
  /** quality: the puzzle result; left out only when the square falls without a fight (see sureWin). */
  | { type: 'attack'; mode: AttackMode; cardId: string; quality?: Quality; hints?: number }
  | { type: 'defend'; quality: Quality; hints?: number }
  | { type: 'leave' }
  | { type: 'ack' }
  | { type: 'buy'; offerId: string }
  | { type: 'garrison'; cell: number; shield: string; trap: Trap | null }
  | { type: 'fortify' }
  | { type: 'scout'; cell: number }
  | { type: 'endTurn' }

export type EventKind =
  | 'turn'
  | 'income'
  | 'repair'
  | 'roll'
  | 'move'
  | 'claim'
  | 'peril'
  | 'raid'
  | 'conquer'
  | 'siege'
  | 'kingdom'
  | 'fail'
  | 'buy'
  | 'garrison'
  | 'fortify'
  | 'scout'
  | 'hint'
  | 'defend'
  | 'dragon'
  | 'prize'
  | 'round'
  | 'gameOver'

export interface GameEvent {
  kind: EventKind
  playerId: string
  text: string
  emoji: string
  amount?: number
  turn: number
  big?: boolean
}

export interface Settings {
  rounds: number
  /** Land score that wins on the spot. null: none. */
  landTarget: number | null
  /** Holding two kingdoms wins on the spot. */
  kingdomWin: boolean
  goal?: GameGoal
  /** Which realm (REALMS) the land comes from. Older saves have none: heartland. */
  realm?: string
}

export interface GameState {
  version: 1
  seed: number
  settings: Settings
  /** Board radius in hexes. */
  radius: number
  cells: Cell[]
  players: Player[]
  current: number
  round: number
  turn: number
  phase: Phase
  lastRoll: number | null
  events: GameEvent[]
  nextGarrison: number
  /** The latest attack's result, kept through the end of the turn (so a game-ending blow can still be shown). */
  lastAttack?: AttackResult
  /** Gained a square this turn (claim, conquest, peril): the market only offers cards then. */
  gained: boolean
  rng: { dice: number; market: number }
  scoreLog: number[][]
}
