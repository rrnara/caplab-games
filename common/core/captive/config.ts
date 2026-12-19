import type { TileKind } from './types'

export const TUNING = {
  /** Spiral board: size × size squares, the Lamp in the middle. */
  size: 7,
  tokens: 6,
  /** Where the six tokens start (squares along the path). */
  starts: [9, 12, 15, 18, 21, 24],
  tiles: { tram: 4, hideout: 4, fog: 3 } as Record<Exclude<TileKind, 'street'>, number>,
  jump: [3, 6] as [number, number],
  fogDrift: 3,
  /** Landing on another token knocks it back this far. */
  bump: 3,
  points: { survive: 5, catch: 3 },
  rounds: 5,
  turnsEach: 12,
}

/** A district: the board's size and streets, and how long a night lasts. */
export interface DistrictDef {
  id: string
  name: string
  emoji: string
  blurb: string
  size: number
  starts: number[]
  tiles: Record<Exclude<TileKind, 'street'>, number>
  jump: [number, number]
  fogDrift: number
  bump: number
  turnsEach: number
}

/** Tuned with common/scripts/captive-bots.ts: about 2–3 of 4 fugitives caught a night on each. */
export const DISTRICTS: DistrictDef[] = [
  {
    id: 'oldtown',
    name: 'Old Town',
    emoji: '🏮',
    blurb: '7×7 streets · a little of everything',
    size: TUNING.size,
    starts: TUNING.starts,
    tiles: TUNING.tiles,
    jump: TUNING.jump,
    fogDrift: TUNING.fogDrift,
    bump: TUNING.bump,
    turnsEach: TUNING.turnsEach,
  },
  {
    id: 'foggy',
    name: 'Foggy Quarter',
    emoji: '🌫️',
    blurb: 'Fog everywhere · every push could be an accident',
    size: 7,
    starts: [10, 13, 16, 19, 22, 25],
    tiles: { tram: 2, hideout: 3, fog: 8 },
    jump: [3, 5],
    fogDrift: 3,
    bump: 3,
    turnsEach: 12,
  },
  {
    id: 'tramlines',
    name: 'Tramlines',
    emoji: '🚋',
    blurb: 'Trams on every corner · fast, dangerous nights',
    size: 7,
    starts: [8, 11, 14, 17, 20, 23],
    tiles: { tram: 7, hideout: 2, fog: 1 },
    jump: [3, 7],
    fogDrift: 3,
    bump: 3,
    turnsEach: 10,
  },
  {
    id: 'square',
    name: 'Market Square',
    emoji: '🧺',
    blurb: 'Small 5×5 board · quick, close nights',
    size: 5,
    starts: [0, 1, 3, 4, 6, 7],
    tiles: { tram: 2, hideout: 1, fog: 3 },
    jump: [2, 4],
    fogDrift: 2,
    bump: 2,
    turnsEach: 7,
  },
]

export const districtById = (id: string | undefined) => DISTRICTS.find((d) => d.id === id) ?? DISTRICTS[0]

export const TOKENS = [
  { name: 'Baron', emoji: '🎩', color: '#4FD1C5' },
  { name: 'Duchess', emoji: '👒', color: '#F687B3' },
  { name: 'Fiddler', emoji: '🎻', color: '#F6AD55' },
  { name: 'Chemist', emoji: '🧪', color: '#9AE6B4' },
  { name: 'Locksmith', emoji: '🗝️', color: '#B794F4' },
  { name: 'Mime', emoji: '🎭', color: '#90CDF4' },
] as const

export const TILE_INFO: Record<TileKind, { emoji: string; name: string; text: string }> = {
  street: { emoji: '', name: 'Street', text: 'Nothing happens.' },
  tram: { emoji: '🚋', name: 'Tram', text: 'Carries the token ahead, toward the Lamp.' },
  hideout: { emoji: '🏚️', name: 'Hideout', text: 'The token slips back, away from the Lamp.' },
  fog: { emoji: '🌫️', name: 'Fog', text: 'The token drifts ahead or back: nobody knows which.' },
}

export const PLAYER_COLORS = ['#FFD166', '#EF476F', '#06D6A0', '#4CC9F0']

export const tokenLabel = (id: number) => `${TOKENS[id].emoji} ${TOKENS[id].name}`
