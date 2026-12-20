import type { CardDef, Difficulty, PerilKind, PuzzleKind, Quality, Settings, Terrain, Tier } from './types'

/** A realm: how the land is generated. Tuned with common/scripts/capture-bots.ts. */
export interface RealmDef {
  id: string
  name: string
  emoji: string
  blurb: string
  /** Relative weights for open land. */
  weights: { plain: number; farm: number; mine: number; peril: number }
  /** Sets of watchtowers (one per capital each). */
  towers: number
  /** At least this many sets of small perils. */
  perils: number
  /** Land target relative to the standard one (richer land scores faster). */
  landMult: number
}

export const REALMS: RealmDef[] = [
  { id: 'heartland', name: 'Heartland', emoji: '🏰', blurb: 'Balanced land · the classic realm', weights: { plain: 42, farm: 26, mine: 13, peril: 12 }, towers: 1, perils: 2, landMult: 1 },
  { id: 'highlands', name: 'Highlands', emoji: '⛰️', blurb: 'Rich mines and watchtowers · hard to hold', weights: { plain: 30, farm: 14, mine: 28, peril: 16 }, towers: 2, perils: 2, landMult: 1 },
  { id: 'riverlands', name: 'Riverlands', emoji: '🌾', blurb: 'Farms and open plains · fast expansion, early fights', weights: { plain: 48, farm: 38, mine: 6, peril: 6 }, towers: 1, perils: 1, landMult: 0.95 },
  { id: 'wildlands', name: 'Wildlands', emoji: '🐉', blurb: 'Perils everywhere · treasure for the bold', weights: { plain: 36, farm: 22, mine: 12, peril: 30 }, towers: 1, perils: 3, landMult: 0.95 },
]

export const realmById = (id: string | undefined) => REALMS.find((r) => r.id === id) ?? REALMS[0]

export const DEFAULT_SETTINGS: Settings = { rounds: 12, landTarget: 39, kingdomWin: true }

export const TUNING = {
  startGold: 150,
  /** Board radius by player count: four rulers need more room. */
  radius: { 2: 4, 3: 4, 4: 5 } as Record<number, number>,
  /** The land target scales with how many share the board. */
  landByPlayers: { 2: 1.2, 3: 1, 4: 1.1 } as Record<number, number>,
  /** Two rulers: the second starts with a little more gold to make up for moving later. */
  seatGold: { 2: 60, 3: 0, 4: 0 } as Record<number, number>,
  qualityMult: { crit: 1.3, ok: 1, miss: 0.5 } as Record<Quality, number>,
  /** Gold per turn from each owned square. */
  income: { plain: 0, farm: 15, mine: 25, tower: 10, peril: 0, kingdom: 25 } as Record<Terrain, number>,
  /** Defense of an owned square before any garrison. */
  baseDefense: { plain: 1, farm: 2, mine: 3, tower: 3, peril: 0, kingdom: 4 } as Record<Terrain, number>,
  /** Land score: what the round cap and land targets count. */
  landScore: { plain: 1, farm: 2, mine: 3, tower: 2, peril: 0, kingdom: 8 } as Record<Terrain, number>,
  /** Steps it takes to march through a rival's square (stopping on one costs the usual 1). */
  hostileStep: 2,
  /** Most defense a square gets from neighbouring squares of the same owner (+1 each). */
  maxSupport: 1,
  /** A raid needs this share of the square's defense. */
  raidShare: 0.6,
  /** A successful raid takes this many turns of the square's income (at least raidMin). */
  raidTurns: 4,
  raidMin: 30,
  /** Conquering a square also takes this much gold per point of its land score. */
  conquerPlunder: 10,
  /** Share of a capital's garrison Shield taken off each siege hit. */
  siegeShield: 0.5,
  fortStart: 12,
  fortMax: 24,
  fortRepair: 2,
  fortifyGain: 6,
  fortifyCost: 50,
  /** Capturing a capital takes this share of its founder's gold, plus a bounty from the bank. */
  kingdomPlunder: 0.25,
  kingdomBounty: 100,
  /** Each tower held adds this to every roll, up to towerMax. */
  towerStep: 1,
  towerMax: 2,
  /** A live defense scales the garrison's Shield by the defender's grade (qualityMult). */
  liveDefense: true,
  /** A founder who wins back their capital gets this much fortification. */
  fortRetake: 8,
  trapCost: { 1: 0, 2: 25, 3: 50 } as Record<Difficulty, number>,
  scoutCost: 40,
  hintCost: 20,
  maxHints: 3,
  maxWeapons: 4,
  maxShields: 6,
  marketOffers: 3,
}

export const BASIC_WEAPON = 'shortbow'
export const STARTER_WEAPONS = ['longsword']
export const STARTER_SHIELDS = ['palisade']

const card = (c: CardDef) => c

export const CARDS: Record<string, CardDef> = Object.fromEntries(
  [
    // Weapons
    card({ id: 'shortbow', name: 'Shortbow', emoji: '🏹', kind: 'weapon', tier: 'basic', puzzle: 'gunner', power: 2, text: 'Always to hand. Not much bite.', cost: 0 }),
    card({ id: 'longsword', name: 'Longsword', emoji: '⚔️', kind: 'weapon', tier: 'common', puzzle: 'flags', power: 4, text: 'A knight’s steady blade.', cost: 70 }),
    card({ id: 'axe', name: 'War Axe', emoji: '🪓', kind: 'weapon', tier: 'common', puzzle: 'fuse', power: 5, text: 'Heavy and reliable.', cost: 90 }),
    card({ id: 'raiders', name: 'Raiders', emoji: '🏴', kind: 'weapon', tier: 'rare', puzzle: 'pairs', power: 3, loot: 2, text: 'Light, but raids carry off double the loot.', cost: 110 }),
    card({ id: 'cavalry', name: 'Cavalry Charge', emoji: '🐎', kind: 'weapon', tier: 'rare', puzzle: 'reef', power: 7, text: 'Hits hard if you can steer it.', cost: 150 }),
    card({ id: 'ram', name: 'Battering Ram', emoji: '🐏', kind: 'weapon', tier: 'rare', puzzle: 'fuse', power: 5, siege: 4, text: '+4 against a capital’s walls.', cost: 150 }),
    card({ id: 'trebuchet', name: 'Trebuchet', emoji: '🪨', kind: 'weapon', tier: 'legendary', puzzle: 'gunner', power: 9, siege: 3, text: 'Flattens anything. +3 against a capital.', cost: 240 }),
    // Shields (placed face-down as garrisons)
    card({ id: 'palisade', name: 'Palisade', emoji: '🪵', kind: 'shield', tier: 'common', puzzle: 'pairs', power: 2, text: 'Sharpened stakes.', cost: 50 }),
    card({ id: 'wall', name: 'Stone Wall', emoji: '🧱', kind: 'shield', tier: 'common', puzzle: 'flags', power: 3, text: 'Solid stone.', cost: 80 }),
    card({ id: 'spikes', name: 'Spiked Pit', emoji: '🪤', kind: 'shield', tier: 'rare', puzzle: 'gunner', power: 3, spikes: 40, text: 'A failed attacker pays you 40g.', cost: 120 }),
    card({ id: 'shieldwall', name: 'Shield Wall', emoji: '🛡️', kind: 'shield', tier: 'rare', puzzle: 'reef', power: 5, text: 'Locked shields, hard to break.', cost: 140 }),
    card({ id: 'gate', name: 'Iron Gate', emoji: '🏰', kind: 'shield', tier: 'legendary', puzzle: 'fuse', power: 7, text: 'Almost nothing gets through.', cost: 220 }),
  ].map((c) => [c.id, c]),
)

export const DIFFICULTY: Record<Tier, Difficulty> = { basic: 1, common: 1, rare: 2, legendary: 3 }

export interface PerilDef {
  name: string
  emoji: string
  defense: number
  plunder: number
  /** A card of this tier as well as the gold. */
  card?: Tier
  puzzle: PuzzleKind
  difficulty: Difficulty
  /** One line on what it gives. */
  prize: string
}

export const PERILS: Record<PerilKind, PerilDef> = {
  dragon: { name: 'Dragon', emoji: '🐉', defense: 9, plunder: 150, card: 'legendary', puzzle: 'fuse', difficulty: 3, prize: '150g and a legendary card' },
  avalanche: { name: 'Avalanche pass', emoji: '🏔️', defense: 5, plunder: 90, puzzle: 'reef', difficulty: 2, prize: '90g' },
  bandits: { name: 'Bandit camp', emoji: '⛺', defense: 4, plunder: 60, puzzle: 'gunner', difficulty: 1, prize: '60g' },
  haunted: { name: 'Haunted ruin', emoji: '🏚️', defense: 6, plunder: 40, card: 'rare', puzzle: 'pairs', difficulty: 2, prize: '40g and a rare card' },
}

export const TERRAIN_INFO: Record<Exclude<Terrain, 'peril'>, { name: string; emoji: string }> = {
  plain: { name: 'Plain', emoji: '🌿' },
  farm: { name: 'Farm', emoji: '🌾' },
  mine: { name: 'Mine', emoji: '⛏️' },
  tower: { name: 'Watchtower', emoji: '🗼' },
  kingdom: { name: 'Capital', emoji: '🏰' },
}

export const PUZZLE_NAMES: Record<PuzzleKind, { name: string; emoji: string; how: string }> = {
  fuse: { name: 'Sapper’s Fuse', emoji: '🧨', how: 'Tap tiles to rotate them. Lay the powder from the torch to the wall.' },
  reef: { name: 'Mountain Pass', emoji: '🏔️', how: 'Swipe to ride. The scout slides until it hits a boulder. Reach the banner.' },
  flags: { name: 'Heraldry', emoji: '🛡️', how: 'Watch the house banners, then repeat them in order.' },
  gunner: { name: 'Archer’s Eye', emoji: '🏹', how: 'Tap LOOSE as the swinging sight crosses the target. Three arrows.' },
  pairs: { name: 'Armory', emoji: '🗝️', how: 'Turn over two at a time. Match every weapon and shield.' },
  spot: { name: 'Spot the Spy', emoji: '🕵️', how: 'Find the one banner with this crest on this colour. Three rounds, a few seconds each.' },
  count: { name: 'Muster Roll', emoji: '📜', how: 'How many banners of this crest, or this colour? Pick the right count. Three rounds.' },
}

export const PLAYER_COLORS = ['#FFD25A', '#4FD1FF', '#FF7AD9', '#9BFF6A']
