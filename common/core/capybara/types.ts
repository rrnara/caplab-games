// Capybara: a cozy pond community. No score, no winning, nothing to lose.
// The state is plain JSON so it can be saved on the device and resumed.

export type CropId =
  | 'grass'
  | 'carrot'
  | 'melon'
  | 'waterlily'
  | 'corn'
  | 'bamboo'
  | 'sweetpotato'
  | 'yuzu'
  | 'pumpkin'
  | 'berry'

export type SpeciesId =
  | 'capybara'
  | 'duckling'
  | 'turtle'
  | 'frog'
  | 'egret'
  | 'koi'
  | 'capuchin'
  | 'rabbit'
  | 'butterfly'
  | 'snowmonkey'
  | 'cat'
  | 'caracara'
  | 'kingfisher'

export type DecorId =
  | 'log'
  | 'lilypads'
  | 'lanterns'
  | 'bridge'
  | 'dock'
  | 'swing'
  | 'clover'
  | 'flowers'
  | 'mat'
  | 'stones'
  | 'post'
  | 'branch'

export type Personality = 'sleepy' | 'curious' | 'foodie' | 'zen' | 'playful' | 'shy'

/** How a visitor or resident felt about a treat. */
export type Reaction = 'love' | 'like' | 'meh'

export type Frequency = 'few' | 'normal' | 'lots'

export interface Plot {
  crop: CropId | null
  plantedAt: number
  readyAt: number
}

export interface Resident {
  id: number
  species: SpeciesId
  name: string
  personality: Personality
  /** Hidden closeness; the game only ever shows the stage it maps to. */
  bond: number
  joinedAt: number
  lastPet: number
  lastFed: number
  grumpy?: boolean
  accessory?: string
  /** Capybara babies remember their parents (resident ids). */
  parents?: [number, number]
  /** Babies grow up a day after they arrive. */
  grownAt?: number
}

export interface Visitor {
  species: SpeciesId
  name: string
  personality: Personality
  arrivedAt: number
  leavesAt: number
  /** Builds with liked treats; a favourite wins them over at once. */
  trust: number
}

export type WishKind = 'treat' | 'pet' | 'decor' | 'friend'

export interface Wish {
  id: number
  residentId: number
  kind: WishKind
  crop?: CropId
  count?: number
  decor?: DecorId
  species?: SpeciesId
  createdAt: number
}

export type Gift = { crops?: Partial<Record<CropId, number>>; item?: string }

/** A short vignette shown the next time the player looks at the pond. */
export interface PondEvent {
  id: number
  at: number
  kind:
    | 'visitor'
    | 'joined'
    | 'left'
    | 'wish'
    | 'wishDone'
    | 'bumper'
    | 'found'
    | 'napPile'
    | 'accessory'
    | 'baby'
    | 'grewUp'
    | 'rainbow'
    | 'friends'
    | 'storm'
    | 'grumpy'
    | 'dryspell'
    | 'biome'
    | 'mutualism'
    | 'bond'
    | 'fact'
    | 'milestone'
  emoji: string
  text: string
  /** Gentle "bad" events are flagged so the UI can soften them further. */
  gentle?: boolean
  species?: SpeciesId[]
}

export interface ScrapbookEntry {
  at: number
  emoji: string
  text: string
}

export interface SpeciesNotes {
  seen: boolean
  tried: Partial<Record<CropId, Reaction>>
}

export interface PondState {
  version: 1
  seed: number
  rng: number
  createdAt: number
  lastSeen: number
  nextId: number
  inventory: Partial<Record<CropId, number>>
  plots: Plot[]
  residents: Resident[]
  visitor: Visitor | null
  nextVisitorAt: number
  wishes: Wish[]
  nextWishAt: number
  nextEventAt: number
  /** Vignettes the player has not seen yet, oldest first. */
  events: PondEvent[]
  decor: Partial<Record<DecorId, { broken: boolean }>>
  /** How many areas are open (1 = just the open water). */
  biomes: number
  notes: Partial<Record<SpeciesId, SpeciesNotes>>
  mutualisms: string[]
  items: Record<string, number>
  scrapbook: ScrapbookEntry[]
  milestones: string[]
  lastPaddle: number
  lastSoak: number
  lastStargaze: number
  dryUntil: number
  settings: { frequency: Frequency }
}
