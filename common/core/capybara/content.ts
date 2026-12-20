import type { CropId, DecorId, Personality, SpeciesId } from './types'

// ── Garden ──────────────────────────────────────────────────────────────

export interface CropDef {
  id: CropId
  name: string
  emoji: string
  /** Real minutes from planting to ripe. */
  minutes: number
  yield: number
  /** Area index that unlocks the seed. */
  biome: number
}

export const CROPS: CropDef[] = [
  { id: 'grass', name: 'Sweet grass', emoji: '🌿', minutes: 1, yield: 3, biome: 0 },
  { id: 'carrot', name: 'Carrot', emoji: '🥕', minutes: 3, yield: 2, biome: 0 },
  { id: 'melon', name: 'Watermelon', emoji: '🍉', minutes: 8, yield: 1, biome: 0 },
  { id: 'waterlily', name: 'Water lily', emoji: '🪷', minutes: 5, yield: 2, biome: 1 },
  { id: 'corn', name: 'Corn', emoji: '🌽', minutes: 7, yield: 2, biome: 1 },
  { id: 'bamboo', name: 'Bamboo shoot', emoji: '🎋', minutes: 10, yield: 2, biome: 2 },
  { id: 'sweetpotato', name: 'Sweet potato', emoji: '🍠', minutes: 12, yield: 2, biome: 2 },
  { id: 'yuzu', name: 'Yuzu', emoji: '🍋', minutes: 15, yield: 2, biome: 3 },
  { id: 'pumpkin', name: 'Pumpkin', emoji: '🎃', minutes: 20, yield: 1, biome: 3 },
  { id: 'berry', name: 'Wild berries', emoji: '🫐', minutes: 10, yield: 3, biome: 4 },
]

export const cropById = Object.fromEntries(CROPS.map((c) => [c.id, c])) as Record<CropId, CropDef>

// ── Areas ───────────────────────────────────────────────────────────────

export interface BiomeDef {
  name: string
  emoji: string
  /** Friends (non-capybara residents) needed before the pond grows this far. */
  friends: number
  plots: number
  /** Most capybaras the pond has room for. */
  herd: number
  blurb: string
}

export const BIOMES: BiomeDef[] = [
  { name: 'Open water', emoji: '💧', friends: 0, plots: 3, herd: 3, blurb: 'A quiet pond with a grassy bank.' },
  { name: 'Reed marsh', emoji: '🌾', friends: 2, plots: 4, herd: 4, blurb: 'Tall reeds rustle along the shallows.' },
  { name: 'Bamboo grove', emoji: '🎋', friends: 4, plots: 5, herd: 5, blurb: 'Green stalks creak softly in the breeze.' },
  { name: 'Hot spring', emoji: '♨️', friends: 6, plots: 6, herd: 6, blurb: 'A steamy pool, perfect for a long soak.' },
  { name: 'Waterfall', emoji: '🏞️', friends: 8, plots: 6, herd: 7, blurb: 'Fresh water tumbles in from the hills.' },
]

// ── Animals ─────────────────────────────────────────────────────────────

export type Spot = 'perch' | 'water' | 'bank' | 'air'

export interface SpeciesDef {
  id: SpeciesId
  name: string
  plural: string
  emoji: string
  biome: number
  /** Decoration that must be in the pond before this species will visit. */
  needs?: DecorId
  /** A gentle clue to what draws them, shown in the almanac before they visit. */
  clue: string
  favorite: CropId
  likes: CropId[]
  /** Said when a treat misses, nudging toward the favourite. */
  hint: string
  /** Where they like to be in the pond. */
  spot: Spot
  about: string
  names: string[]
}

export const SPECIES: SpeciesDef[] = [
  {
    id: 'capybara',
    name: 'Capybara',
    plural: 'capybaras',
    emoji: '🟤',
    biome: 0,
    clue: '',
    favorite: 'melon',
    likes: ['grass', 'corn', 'yuzu', 'pumpkin'],
    hint: 'Capybaras love big, juicy treats.',
    spot: 'bank',
    about: 'The world’s largest rodent and the calmest neighbour in the wetlands. Other animals treat them like a sofa.',
    names: [],
  },
  {
    id: 'duckling',
    name: 'Duckling',
    plural: 'ducklings',
    emoji: '🐥',
    biome: 0,
    clue: 'Small, fluffy, and always following someone.',
    favorite: 'grass',
    likes: ['carrot', 'waterlily'],
    hint: 'Ducklings nibble tender green shoots.',
    spot: 'perch',
    about: 'Ducklings follow the first big, calm thing they trust, and a capybara is very big and very calm.',
    names: ['Pip', 'Dot', 'Puddle', 'Sunny', 'Nugget'],
  },
  {
    id: 'turtle',
    name: 'Turtle',
    plural: 'turtles',
    emoji: '🐢',
    biome: 0,
    needs: 'log',
    clue: 'Looking for somewhere dry and sun-warmed to bask.',
    favorite: 'melon',
    likes: ['grass', 'waterlily'],
    hint: 'Turtles adore juicy, watery fruit.',
    spot: 'perch',
    about: 'Turtles bask to warm up and dry their shells. A capybara’s back is warm, wide and floats.',
    names: ['Shelly', 'Moss', 'Pebble', 'Captain', 'Clem'],
  },
  {
    id: 'frog',
    name: 'Frog',
    plural: 'frogs',
    emoji: '🐸',
    biome: 0,
    needs: 'lilypads',
    clue: 'Wants a round green seat on the water.',
    favorite: 'carrot',
    likes: ['melon'],
    hint: 'This frog likes things that go crunch.',
    spot: 'water',
    about: 'Frogs sit very still, then snap. Flies that buzz around big grazers make easy meals.',
    names: ['Ribbit', 'Lily', 'Hop', 'Croaky', 'Jade'],
  },
  {
    id: 'egret',
    name: 'Egret',
    plural: 'egrets',
    emoji: '🪶',
    biome: 1,
    clue: 'A wading bird who follows grazing animals around.',
    favorite: 'corn',
    likes: ['grass'],
    hint: 'Egrets pick at golden, crunchy kernels.',
    spot: 'perch',
    about: 'Cattle egrets follow big grazers, catching the insects they stir up and picking ticks off their backs.',
    names: ['Snow', 'Plume', 'Stilts', 'Wisp', 'Pearl'],
  },
  {
    id: 'koi',
    name: 'Koi',
    plural: 'koi',
    emoji: '🐟',
    biome: 1,
    needs: 'bridge',
    clue: 'Likes shady water to hide under.',
    favorite: 'waterlily',
    likes: ['corn'],
    hint: 'Koi nose around floating plants.',
    spot: 'water',
    about: 'Koi are a kind of carp. They can live for decades and learn to recognise the people who feed them.',
    names: ['Goldie', 'Bubbles', 'Ember', 'Sora', 'Finn'],
  },
  {
    id: 'capuchin',
    name: 'Capuchin',
    plural: 'capuchins',
    emoji: '🐒',
    biome: 2,
    needs: 'swing',
    clue: 'Needs something to climb and swing on.',
    favorite: 'melon',
    likes: ['corn', 'sweetpotato'],
    hint: 'Capuchins go wild for big, sweet fruit.',
    spot: 'perch',
    about: 'Capuchins are clever, curious monkeys from Central and South America, where capybaras live too.',
    names: ['Coco', 'Banjo', 'Peanut', 'Rico', 'Kiki'],
  },
  {
    id: 'rabbit',
    name: 'Rabbit',
    plural: 'rabbits',
    emoji: '🐇',
    biome: 2,
    needs: 'clover',
    clue: 'Dreams of a patch of soft, lucky greens.',
    favorite: 'carrot',
    likes: ['grass'],
    hint: 'Rabbits want something orange and crunchy.',
    spot: 'bank',
    about: 'Rabbits graze at dawn and dusk. Grazing beside bigger animals means more eyes watching for danger.',
    names: ['Thistle', 'Bun', 'Willow', 'Hopper', 'Clover'],
  },
  {
    id: 'butterfly',
    name: 'Butterfly',
    plural: 'butterflies',
    emoji: '🦋',
    biome: 2,
    needs: 'flowers',
    clue: 'Drawn to bright blossoms.',
    favorite: 'melon',
    likes: ['waterlily'],
    hint: 'Butterflies sip sweet juice.',
    spot: 'air',
    about: 'Butterflies taste with their feet, and they need salt as well as sugar.',
    names: ['Flutter', 'Saffron', 'Azure', 'Mote', 'Twirl'],
  },
  {
    id: 'snowmonkey',
    name: 'Snow monkey',
    plural: 'snow monkeys',
    emoji: '🐵',
    biome: 3,
    clue: 'Can’t resist a hot bath on a cold day.',
    favorite: 'yuzu',
    likes: ['sweetpotato'],
    hint: 'Snow monkeys love a zesty citrus.',
    spot: 'perch',
    about: 'Japanese macaques are famous for soaking in hot springs to keep warm through snowy winters.',
    names: ['Yuki', 'Hana', 'Momo', 'Kenta', 'Sumi'],
  },
  {
    id: 'cat',
    name: 'Cat',
    plural: 'cats',
    emoji: '🐈',
    biome: 3,
    needs: 'mat',
    clue: 'Wants a warm, scratchy spot to curl up on.',
    favorite: 'sweetpotato',
    likes: ['pumpkin'],
    hint: 'This cat curls up for something warm and roasted.',
    spot: 'perch',
    about: 'Cats seek out warm places to nap. A dozing capybara is about the warmest, stillest bed around.',
    names: ['Miso', 'Tabby', 'Socks', 'Ginger', 'Noodle'],
  },
  {
    id: 'caracara',
    name: 'Caracara',
    plural: 'caracaras',
    emoji: '🦅',
    biome: 4,
    needs: 'post',
    clue: 'A sharp-eyed bird who wants a high lookout.',
    favorite: 'corn',
    likes: ['berry'],
    hint: 'Caracaras peck at golden kernels.',
    spot: 'perch',
    about: 'Yellow-headed caracaras are South American falcons that hop onto capybaras to pick off ticks.',
    names: ['Rex', 'Saffi', 'Talon', 'Ochre', 'Vega'],
  },
  {
    id: 'kingfisher',
    name: 'Kingfisher',
    plural: 'kingfishers',
    emoji: '🐦',
    biome: 4,
    needs: 'branch',
    clue: 'Needs a branch hanging over the water.',
    favorite: 'berry',
    likes: ['waterlily'],
    hint: 'Kingfishers like small, bright berries.',
    spot: 'perch',
    about: 'Kingfishers watch from a perch, then dive headfirst into the water. Any still, low perch will do.',
    names: ['Zip', 'Indigo', 'Dart', 'Teal', 'Spark'],
  },
]

export const speciesById = Object.fromEntries(SPECIES.map((s) => [s.id, s])) as Record<SpeciesId, SpeciesDef>
export const GUESTS = SPECIES.filter((s) => s.id !== 'capybara')

export const CAPY_NAMES = [
  'Mochi', 'Pebble', 'Biscuit', 'Tofu', 'Hazel', 'Nutmeg', 'Maple', 'Dumpling', 'Bean', 'Pudding',
  'Juniper', 'Sesame', 'Waffle', 'Fig', 'Olive', 'Toffee', 'Barley', 'Poppy', 'Acorn', 'Marshmallow',
]

export const PERSONALITIES: Record<Personality, { label: string; emoji: string; blurb: string }> = {
  sleepy: { label: 'Sleepy', emoji: '😴', blurb: 'Naps anywhere, any time.' },
  curious: { label: 'Curious', emoji: '🔍', blurb: 'Has to sniff every new thing.' },
  foodie: { label: 'Foodie', emoji: '😋', blurb: 'Always chewing on something.' },
  zen: { label: 'Zen', emoji: '🧘', blurb: 'Unbothered. Truly unbothered.' },
  playful: { label: 'Playful', emoji: '🎈', blurb: 'Splashes first, thinks later.' },
  shy: { label: 'Shy', emoji: '🙈', blurb: 'Warms up slowly, then stays close.' },
}

/** Friendship stages. The bond number itself is never shown. */
export const STAGES = [
  { at: 0, label: 'New friend' },
  { at: 3, label: 'Friend' },
  { at: 7, label: 'Close friend' },
  { at: 12, label: 'Best friend' },
]

export const ACCESSORIES = ['flower crown', 'leaf hat', 'tiny scarf', 'yuzu hat', 'daisy chain', 'acorn cap']

// ── Decorations ─────────────────────────────────────────────────────────

export interface DecorDef {
  id: DecorId
  name: string
  emoji: string
  biome: number
  cost: Partial<Record<CropId, number>>
  blurb: string
}

export const DECOR: DecorDef[] = [
  { id: 'log', name: 'Sunny log', emoji: '🪵', biome: 0, cost: { grass: 4 }, blurb: 'A sun-warmed log half in the water.' },
  { id: 'lilypads', name: 'Lily pads', emoji: '🍃', biome: 0, cost: { grass: 3, carrot: 2 }, blurb: 'Round floating leaves, just the right size for small hoppers.' },
  { id: 'lanterns', name: 'Paper lanterns', emoji: '🏮', biome: 0, cost: { carrot: 3, melon: 1 }, blurb: 'A warm glow along the bank after dark.' },
  { id: 'bridge', name: 'Stone bridge', emoji: '🌉', biome: 1, cost: { grass: 6, corn: 4 }, blurb: 'A little arch with cool, shady water underneath.' },
  { id: 'dock', name: 'Little dock', emoji: '🛶', biome: 1, cost: { carrot: 4, corn: 2 }, blurb: 'Planks to sit on with your feet in the water.' },
  { id: 'swing', name: 'Rope swing', emoji: '🪢', biome: 2, cost: { bamboo: 4, melon: 2 }, blurb: 'For anyone who likes to climb and swing.' },
  { id: 'clover', name: 'Clover patch', emoji: '🍀', biome: 2, cost: { grass: 6, carrot: 3 }, blurb: 'Soft, sweet greens. One of them might have four leaves.' },
  { id: 'flowers', name: 'Flower bed', emoji: '🌼', biome: 2, cost: { waterlily: 3, sweetpotato: 2 }, blurb: 'A riot of colour by the water.' },
  { id: 'mat', name: 'Warm straw mat', emoji: '🧺', biome: 3, cost: { bamboo: 4, sweetpotato: 3 }, blurb: 'Woven straw by the hot spring, toasty from the steam.' },
  { id: 'stones', name: 'Stepping stones', emoji: '🪨', biome: 3, cost: { grass: 8, yuzu: 2 }, blurb: 'A winding path across the shallows.' },
  { id: 'post', name: 'Lookout post', emoji: '🗼', biome: 4, cost: { bamboo: 6, corn: 4 }, blurb: 'A tall post with a view of the whole pond.' },
  { id: 'branch', name: 'Overhanging branch', emoji: '🌳', biome: 4, cost: { bamboo: 4, berry: 3 }, blurb: 'A low limb stretching out over the water.' },
]

export const decorById = Object.fromEntries(DECOR.map((d) => [d.id, d])) as Record<DecorId, DecorDef>

// ── Mutualisms ──────────────────────────────────────────────────────────

export type BondKind = 'mutualism' | 'commensalism' | 'companionship'

export interface PairDef {
  id: string
  a: SpeciesId
  b: SpeciesId
  kind: BondKind
  title: string
  /** Shown before discovery, once one of the pair lives in the pond. */
  clue: string
  fact: string
}

export const KIND_INFO: Record<BondKind, string> = {
  mutualism: 'Both animals benefit.',
  commensalism: 'One benefits, and the other doesn’t mind.',
  companionship: 'They just like being together.',
}

export const PAIRS: PairDef[] = [
  {
    id: 'capybara-egret',
    a: 'capybara',
    b: 'egret',
    kind: 'mutualism',
    title: 'Tick patrol',
    clue: 'Someone with a long neck could help with itchy backs…',
    fact: 'Cattle egrets ride on grazing animals and eat the ticks and insects on them. The egret gets a meal and the capybara gets a clean-up.',
  },
  {
    id: 'capybara-caracara',
    a: 'capybara',
    b: 'caracara',
    kind: 'mutualism',
    title: 'Cleaning station',
    clue: 'A sharp-eyed bird might enjoy a tick snack…',
    fact: 'Wild capybaras lie down and even lift a leg so caracaras can reach the ticks. It is a classic example of cleaning mutualism.',
  },
  {
    id: 'capybara-turtle',
    a: 'capybara',
    b: 'turtle',
    kind: 'commensalism',
    title: 'Sunny raft',
    clue: 'A shelled friend might want a floating place to bask…',
    fact: 'Turtles need to bask to warm up and dry their shells. A floating capybara makes a warm, steady raft, and capybaras don’t seem to mind.',
  },
  {
    id: 'capybara-duckling',
    a: 'capybara',
    b: 'duckling',
    kind: 'commensalism',
    title: 'Fluffy passengers',
    clue: 'Little ones might like a ride…',
    fact: 'Ducklings stay safer and warmer bunched together on a big, calm animal. Capybaras tolerate an astonishing number of passengers.',
  },
  {
    id: 'capybara-frog',
    a: 'capybara',
    b: 'frog',
    kind: 'mutualism',
    title: 'Fly catchers',
    clue: 'Something that snaps up flies could be handy…',
    fact: 'Flies gather around big grazing animals. Frogs and toads near them get easy meals, and the grazer gets fewer bites.',
  },
  {
    id: 'capybara-rabbit',
    a: 'capybara',
    b: 'rabbit',
    kind: 'mutualism',
    title: 'Extra eyes',
    clue: 'Another grazer could help keep watch…',
    fact: 'Animals that graze in mixed groups spot danger sooner, because more eyes are watching. Everyone gets more time to eat.',
  },
  {
    id: 'capybara-capuchin',
    a: 'capybara',
    b: 'capuchin',
    kind: 'commensalism',
    title: 'Monkey taxi',
    clue: 'A climber might hitch a ride…',
    fact: 'Capuchins and capybaras share forests in South America. Young monkeys have been seen riding capybaras, who calmly carry on grazing.',
  },
  {
    id: 'capybara-cat',
    a: 'capybara',
    b: 'cat',
    kind: 'companionship',
    title: 'Nap buddies',
    clue: 'Someone who loves warm naps would fit right in…',
    fact: 'Capybaras are so relaxed that cats, dogs and even birds nap on them. Their calm makes others feel safe.',
  },
  {
    id: 'capybara-snowmonkey',
    a: 'capybara',
    b: 'snowmonkey',
    kind: 'companionship',
    title: 'Hot spring club',
    clue: 'Another bath lover might come for a soak…',
    fact: 'In Japan, capybaras soak in hot baths in winter, sometimes with floating yuzu fruit. Snow monkeys there are famous for soaking in hot springs too.',
  },
  {
    id: 'capybara-kingfisher',
    a: 'capybara',
    b: 'kingfisher',
    kind: 'commensalism',
    title: 'Living perch',
    clue: 'A diving bird might want a low perch…',
    fact: 'Kingfishers hunt from low perches over water. A capybara that stands still in the shallows makes a fine perch.',
  },
  {
    id: 'turtle-butterfly',
    a: 'turtle',
    b: 'butterfly',
    kind: 'commensalism',
    title: 'Salty sips',
    clue: 'Something with wings might want a sip from a basking friend…',
    fact: 'In the Amazon, butterflies land on turtles and drink their tears to get salt, which is hard to find in the rainforest. The turtles barely notice.',
  },
  {
    id: 'koi-turtle',
    a: 'koi',
    b: 'turtle',
    kind: 'mutualism',
    title: 'Shell polish',
    clue: 'A fish might nibble something tasty off a shell…',
    fact: 'Some fish graze the algae that grow on turtle shells. The fish get a snack and the turtle gets a cleaner, lighter shell.',
  },
]

// ── Things to find ──────────────────────────────────────────────────────

export const ITEMS: { id: string; name: string; emoji: string; text: string }[] = [
  { id: 'driftwood', name: 'Driftwood', emoji: '🪵', text: 'Smooth as soap, and shaped a little like a sleeping capybara.' },
  { id: 'shell', name: 'Spiral shell', emoji: '🐚', text: 'Hold it to your ear: still just pond.' },
  { id: 'button', name: 'Lost button', emoji: '🔘', text: 'Four holes, one tiny story. Somewhere a coat is waiting.' },
  { id: 'marble', name: 'Glass marble', emoji: '🔮', text: 'A swirl of green inside, like weed in clear water.' },
  { id: 'feather', name: 'Blue feather', emoji: '🪶', text: 'Someone left in a hurry. Someone fancy.' },
  { id: 'boot', name: 'Tiny boot', emoji: '👢', text: 'Far too small for anyone here. A mystery.' },
  { id: 'cap', name: 'Bottle cap', emoji: '🧢', text: 'Bent into a perfect little bowl.' },
  { id: 'pinecone', name: 'Pinecone', emoji: '🌰', text: 'It floated a long way to get here.' },
  { id: 'pebble', name: 'Heart pebble', emoji: '🪨', text: 'Worn into a heart shape by years of water.' },
  { id: 'map', name: 'Map scrap', emoji: '🗺️', text: 'Just a corner. It says “here be snacks”.' },
  { id: 'key', name: 'Old key', emoji: '🗝️', text: 'Opens nothing here, which is nice. Nothing here needs locking.' },
  { id: 'boat', name: 'Paper boat', emoji: '⛵', text: 'Soggy but still proudly afloat.' },
  { id: 'teacup', name: 'Chipped teacup', emoji: '🍵', text: 'The duckling has already tried to sit in it.' },
  { id: 'ribbon', name: 'Red ribbon', emoji: '🎀', text: 'Somebody here would look smart in this.' },
  { id: 'coin', name: 'Wishing coin', emoji: '🪙', text: 'Someone wished on it once. Maybe it worked.' },
  { id: 'leaf', name: 'Lace leaf', emoji: '🍂', text: 'Only the veins are left, delicate as lace.' },
  { id: 'snail', name: 'Empty snail shell', emoji: '🐌', text: 'The snail moved somewhere bigger.' },
  { id: 'kite', name: 'Kite tail', emoji: '🪁', text: 'A ribbon of rainbow cloth, still fluttering.' },
  { id: 'spoon', name: 'Wooden spoon', emoji: '🥄', text: 'Perfect for stirring a very small soup.' },
  { id: 'star', name: 'Star stone', emoji: '⭐', text: 'A pebble with a tiny star pattern in it.' },
]

export const itemById = Object.fromEntries(ITEMS.map((i) => [i.id, i]))

/** Short, true capybara facts for "did you know" moments. */
export const FACTS = [
  'Capybaras are the largest rodents in the world. A grown one can weigh as much as an adult person.',
  'A capybara’s eyes, ears and nostrils sit high on its head, so it can stay almost fully underwater and still see, hear and breathe.',
  'Capybaras can hold their breath for about five minutes, and sometimes nap in the water with just their nose out.',
  'Capybaras have slightly webbed feet, which makes them strong swimmers.',
  'The name capybara comes from a Tupi word often translated as “master of the grasses”.',
  'Capybaras eat mostly grasses and water plants, and can munch through several kilos a day.',
  'Capybara teeth never stop growing, so all that chewing keeps them the right length.',
  'Capybaras live in groups, usually of ten to twenty, and sometimes many more in the dry season.',
  'Capybaras talk to each other with purrs, whistles, clicks, squeals and barks.',
  'A happy capybara makes a soft purring or clicking sound.',
  'Capybara babies can walk, swim and nibble grass within hours of being born.',
  'Capybara herds raise their babies together, and the young will feed from any mother in the group.',
  'Capybaras are native to South America, from Panama down to northern Argentina.',
  'Capybaras keep cool by wallowing in water and mud on hot days.',
  'A capybara’s closest relatives are guinea pigs and rock cavies.',
  'Capybaras are most active at dawn and dusk, and rest in the heat of the day.',
  'Capybaras can sprint at around 35 km/h over short distances when they need to.',
  'Capybaras doze in short naps through the day and night rather than one long sleep.',
  'In some Japanese zoos, capybaras soak in hot baths in winter, often with yuzu floating beside them.',
  'Their fur is coarse and thin, which helps it dry quickly after a swim.',
  'Capybaras have a scent gland on their nose called a morrillo, used to leave messages for other capybaras.',
  'A group of capybaras sometimes keeps a lookout: if one barks, everyone dives into the water.',
]
