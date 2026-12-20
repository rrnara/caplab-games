import type { CardDef, CellKind, Difficulty, Port, PuzzleKind, Quality, Route, Settings, Tier, Upgrade } from './types'

export const DEFAULT_SETTINGS: Settings = { rounds: 16, admiralGold: 1100 }

export const TUNING = {
  startGold: 300,
  startHold: 2,
  startHull: 14,
  /** Bonus steps per speed level. */
  speedStep: 1,
  upgradeMax: 2,
  upgradeGain: { hold: 1, speed: 1, hull: 4 } as Record<Upgrade, number>,
  upgradeCost: { hold: [110, 170], speed: [130, 200], hull: [120, 180] } as Record<Upgrade, number[]>,
  repairPerHull: 8,
  maxWeapons: 3,
  maxShields: 3,
  /** Exchanges per raid. */
  exchanges: 3,
  qualityMult: { crit: 1.3, ok: 1, miss: 0.5 } as Record<Quality, number>,
  /** Sunk: the raider takes this share of the loser's gold, plus their best cargo. */
  sinkPlunder: 0.3,
  surrenderTribute: 0.15,
  /** A sunk ship is towed to the nearest port with this share of its hull. */
  towHull: 0.5,
  /** Ships within this many steps on the same route can be raided. */
  raidRange: 2,
  /** Raid that doesn't sink: the raider takes this share of gold per point of damage dealt (capped). */
  lootPerDamage: 0.025,
  lootCap: 0.25,
  /** Damage needed in one raid to also seize a cargo. */
  seizeDamage: 6,
  cargoBase: 30,
  cargoPerStep: 9,
  cargoOffers: 3,
  storeOffers: 3,
  /** Share of upgrade and card prices counted in net worth; cargo counts at this share of its reward. */
  assetValue: 0.5,
  cargoValue: 0.5,
  /** Gold per puzzle hint in a raid or sea challenge, and the most per puzzle. */
  hintCost: 20,
  maxHints: 3,
}

/** [a, b, rough, bend]: bend pushes the route sideways by that share of its length. */
type RouteSpec = [string, string, boolean, number]

export interface MapDef {
  id: string
  name: string
  emoji: string
  blurb: string
  ports: Port[]
  /** Spread-out starting ports by player count. */
  starts: Record<number, string[]>
  routes: RouteSpec[]
  /** Per-map balance, e.g. a richer Admiral target on a tight map. */
  settings?: Partial<Settings>
}

export const MAPS: MapDef[] = [
  {
    id: 'hub',
    name: 'Tidewell Hub',
    emoji: '🧭',
    blurb: '8 ports around a busy central harbour',
    ports: [
      { id: 'north', name: 'Northwatch', x: 0.5, y: 0.07 },
      { id: 'salt', name: 'Saltmere', x: 0.14, y: 0.24 },
      { id: 'coral', name: 'Coralhaven', x: 0.86, y: 0.22 },
      { id: 'tide', name: 'Tidewell', x: 0.5, y: 0.46 },
      { id: 'ember', name: 'Emberport', x: 0.12, y: 0.62 },
      { id: 'gull', name: 'Gullrock', x: 0.88, y: 0.6 },
      { id: 'sun', name: 'Sunreach', x: 0.28, y: 0.92 },
      { id: 'drift', name: 'Driftwood Bay', x: 0.74, y: 0.92 },
    ],
    starts: { 2: ['salt', 'drift'], 3: ['salt', 'coral', 'sun'], 4: ['salt', 'coral', 'sun', 'drift'] },
    routes: [
      ['north', 'salt', false, 0.12],
      ['north', 'coral', false, -0.12],
      ['north', 'tide', true, 0],
      ['salt', 'tide', false, -0.1],
      ['salt', 'ember', false, 0.12],
      ['coral', 'tide', false, 0.1],
      ['coral', 'gull', false, -0.12],
      ['tide', 'ember', true, 0.08],
      ['tide', 'gull', true, -0.08],
      ['tide', 'sun', false, 0.1],
      ['tide', 'drift', false, -0.1],
      ['ember', 'sun', false, 0.12],
      ['gull', 'drift', false, -0.12],
      ['sun', 'drift', true, 0.15],
    ],
  },
  {
    id: 'ring',
    name: 'Ring of Isles',
    emoji: '💍',
    blurb: '6 ports in a ring: close quarters, more raids',
    settings: { admiralGold: 1300 },
    ports: [
      { id: 'pearl', name: 'Pearlpoint', x: 0.5, y: 0.07 },
      { id: 'windward', name: 'Windward', x: 0.88, y: 0.3 },
      { id: 'ash', name: 'Ashcliff', x: 0.88, y: 0.7 },
      { id: 'lantern', name: 'Lanternfall', x: 0.5, y: 0.92 },
      { id: 'mistral', name: 'Mistral Cove', x: 0.12, y: 0.7 },
      { id: 'rook', name: 'Rookhaven', x: 0.12, y: 0.3 },
    ],
    starts: { 2: ['pearl', 'lantern'], 3: ['pearl', 'ash', 'mistral'], 4: ['rook', 'windward', 'ash', 'mistral'] },
    routes: [
      ['pearl', 'windward', false, -0.08],
      ['windward', 'ash', false, -0.06],
      ['ash', 'lantern', false, -0.08],
      ['lantern', 'mistral', false, -0.08],
      ['mistral', 'rook', false, -0.06],
      ['rook', 'pearl', false, -0.08],
      ['rook', 'windward', true, 0.04],
      ['mistral', 'ash', true, -0.04],
      ['pearl', 'lantern', true, 0],
    ],
  },
  {
    id: 'gulfs',
    name: 'Twin Gulfs',
    emoji: '🌊',
    blurb: '9 ports on two coasts, joined by rough straits',
    ports: [
      { id: 'frost', name: 'Frosthollow', x: 0.12, y: 0.07 },
      { id: 'amber', name: 'Amberly', x: 0.88, y: 0.07 },
      { id: 'pine', name: 'Pinewater', x: 0.3, y: 0.32 },
      { id: 'wren', name: 'Wrenhaven', x: 0.7, y: 0.32 },
      { id: 'brine', name: 'Brinestead', x: 0.08, y: 0.56 },
      { id: 'keel', name: 'Keelmarket', x: 0.5, y: 0.6 },
      { id: 'lark', name: 'Larkspur', x: 0.92, y: 0.56 },
      { id: 'cinder', name: 'Cindermouth', x: 0.26, y: 0.92 },
      { id: 'opal', name: 'Opal Sound', x: 0.74, y: 0.92 },
    ],
    starts: { 2: ['frost', 'opal'], 3: ['frost', 'lark', 'cinder'], 4: ['frost', 'amber', 'cinder', 'opal'] },
    routes: [
      ['frost', 'pine', false, 0.08],
      ['frost', 'brine', false, 0.1],
      ['pine', 'brine', true, 0],
      ['brine', 'cinder', false, 0.1],
      ['pine', 'keel', true, 0],
      ['cinder', 'keel', false, 0.08],
      ['amber', 'wren', false, -0.08],
      ['amber', 'lark', false, -0.1],
      ['wren', 'lark', true, 0],
      ['lark', 'opal', false, -0.1],
      ['wren', 'keel', true, 0],
      ['opal', 'keel', false, -0.08],
      ['frost', 'amber', false, 0.05],
      ['cinder', 'opal', false, -0.06],
    ],
  },
  {
    id: 'archipelago',
    name: 'The Archipelago',
    emoji: '🏝️',
    blurb: '10 ports and many crossings: long voyages',
    ports: [
      { id: 'gale', name: 'Galehold', x: 0.18, y: 0.07 },
      { id: 'copper', name: 'Copperton', x: 0.5, y: 0.07 },
      { id: 'white', name: 'Whitesand', x: 0.82, y: 0.07 },
      { id: 'marrow', name: 'Marrow Key', x: 0.08, y: 0.42 },
      { id: 'saffron', name: 'Saffron', x: 0.36, y: 0.42 },
      { id: 'tallow', name: 'Tallowby', x: 0.64, y: 0.42 },
      { id: 'glass', name: 'Seaglass', x: 0.92, y: 0.42 },
      { id: 'kestrel', name: 'Kestrel', x: 0.2, y: 0.92 },
      { id: 'bell', name: 'Bellbuoy', x: 0.5, y: 0.92 },
      { id: 'harrow', name: 'Harrowdeep', x: 0.8, y: 0.92 },
    ],
    starts: { 2: ['gale', 'harrow'], 3: ['gale', 'white', 'bell'], 4: ['gale', 'white', 'kestrel', 'harrow'] },
    routes: [
      ['gale', 'copper', false, -0.1],
      ['copper', 'white', false, -0.1],
      ['gale', 'marrow', false, 0.08],
      ['gale', 'saffron', false, -0.06],
      ['copper', 'saffron', true, 0],
      ['copper', 'tallow', true, 0],
      ['white', 'tallow', false, 0.06],
      ['white', 'glass', false, -0.08],
      ['marrow', 'saffron', false, 0.1],
      ['saffron', 'tallow', true, 0],
      ['tallow', 'glass', false, 0.1],
      ['marrow', 'kestrel', false, 0.08],
      ['saffron', 'bell', false, 0.06],
      ['tallow', 'bell', false, -0.06],
      ['glass', 'harrow', false, -0.08],
      ['kestrel', 'bell', false, 0.1],
      ['bell', 'harrow', false, 0.1],
    ],
  },
]

export const DEFAULT_MAP = 'hub'
export const mapById = (id: string | undefined) => MAPS.find((m) => m.id === id) ?? MAPS[0]

function cellsFor(length: number, rough: boolean): CellKind[] {
  const cells: CellKind[] = Array.from({ length: length + 1 }, () => 'sea')
  // Calm routes: an event in the middle. Rough: events every other cell.
  if (rough) for (let i = 2; i < length; i += 2) cells[i] = 'event'
  else cells[Math.floor(length / 2)] = 'event'
  return cells
}

export function buildRoutes(map: MapDef): Route[] {
  const byId = Object.fromEntries(map.ports.map((p) => [p.id, p]))
  return map.routes.map(([a, b, rough, bend]) => {
    const pa = byId[a]
    const pb = byId[b]
    const dist = Math.hypot(pa.x - pb.x, (pa.y - pb.y) * 1.15)
    // Rough waters are the short cuts.
    const length = Math.max(4, Math.round(dist * (rough ? 13 : 16)))
    return { id: `${a}-${b}`, a, b, length, rough, cells: cellsFor(length, rough), bend }
  })
}

const card = (c: CardDef) => c

export const CARDS: Record<string, CardDef> = Object.fromEntries(
  [
    // Weapons
    card({ id: 'pistols', name: 'Musket Shot', emoji: '🎯', kind: 'weapon', tier: 'basic', puzzle: 'gunner', power: 2, text: 'Always ready. Not much bite.', cost: 0 }),
    card({ id: 'cannon', name: 'Cannon Volley', emoji: '💥', kind: 'weapon', tier: 'common', puzzle: 'fuse', power: 5, text: 'Solid, reliable damage.', cost: 90 }),
    card({ id: 'fire', name: 'Fire Arrows', emoji: '🔥', kind: 'weapon', tier: 'rare', puzzle: 'gunner', power: 4, burn: 2, text: 'Keeps burning: +2 damage next exchange.', cost: 140 }),
    card({ id: 'ram', name: 'Ram', emoji: '🐏', kind: 'weapon', tier: 'rare', puzzle: 'reef', power: 8, selfDamage: 2, text: 'Huge hit, but your hull takes 2.', cost: 150 }),
    card({ id: 'boarding', name: 'Boarding Party', emoji: '🏴‍☠️', kind: 'weapon', tier: 'rare', puzzle: 'flags', power: 3, steal: 0.1, text: 'Light damage, but grabs 10% of their gold on a hit.', cost: 130 }),
    card({ id: 'broadside', name: 'Heavy Broadside', emoji: '🎆', kind: 'weapon', tier: 'legendary', puzzle: 'fuse', power: 8, text: 'Devastating, if you can light it.', cost: 240 }),
    // Shields
    card({ id: 'brace', name: 'Brace', emoji: '🙅', kind: 'shield', tier: 'basic', puzzle: 'flags', power: 1, text: 'Hold on tight.', cost: 0 }),
    card({ id: 'reinforced', name: 'Reinforced Hull', emoji: '🪵', kind: 'shield', tier: 'common', puzzle: 'pairs', power: 3, text: 'Flat damage reduction.', cost: 80 }),
    card({ id: 'evasive', name: 'Evasive Maneuver', emoji: '🌀', kind: 'shield', tier: 'rare', puzzle: 'reef', power: 3, dodge: true, text: 'Nail it to dodge everything. Fumble it and block nothing.', cost: 140 }),
    card({ id: 'returnFire', name: 'Return Fire', emoji: '↩️', kind: 'shield', tier: 'rare', puzzle: 'spot', power: 2, reflect: 3, text: 'Blocks 2 and fires 3 back.', cost: 150 }),
    card({ id: 'iron', name: 'Iron Plating', emoji: '🛡️', kind: 'shield', tier: 'legendary', puzzle: 'pairs', power: 6, text: 'Shrugs off almost anything.', cost: 230 }),
  ].map((c) => [c.id, c]),
)

export const BASIC_WEAPON = 'pistols'
export const BASIC_SHIELD = 'brace'
export const STARTER_CARDS = ['cannon', 'reinforced']

export const DIFFICULTY: Record<Tier, Difficulty> = { basic: 1, common: 1, rare: 2, legendary: 3 }

export const PUZZLE_NAMES: Record<PuzzleKind, { name: string; emoji: string; how: string }> = {
  fuse: { name: 'Light the Fuse', emoji: '🧨', how: 'Tap tiles to rotate them. Connect the fuse to the powder keg.' },
  reef: { name: 'Reef Run', emoji: '🪸', how: 'Swipe to sail. The ship slides until it hits something. Reach the flag.' },
  flags: { name: 'Signal Flags', emoji: '🚩', how: 'Watch the lookout’s flags, then repeat them in order.' },
  gunner: { name: 'Gunner’s Eye', emoji: '🎯', how: 'Tap FIRE as the swinging sight crosses the target. Three shots.' },
  pairs: { name: 'Spyglass Pairs', emoji: '🔭', how: 'Turn over two cards at a time. Find every matching pair.' },
  spot: { name: 'Lookout', emoji: '🔍', how: 'Find the one crate with this mark on this colour. Three rounds, a few seconds each.' },
  count: { name: 'Cargo Tally', emoji: '🧮', how: 'How many crates of this mark, or this colour? Pick the right count. Three rounds.' },
}

export const GOODS: { goods: string; emoji: string; mult: number }[] = [
  { goods: 'Spices', emoji: '🌶️', mult: 1.2 },
  { goods: 'Silk', emoji: '🧵', mult: 1.25 },
  { goods: 'Tea', emoji: '🍵', mult: 1 },
  { goods: 'Coffee', emoji: '☕', mult: 1.05 },
  { goods: 'Iron ore', emoji: '⛏️', mult: 0.9 },
  { goods: 'Timber', emoji: '🪵', mult: 0.85 },
  { goods: 'Cocoa', emoji: '🍫', mult: 1.1 },
  { goods: 'Pearls', emoji: '🦪', mult: 1.35 },
  { goods: 'Lanterns', emoji: '🏮', mult: 1 },
  { goods: 'Pineapples', emoji: '🍍', mult: 0.95 },
  { goods: 'Salt', emoji: '🧂', mult: 0.85 },
  { goods: 'Charts', emoji: '🗺️', mult: 1.15 },
]

export interface SeaEvent {
  id: string
  emoji: string
  title: string
  text: string
  kind: 'prize' | 'hazard' | 'challenge'
  gold?: number
  /** Hull change: negative is damage. */
  hull?: number
  /** Share of gold lost. */
  goldShare?: number
  puzzle?: PuzzleKind
  difficulty?: Difficulty
  /** Challenge rewards by result. Negative hull on a miss. */
  reward?: { crit: number; ok: number; missHull: number }
  /** Weight in calm and rough waters. */
  calm: number
  rough: number
}

export const SEA_EVENTS: SeaEvent[] = [
  { id: 'crates', emoji: '📦', title: 'Floating crates', text: 'Salvage bobbing in the water.', kind: 'prize', gold: 60, calm: 3, rough: 1 },
  { id: 'bottle', emoji: '🍾', title: 'Message in a bottle', text: 'A map to a small stash.', kind: 'prize', gold: 110, calm: 1, rough: 1 },
  { id: 'whalers', emoji: '🐋', title: 'Friendly whalers', text: 'They help patch your hull.', kind: 'prize', hull: 4, calm: 2, rough: 1 },
  { id: 'trade-wind', emoji: '🌬️', title: 'Trade wind', text: 'A merchant pays you to carry a letter.', kind: 'prize', gold: 40, calm: 2, rough: 0 },
  { id: 'squall', emoji: '⛈️', title: 'Squall', text: 'The storm batters your hull.', kind: 'hazard', hull: -3, calm: 1, rough: 3 },
  { id: 'customs', emoji: '🧾', title: 'Customs cutter', text: 'Harbour fees, at sea.', kind: 'hazard', goldShare: 0.08, calm: 1, rough: 1 },
  { id: 'rocks', emoji: '🪨', title: 'Hidden rocks', text: 'You scrape a reef.', kind: 'hazard', hull: -2, calm: 1, rough: 2 },
  {
    id: 'strait', emoji: '🪸', title: 'Narrow strait', text: 'Thread the reefs to reach a wreck full of coins.', kind: 'challenge',
    puzzle: 'reef', difficulty: 2, reward: { crit: 160, ok: 80, missHull: -3 }, calm: 1, rough: 3,
  },
  {
    id: 'merchant', emoji: '🚩', title: 'Merchant signals', text: 'A merchant signals a deal. Answer correctly to trade.', kind: 'challenge',
    puzzle: 'flags', difficulty: 2, reward: { crit: 130, ok: 60, missHull: 0 }, calm: 2, rough: 1,
  },
  {
    id: 'salvage', emoji: '🧨', title: 'Blast the wreck', text: 'Rig a fuse to open a sunken strongbox.', kind: 'challenge',
    puzzle: 'fuse', difficulty: 2, reward: { crit: 150, ok: 70, missHull: -2 }, calm: 1, rough: 2,
  },
  {
    id: 'serpent', emoji: '🐉', title: 'Sea serpent', text: 'A serpent rises off the bow. Drive it off and claim its hoard.', kind: 'challenge',
    puzzle: 'gunner', difficulty: 2, reward: { crit: 150, ok: 70, missHull: -3 }, calm: 1, rough: 2,
  },
  {
    id: 'flotsam', emoji: '🧳', title: 'Scattered flotsam', text: 'Match the floating chests to their keys before they sink.', kind: 'challenge',
    puzzle: 'pairs', difficulty: 2, reward: { crit: 130, ok: 60, missHull: 0 }, calm: 2, rough: 1,
  },
  {
    id: 'smugglers', emoji: '🔍', title: 'Smugglers’ convoy', text: 'Spot the marked crates in the convoy and the harbour pays a bounty.', kind: 'challenge',
    puzzle: 'spot', difficulty: 2, reward: { crit: 140, ok: 65, missHull: 0 }, calm: 2, rough: 1,
  },
  {
    id: 'tally', emoji: '🧮', title: 'Harbour tally', text: 'The harbourmaster needs a quick count of a merchant’s hold. Count true and they pay a finder’s fee.', kind: 'challenge',
    puzzle: 'count', difficulty: 2, reward: { crit: 130, ok: 60, missHull: 0 }, calm: 2, rough: 1,
  },
]

export const UPGRADE_INFO: Record<Upgrade, { name: string; emoji: string; text: string }> = {
  hold: { name: 'Bigger hold', emoji: '📦', text: '+1 cargo slot' },
  speed: { name: 'New sails', emoji: '⛵', text: '+1 to every roll' },
  hull: { name: 'Thicker hull', emoji: '🧱', text: '+4 max hull' },
}

export const PLAYER_COLORS = ['#FFD25A', '#4FD1FF', '#FF7AD9', '#9BFF6A']
