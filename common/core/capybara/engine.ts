import { createRng, pick, pickWeighted, shuffle, type Rng } from '../rng'
import {
  ACCESSORIES,
  BIOMES,
  CAPY_NAMES,
  CROPS,
  DECOR,
  FACTS,
  GUESTS,
  ITEMS,
  PAIRS,
  STAGES,
  cropById,
  decorById,
  itemById,
  speciesById,
} from './content'
import type {
  CropId,
  DecorId,
  Frequency,
  Gift,
  Personality,
  PondEvent,
  PondState,
  Reaction,
  Resident,
  SpeciesId,
  Visitor,
  Wish,
  WishKind,
} from './types'

export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR

/** Time away is simulated up to this far back, so nobody "falls behind". */
export const AWAY_CAP = 3 * DAY
/** At most this many life events greet a returning player. */
export const AWAY_EVENTS = 3
export const PET_COOLDOWN = 2 * HOUR
export const FEED_COOLDOWN = 30 * MIN
export const PADDLE_COOLDOWN = 15 * MIN
export const SOAK_COOLDOWN = 4 * HOUR
export const STARGAZE_COOLDOWN = 8 * HOUR
export const VISIT_LENGTH = 6 * HOUR
export const TRUST_TO_JOIN = 3
export const MAX_WISHES = 3

const PERSONALITY_LIST: Personality[] = ['sleepy', 'curious', 'foodie', 'zen', 'playful', 'shy']

/** Minutes between life events in a session, by the player's chosen frequency. */
const EVENT_GAP: Record<Frequency, [number, number]> = {
  few: [25, 50],
  normal: [12, 25],
  lots: [6, 14],
}

// ── Small helpers ───────────────────────────────────────────────────────

const clone = (s: PondState): PondState => JSON.parse(JSON.stringify(s))

/** Run `fn` with the pond's random stream, then store the stream back. */
function withRng<T>(s: PondState, fn: (rng: Rng) => T): T {
  const rng = createRng(s.rng)
  const out = fn(rng)
  s.rng = rng.state
  return out
}

const between = (rng: Rng, lo: number, hi: number) => lo + rng.next() * (hi - lo)

export const stageOf = (bond: number) => {
  let i = 0
  STAGES.forEach((st, k) => {
    if (bond >= st.at) i = k
  })
  return i
}
export const stageLabel = (bond: number) => STAGES[stageOf(bond)].label

export const guests = (s: PondState) => s.residents.filter((r) => r.species !== 'capybara')
export const herd = (s: PondState) => s.residents.filter((r) => r.species === 'capybara')
export const friendsCount = (s: PondState) => guests(s).length
export const residentById = (s: PondState, id: number) => s.residents.find((r) => r.id === id)
export const isBaby = (r: Resident, now: number) => r.grownAt !== undefined && r.grownAt > now
export const hasSpecies = (s: PondState, sp: SpeciesId) => s.residents.some((r) => r.species === sp)

export const openCrops = (s: PondState) => CROPS.filter((c) => c.biome < s.biomes)
export const openDecor = (s: PondState) => DECOR.filter((d) => d.biome < s.biomes)
export const hasDecor = (s: PondState, d: DecorId) => !!s.decor[d] && !s.decor[d]!.broken
export const countOf = (s: PondState, c: CropId) => s.inventory[c] ?? 0

export const canAfford = (s: PondState, cost: Partial<Record<CropId, number>>) =>
  Object.entries(cost).every(([c, n]) => countOf(s, c as CropId) >= (n ?? 0))

/** Species that would visit right now if their turn came up. */
export function eligibleVisitors(s: PondState): SpeciesId[] {
  return GUESTS.filter(
    (g) => g.biome < s.biomes && !hasSpecies(s, g.id) && (!g.needs || hasDecor(s, g.needs)) && s.visitor?.species !== g.id,
  ).map((g) => g.id)
}

export const reactionTo = (sp: SpeciesId, crop: CropId): Reaction => {
  const def = speciesById[sp]
  if (def.favorite === crop) return 'love'
  return def.likes.includes(crop) ? 'like' : 'meh'
}

function event(s: PondState, at: number, e: Omit<PondEvent, 'id' | 'at'>) {
  s.events.push({ id: s.nextId++, at, ...e })
}

function remember(s: PondState, at: number, emoji: string, text: string) {
  s.scrapbook.push({ at, emoji, text })
}

function milestone(s: PondState, at: number, id: string, emoji: string, text: string) {
  if (s.milestones.includes(id)) return
  s.milestones.push(id)
  remember(s, at, emoji, text)
  event(s, at, { kind: 'milestone', emoji, text })
}

function note(s: PondState, sp: SpeciesId) {
  if (!s.notes[sp]) s.notes[sp] = { seen: true, tried: {} }
  s.notes[sp]!.seen = true
  return s.notes[sp]!
}

function addCrops(s: PondState, crops: Partial<Record<CropId, number>>) {
  for (const [c, n] of Object.entries(crops)) s.inventory[c as CropId] = countOf(s, c as CropId) + (n ?? 0)
}

function spend(s: PondState, crops: Partial<Record<CropId, number>>) {
  for (const [c, n] of Object.entries(crops)) s.inventory[c as CropId] = countOf(s, c as CropId) - (n ?? 0)
}

function pickName(s: PondState, sp: SpeciesId, rng: Rng) {
  const used = new Set(s.residents.map((r) => r.name))
  const pool = sp === 'capybara' ? CAPY_NAMES : speciesById[sp].names
  const free = pool.filter((n) => !used.has(n))
  if (free.length) return pick(free, rng)
  return `${pick(pool, rng)} ${s.residents.length + 1}`
}

/** Raise a bond, announcing it when it reaches a new stage. */
function bondUp(s: PondState, r: Resident, by: number, at: number) {
  if (by <= 0) return
  const before = stageOf(r.bond)
  r.bond += by
  const after = stageOf(r.bond)
  if (after > before) {
    const label = STAGES[after].label.toLowerCase()
    const text = `${r.name} the ${speciesById[r.species].name.toLowerCase()} is now your ${label}.`
    event(s, at, { kind: 'bond', emoji: after === 3 ? '💞' : '💗', text, species: [r.species] })
    remember(s, at, after === 3 ? '💞' : '💗', text)
    if (after === 3) milestone(s, at, 'bestfriend', '🌟', `First best friend: ${r.name}.`)
  }
}

function giveGift(s: PondState, rng: Rng): Gift {
  if (rng.next() < 0.4) {
    const unfound = ITEMS.filter((i) => !s.items[i.id])
    const item = pick(unfound.length ? unfound : ITEMS, rng)
    s.items[item.id] = (s.items[item.id] ?? 0) + 1
    return { item: item.id }
  }
  const crop = pick(openCrops(s), rng)
  const n = 2 + Math.floor(rng.next() * 3)
  addCrops(s, { [crop.id]: n })
  return { crops: { [crop.id]: n } }
}

export function giftText(g: Gift) {
  if (g.item) return `${itemById[g.item].emoji} ${itemById[g.item].name}`
  return Object.entries(g.crops ?? {})
    .map(([c, n]) => `${n} ${cropById[c as CropId].emoji}`)
    .join(' ')
}

// ── A new pond ──────────────────────────────────────────────────────────

export function createPond(seed: number, now: number): PondState {
  const s: PondState = {
    version: 1,
    seed,
    rng: seed >>> 0 || 1,
    createdAt: now,
    lastSeen: now,
    nextId: 1,
    inventory: { grass: 4, carrot: 2 },
    plots: Array.from({ length: BIOMES[0].plots }, () => ({ crop: null, plantedAt: 0, readyAt: 0 })),
    residents: [],
    visitor: null,
    nextVisitorAt: now + 40_000,
    wishes: [],
    nextWishAt: now + 6 * MIN,
    nextEventAt: now + 15 * MIN,
    events: [],
    decor: {},
    biomes: 1,
    notes: { capybara: { seen: true, tried: {} } },
    mutualisms: [],
    items: {},
    scrapbook: [],
    milestones: [],
    lastPaddle: 0,
    lastSoak: 0,
    lastStargaze: 0,
    dryUntil: 0,
    settings: { frequency: 'normal' },
  }
  withRng(s, (rng) => {
    const names = shuffle(CAPY_NAMES, rng)
    const traits = shuffle(PERSONALITY_LIST, rng)
    for (let i = 0; i < 2; i++) {
      s.residents.push({
        id: s.nextId++,
        species: 'capybara',
        name: names[i],
        personality: traits[i],
        bond: 1,
        joinedAt: now,
        lastPet: 0,
        lastFed: 0,
      })
    }
  })
  const [a, b] = s.residents
  remember(s, now, '🏡', `Your pond begins. ${a.name} and ${b.name} moved in.`)
  return s
}

// ── Time passing ────────────────────────────────────────────────────────

/**
 * Bring the pond up to `now`: visitors arrive or wander off, residents make
 * wishes, life happens, babies grow, and the pond grows with its community.
 * Time away is capped, and only a few events are queued, so returning after a
 * week feels the same as returning after a day.
 */
export function advance(prev: PondState, now: number): PondState {
  const s = clone(prev)
  if (now <= s.lastSeen) return prev
  const floor = Math.max(s.lastSeen, now - AWAY_CAP)

  withRng(s, (rng) => {
    // Life events.
    if (s.nextEventAt < floor) s.nextEventAt = floor + between(rng, 0, 30) * MIN
    let fired = 0
    while (s.nextEventAt <= now && fired < AWAY_EVENTS) {
      lifeEvent(s, s.nextEventAt, rng)
      s.nextEventAt += eventGap(s, rng)
      fired++
    }
    if (s.nextEventAt <= now) s.nextEventAt = now + eventGap(s, rng)

    // Wishes.
    if (s.nextWishAt < floor) s.nextWishAt = floor
    let wished = 0
    while (s.nextWishAt <= now && wished < 2) {
      makeWish(s, s.nextWishAt, rng)
      s.nextWishAt += between(rng, 10, 25) * MIN
      wished++
    }
    if (s.nextWishAt <= now) s.nextWishAt = now + between(rng, 10, 25) * MIN

    // A visitor who has waited all day wanders off, and may come back later.
    if (s.visitor && s.visitor.leavesAt <= now) {
      const v = s.visitor
      event(s, v.leavesAt, {
        kind: 'left',
        emoji: '👋',
        gentle: true,
        text: `${v.name} the ${speciesById[v.species].name.toLowerCase()} wandered off for now. They may come back.`,
        species: [v.species],
      })
      s.visitor = null
      s.nextVisitorAt = Math.max(s.nextVisitorAt, v.leavesAt + 30 * MIN)
    }

    // Someone new turns up.
    if (!s.visitor && s.nextVisitorAt <= now) arrive(s, now, rng)
  })

  settle(s, now)
  s.lastSeen = now
  return s
}

function eventGap(s: PondState, rng: Rng) {
  const [lo, hi] = EVENT_GAP[s.settings.frequency]
  return between(rng, lo, hi) * MIN
}

function visitorGap(s: PondState, rng: Rng) {
  const f = friendsCount(s)
  return between(rng, 1.5 + f * 2, 3 + f * 3) * MIN
}

function arrive(s: PondState, now: number, rng: Rng) {
  const options = eligibleVisitors(s)
  if (!options.length) {
    s.nextVisitorAt = now + 5 * MIN
    return
  }
  // The very first guest is always a duckling, so the first ride happens fast.
  const sp: SpeciesId =
    friendsCount(s) === 0 && options.includes('duckling')
      ? 'duckling'
      : pickWeighted(options, (id) => 1 + speciesById[id].biome * 0.5, rng)
  const def = speciesById[sp]
  const v: Visitor = {
    species: sp,
    name: pickName(s, sp, rng),
    personality: pick(PERSONALITY_LIST, rng),
    arrivedAt: now,
    leavesAt: now + VISIT_LENGTH,
    trust: 0,
  }
  s.visitor = v
  const first = !s.notes[sp]?.seen
  note(s, sp)
  event(s, now, {
    kind: 'visitor',
    emoji: def.emoji,
    text: first
      ? `A ${def.name.toLowerCase()} is peeking at the pond! Find a treat they like and they might stay.`
      : `${v.name} the ${def.name.toLowerCase()} is visiting. Maybe they’d like a treat?`,
    species: [sp],
  })
}

function makeWish(s: PondState, at: number, rng: Rng) {
  if (s.wishes.length >= MAX_WISHES) return
  const busy = new Set(s.wishes.map((w) => w.residentId))
  const who = s.residents.filter((r) => !busy.has(r.id) && !isBaby(r, at))
  if (!who.length) return
  const r = pick(who, rng)
  const unbuilt = openDecor(s).filter((d) => !s.decor[d.id])
  const unmet = GUESTS.filter((g) => g.biome < s.biomes && !hasSpecies(s, g.id))
  const kinds: { kind: WishKind; w: number }[] = [
    { kind: 'treat', w: 4 },
    { kind: 'pet', w: 2 },
    { kind: 'decor', w: unbuilt.length ? 1.5 : 0 },
    { kind: 'friend', w: unmet.length ? 1.5 : 0 },
  ]
  const kind = pickWeighted(kinds, (k) => k.w, rng).kind
  const w: Wish = { id: s.nextId++, residentId: r.id, kind, createdAt: at }
  if (kind === 'treat') {
    const def = speciesById[r.species]
    const open = new Set(openCrops(s).map((c) => c.id))
    const wants = [def.favorite, ...def.likes].filter((c) => open.has(c))
    w.crop = pick(wants.length ? wants : openCrops(s).map((c) => c.id), rng)
    w.count = 1 + Math.floor(rng.next() * 3)
  } else if (kind === 'decor') {
    w.decor = pick(unbuilt, rng).id
  } else if (kind === 'friend') {
    w.species = pick(unmet, rng).id
  }
  s.wishes.push(w)
  event(s, at, { kind: 'wish', emoji: '💭', text: wishText(s, w), species: [r.species] })
}

export function wishText(s: PondState, w: Wish) {
  const r = residentById(s, w.residentId)
  const name = r?.name ?? 'Someone'
  switch (w.kind) {
    case 'treat': {
      const c = cropById[w.crop!]
      return `${name} is craving ${w.count === 1 ? 'a' : w.count} ${c.name.toLowerCase()}${w.count! > 1 ? 's' : ''} ${c.emoji}`
    }
    case 'pet':
      return `${name} would love a good brush 🪮`
    case 'decor': {
      const d = decorById[w.decor!]
      return `${name} dreams of a ${d.name.toLowerCase()} ${d.emoji} by the pond`
    }
    case 'friend': {
      const g = speciesById[w.species!]
      return `${name} hopes a ${g.name.toLowerCase()} ${g.emoji} moves in`
    }
  }
}

/** One of life's little moments: mostly good, sometimes gently not. */
function lifeEvent(s: PondState, at: number, rng: Rng) {
  const adults = s.residents.filter((r) => !isBaby(r, at))
  const capys = herd(s).filter((r) => !isBaby(r, at))
  const intactDecor = (Object.keys(s.decor) as DecorId[]).filter((d) => !s.decor[d]!.broken)
  const planted = s.plots.some((p) => p.crop && p.readyAt > at)

  if (rng.next() < 0.2) {
    const bad: { run: () => void; w: number }[] = []
    if (intactDecor.length)
      bad.push({
        w: 2,
        run: () => {
          const d = pick(intactDecor, rng)
          s.decor[d]!.broken = true
          event(s, at, {
            kind: 'storm',
            emoji: '🌧️',
            gentle: true,
            text: `A gusty storm knocked over the ${decorById[d].name.toLowerCase()}. It just needs setting back up.`,
          })
        },
      })
    const calm = adults.filter((r) => !r.grumpy)
    if (calm.length)
      bad.push({
        w: 2,
        run: () => {
          const r = pick(calm, rng)
          r.grumpy = true
          event(s, at, {
            kind: 'grumpy',
            emoji: '😤',
            gentle: true,
            text: `${r.name} woke up on the wrong side of the reeds. A little brush would help.`,
            species: [r.species],
          })
        },
      })
    if (planted && s.dryUntil < at)
      bad.push({
        w: 1,
        run: () => {
          s.dryUntil = at + HOUR
          event(s, at, {
            kind: 'dryspell',
            emoji: '☀️',
            gentle: true,
            text: 'A dry, hot spell. New plantings will take a little longer for the next hour.',
          })
        },
      })
    if (bad.length) {
      pickWeighted(bad, (b) => b.w, rng).run()
      return
    }
  }

  const good: { run: () => void; w: number }[] = [
    {
      w: 3,
      run: () => {
        const crop = pick(openCrops(s), rng)
        const n = 2 + Math.floor(rng.next() * 3)
        addCrops(s, { [crop.id]: n })
        event(s, at, { kind: 'bumper', emoji: crop.emoji, text: `A wild patch of ${crop.name.toLowerCase()} sprang up by the bank. +${n} ${crop.emoji}` })
      },
    },
    {
      w: 3,
      run: () => {
        const unfound = ITEMS.filter((i) => !s.items[i.id])
        const item = pick(unfound.length ? unfound : ITEMS, rng)
        s.items[item.id] = (s.items[item.id] ?? 0) + 1
        event(s, at, { kind: 'found', emoji: item.emoji, text: `Washed up: ${item.name.toLowerCase()}. ${item.text}` })
      },
    },
    {
      w: 2,
      run: () => {
        event(s, at, { kind: 'fact', emoji: '💡', text: `Did you know? ${pick(FACTS, rng)}` })
      },
    },
    { w: 1, run: () => event(s, at, { kind: 'rainbow', emoji: '🌈', text: 'A rainbow arched over the pond. Everyone stopped to look.' }) },
  ]
  if (adults.length >= 3)
    good.push({
      w: 2,
      run: () => {
        const names = shuffle(adults, rng).slice(0, 3).map((r) => r.name)
        const text = `Afternoon nap pile: ${names[0]}, ${names[1]} and ${names[2]} all dozed off in a heap.`
        event(s, at, { kind: 'napPile', emoji: '💤', text })
        remember(s, at, '💤', text)
      },
    })
  const bare = capys.filter((r) => !r.accessory)
  if (bare.length)
    good.push({
      w: 1.2,
      run: () => {
        const r = pick(bare, rng)
        r.accessory = pick(ACCESSORIES, rng)
        const text = `${r.name} has started wearing a ${r.accessory}. Very dashing.`
        event(s, at, { kind: 'accessory', emoji: '🎩', text, species: ['capybara'] })
        remember(s, at, '🎩', text)
      },
    })
  const lastBaby = Math.max(0, ...herd(s).map((r) => (r.grownAt ? r.grownAt - DAY : 0)))
  if (s.biomes >= 2 && capys.length >= 2 && herd(s).length < BIOMES[s.biomes - 1].herd && at - lastBaby > DAY)
    good.push({
      w: 1.5,
      run: () => {
        const [p1, p2] = shuffle(capys, rng)
        const baby: Resident = {
          id: s.nextId++,
          species: 'capybara',
          name: pickName(s, 'capybara', rng),
          personality: pick(PERSONALITY_LIST, rng),
          bond: 2,
          joinedAt: at,
          lastPet: 0,
          lastFed: 0,
          parents: [p1.id, p2.id],
          grownAt: at + DAY,
        }
        s.residents.push(baby)
        const text = `A baby capybara arrived! ${baby.name}, little one of ${p1.name} and ${p2.name}.`
        event(s, at, { kind: 'baby', emoji: '🍼', text, species: ['capybara'] })
        remember(s, at, '🍼', text)
        milestone(s, at, 'baby', '👶', `First baby: ${baby.name}.`)
      },
    })
  const g = guests(s)
  if (g.length >= 2)
    good.push({
      w: 1.5,
      run: () => {
        const [x, y] = shuffle(g, rng)
        const text = `${x.name} the ${speciesById[x.species].name.toLowerCase()} and ${y.name} the ${speciesById[y.species].name.toLowerCase()} have become inseparable.`
        event(s, at, { kind: 'friends', emoji: '🤝', text, species: [x.species, y.species] })
        remember(s, at, '🤝', text)
      },
    })
  pickWeighted(good, (e) => e.w, rng).run()
}

/** Things that follow from the current state: growing, discovering, wishes coming true. */
function settle(s: PondState, now: number) {
  for (const r of s.residents) {
    if (r.grownAt !== undefined && r.grownAt <= now) {
      delete r.grownAt
      event(s, now, { kind: 'grewUp', emoji: '🌱', text: `${r.name} isn’t a baby any more. They grow up so fast.`, species: ['capybara'] })
      remember(s, now, '🌱', `${r.name} grew up.`)
    }
  }

  while (s.biomes < BIOMES.length && friendsCount(s) >= BIOMES[s.biomes].friends) {
    const b = BIOMES[s.biomes]
    s.biomes++
    while (s.plots.length < b.plots) s.plots.push({ crop: null, plantedAt: 0, readyAt: 0 })
    const text = `The pond grew! A ${b.name.toLowerCase()} has formed. ${b.blurb}`
    event(s, now, { kind: 'biome', emoji: b.emoji, text })
    remember(s, now, b.emoji, `The ${b.name.toLowerCase()} formed.`)
  }

  for (const p of PAIRS) {
    if (s.mutualisms.includes(p.id) || !hasSpecies(s, p.a) || !hasSpecies(s, p.b)) continue
    s.mutualisms.push(p.id)
    const text = `Discovered: ${speciesById[p.a].name} + ${speciesById[p.b].name}, “${p.title}”. ${p.fact}`
    event(s, now, { kind: 'mutualism', emoji: '✨', text, species: [p.a, p.b] })
    remember(s, now, '✨', `Discovered “${p.title}”: ${speciesById[p.a].name} + ${speciesById[p.b].name}.`)
    milestone(s, now, 'mutualism', '🔬', 'First mutualism discovered.')
  }

  for (const w of [...s.wishes]) {
    const done =
      (w.kind === 'decor' && hasDecor(s, w.decor!)) || (w.kind === 'friend' && hasSpecies(s, w.species!))
    if (done) completeWish(s, w, now)
  }

  const days = Math.floor((now - s.createdAt) / DAY)
  for (const d of [7, 30, 100, 365]) if (days >= d) milestone(s, now, `days${d}`, '📅', `${d} days of pond life.`)
}

function completeWish(s: PondState, w: Wish, now: number) {
  s.wishes = s.wishes.filter((x) => x.id !== w.id)
  const r = residentById(s, w.residentId)
  if (!r) return
  const gift = withRng(s, (rng) => giveGift(s, rng))
  bondUp(s, r, 3, now)
  event(s, now, {
    kind: 'wishDone',
    emoji: '🎁',
    text: `${r.name}’s wish came true! They left you a little something: ${giftText(gift)}`,
    species: [r.species],
  })
}

// ── Things the player does ──────────────────────────────────────────────

export function plant(prev: PondState, plot: number, crop: CropId, now: number): PondState {
  const p = prev.plots[plot]
  const def = cropById[crop]
  if (!p || p.crop || !def || def.biome >= prev.biomes) return prev
  const s = clone(prev)
  const slow = now < s.dryUntil ? 1.5 : 1
  s.plots[plot] = { crop, plantedAt: now, readyAt: now + def.minutes * MIN * slow }
  return s
}

export const isRipe = (s: PondState, plot: number, now: number) => {
  const p = s.plots[plot]
  return !!p?.crop && p.readyAt <= now
}

export function harvest(prev: PondState, plot: number, now: number): PondState {
  if (!isRipe(prev, plot, now)) return prev
  const s = clone(prev)
  const p = s.plots[plot]
  addCrops(s, { [p.crop!]: cropById[p.crop!].yield })
  s.plots[plot] = { crop: null, plantedAt: 0, readyAt: 0 }
  if (!s.milestones.includes('harvest')) s.milestones.push('harvest')
  return s
}

export function harvestAll(prev: PondState, now: number): PondState {
  let s = prev
  prev.plots.forEach((_, i) => (s = harvest(s, i, now)))
  return s
}

/** Plant the same crop in every empty plot. */
export function plantAll(prev: PondState, crop: CropId, now: number): PondState {
  let s = prev
  prev.plots.forEach((p, i) => {
    if (!p.crop) s = plant(s, i, crop, now)
  })
  return s
}

export interface OfferResult {
  state: PondState
  reaction: Reaction | null
  joined?: Resident
}

/** Offer a visitor a treat. Their favourite wins them over; liked treats build trust. */
export function offer(prev: PondState, crop: CropId, now: number): OfferResult {
  const v = prev.visitor
  if (!v || countOf(prev, crop) < 1) return { state: prev, reaction: null }
  const s = clone(prev)
  spend(s, { [crop]: 1 })
  const reaction = reactionTo(v.species, crop)
  note(s, v.species).tried[crop] = reaction
  const visitor = s.visitor!
  visitor.trust += reaction === 'love' ? TRUST_TO_JOIN : reaction === 'like' ? 1 : 0
  if (visitor.trust < TRUST_TO_JOIN) return { state: s, reaction }

  const def = speciesById[visitor.species]
  const joined: Resident = {
    id: s.nextId++,
    species: visitor.species,
    name: visitor.name,
    personality: visitor.personality,
    bond: reaction === 'love' ? 1 : 0,
    joinedAt: now,
    lastPet: 0,
    lastFed: now,
  }
  s.residents.push(joined)
  s.visitor = null
  withRng(s, (rng) => (s.nextVisitorAt = now + visitorGap(s, rng)))
  const text = `${joined.name} the ${def.name.toLowerCase()} moved in!`
  event(s, now, { kind: 'joined', emoji: def.emoji, text, species: [visitor.species] })
  remember(s, now, def.emoji, text)
  milestone(s, now, 'firstfriend', '🤗', `First friend: ${joined.name} the ${def.name.toLowerCase()}.`)
  settle(s, now)
  return { state: s, reaction, joined }
}

export interface CareResult {
  state: PondState
  reaction?: Reaction
  /** True when this bit of care brought them closer (not on cooldown). */
  closer: boolean
  cheered?: boolean
}

/** Share a treat with a resident. */
export function feed(prev: PondState, residentId: number, crop: CropId, now: number): CareResult {
  const r0 = residentById(prev, residentId)
  if (!r0 || countOf(prev, crop) < 1) return { state: prev, closer: false }
  const s = clone(prev)
  const r = residentById(s, residentId)!
  spend(s, { [crop]: 1 })
  const reaction = reactionTo(r.species, crop)
  note(s, r.species).tried[crop] = reaction
  const closer = now - r.lastFed >= FEED_COOLDOWN && reaction !== 'meh'
  if (closer) {
    r.lastFed = now
    bondUp(s, r, reaction === 'love' ? 2 : 1, now)
  }
  return { state: s, reaction, closer }
}

/** A brush or a scratch behind the ears. Always welcome; cheers up the grumpy. */
export function pet(prev: PondState, residentId: number, now: number): CareResult {
  const r0 = residentById(prev, residentId)
  if (!r0) return { state: prev, closer: false }
  const s = clone(prev)
  const r = residentById(s, residentId)!
  const closer = now - r.lastPet >= PET_COOLDOWN
  const cheered = !!r.grumpy
  r.grumpy = false
  if (closer) r.lastPet = now
  bondUp(s, r, (closer ? 1 : 0) + (cheered ? 1 : 0), now)
  const w = s.wishes.find((x) => x.residentId === r.id && x.kind === 'pet')
  if (w) completeWish(s, w, now)
  return { state: s, closer, cheered }
}

/** Hand over the treats a resident wished for. */
export function grantWish(prev: PondState, wishId: number, now: number): PondState {
  const w = prev.wishes.find((x) => x.id === wishId)
  if (!w || w.kind !== 'treat' || countOf(prev, w.crop!) < (w.count ?? 1)) return prev
  const s = clone(prev)
  spend(s, { [w.crop!]: w.count ?? 1 })
  completeWish(s, s.wishes.find((x) => x.id === wishId)!, now)
  return s
}

export function build(prev: PondState, decor: DecorId, now: number): PondState {
  const d = decorById[decor]
  if (!d || prev.decor[decor] || d.biome >= prev.biomes || !canAfford(prev, d.cost)) return prev
  const s = clone(prev)
  spend(s, d.cost)
  s.decor[decor] = { broken: false }
  remember(s, now, d.emoji, `Built the ${d.name.toLowerCase()}.`)
  // A decoration someone has been waiting for brings them by soon.
  if (!s.visitor && GUESTS.some((g) => g.needs === decor && !hasSpecies(s, g.id)))
    s.nextVisitorAt = Math.min(s.nextVisitorAt, now + 30_000)
  settle(s, now)
  return s
}

export function fix(prev: PondState, decor: DecorId, now: number): PondState {
  if (!prev.decor[decor]?.broken) return prev
  const s = clone(prev)
  s.decor[decor]!.broken = false
  settle(s, now)
  return s
}

export interface FindResult {
  state: PondState
  found: Gift | null
}

/** Paddle around the pond and see what turns up. */
export function paddle(prev: PondState, now: number): FindResult {
  if (now - prev.lastPaddle < PADDLE_COOLDOWN) return { state: prev, found: null }
  const s = clone(prev)
  s.lastPaddle = now
  const found = withRng(s, (rng) => giveGift(s, rng))
  if (found.item) remember(s, now, itemById[found.item].emoji, `Found while paddling: ${itemById[found.item].name.toLowerCase()}.`)
  return { state: s, found }
}

export const springOpen = (s: PondState) => s.biomes >= 4

/** Everyone into the hot spring. */
export function soak(prev: PondState, now: number): PondState {
  if (!springOpen(prev) || now - prev.lastSoak < SOAK_COOLDOWN) return prev
  const s = clone(prev)
  s.lastSoak = now
  for (const r of herd(s)) bondUp(s, r, 1, now)
  const yuzu = countOf(s, 'yuzu') > 0
  if (yuzu) spend(s, { yuzu: 1 })
  remember(s, now, '♨️', yuzu ? 'A long hot-spring soak, with a yuzu bobbing along.' : 'A long, steamy hot-spring soak.')
  return s
}

/** Lie back and look up. Gives a fact and a quiet memory. */
export function stargaze(prev: PondState, now: number): { state: PondState; fact: string | null } {
  if (now - prev.lastStargaze < STARGAZE_COOLDOWN) return { state: prev, fact: null }
  const s = clone(prev)
  s.lastStargaze = now
  const fact = withRng(s, (rng) => pick(FACTS, rng))
  const names = herd(s).map((r) => r.name)
  remember(s, now, '🌌', `Stargazing with ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and the rest' : ''}.`)
  return { state: s, fact }
}

export function rename(prev: PondState, residentId: number, name: string): PondState {
  const clean = name.trim().slice(0, 18)
  if (!clean || !residentById(prev, residentId)) return prev
  const s = clone(prev)
  residentById(s, residentId)!.name = clean
  return s
}

export function dismissEvents(prev: PondState, upTo?: number): PondState {
  if (!prev.events.length) return prev
  const s = clone(prev)
  s.events = upTo === undefined ? [] : s.events.filter((e) => e.id > upTo)
  return s
}

export function setFrequency(prev: PondState, frequency: Frequency): PondState {
  const s = clone(prev)
  s.settings.frequency = frequency
  return s
}

// ── For the screens ─────────────────────────────────────────────────────

export const cooldownLeft = (last: number, cooldown: number, now: number) => Math.max(0, last + cooldown - now)

/** Pairs worth hinting at: not yet discovered, but one side already lives here. */
export const pairClues = (s: PondState) =>
  PAIRS.filter((p) => !s.mutualisms.includes(p.id) && (hasSpecies(s, p.a) || hasSpecies(s, p.b)))

/** The next area and how many more friends it needs. */
export function nextBiome(s: PondState) {
  if (s.biomes >= BIOMES.length) return null
  const b = BIOMES[s.biomes]
  return { ...b, index: s.biomes, more: Math.max(0, b.friends - friendsCount(s)) }
}

export const daysOfPondLife = (s: PondState, now: number) => Math.floor((now - s.createdAt) / DAY) + 1
