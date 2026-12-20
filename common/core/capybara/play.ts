import { DECOR, GUESTS } from './content'
import {
  advance,
  build,
  canAfford,
  countOf,
  dismissEvents,
  grantWish,
  harvestAll,
  hasSpecies,
  MIN,
  offer,
  openCrops,
  pet,
  plant,
} from './engine'
import type { CropId, PondState } from './types'

/**
 * A simple, kind player used by tests and the pacing sim: harvests, plants
 * what is needed, builds what visitors need, works out treats by trying ones it
 * hasn't tried, grants wishes and brushes everyone.
 */
export function visit(start: PondState, now: number): PondState {
  let s = advance(start, now)
  s = harvestAll(s, now)

  // Visitor: favourite if known, else something untried, else something liked.
  for (let tries = 0; tries < 6 && s.visitor; tries++) {
    const v = s.visitor
    const tried = s.notes[v.species]?.tried ?? {}
    const have = openCrops(s).filter((c) => countOf(s, c.id) > 0)
    const love = have.find((c) => tried[c.id] === 'love')
    const fresh = have.find((c) => tried[c.id] === undefined)
    const like = have.find((c) => tried[c.id] === 'like')
    const choice = love ?? fresh ?? like
    if (!choice) break
    s = offer(s, choice.id, now).state
  }

  for (const w of s.wishes) if (w.kind === 'treat') s = grantWish(s, w.id, now)
  for (const r of s.residents) s = pet(s, r.id, now).state

  // Build anything that brings a new species, then anything else affordable.
  const wanted = DECOR.filter(
    (d) => d.biome < s.biomes && !s.decor[d.id] && GUESTS.some((g) => g.needs === d.id && !hasSpecies(s, g.id)),
  )
  for (const d of [...wanted, ...DECOR.filter((d) => d.biome < s.biomes)]) {
    if (!s.decor[d.id] && canAfford(s, d.cost)) s = build(s, d.id, now)
    if (s.decor[d.id]?.broken) s = { ...s, decor: { ...s.decor, [d.id]: { broken: false } } }
  }

  // Plant whatever we are shortest on among what's open.
  const needs = cropNeeds(s)
  s.plots.forEach((p, i) => {
    if (p.crop) return
    const crop = needs[i % needs.length]
    s = plant(s, i, crop, now)
  })
  return dismissEvents(s)
}

function cropNeeds(s: PondState): CropId[] {
  const open = openCrops(s)
  const want = new Map<CropId, number>()
  for (const d of DECOR) if (d.biome < s.biomes && !s.decor[d.id]) for (const [c, n] of Object.entries(d.cost)) want.set(c as CropId, (want.get(c as CropId) ?? 0) + (n ?? 0))
  for (const g of GUESTS) if (g.biome < s.biomes && !hasSpecies(s, g.id)) want.set(g.favorite, (want.get(g.favorite) ?? 0) + 2)
  const ranked = open
    .map((c) => ({ id: c.id, gap: (want.get(c.id) ?? 1) - countOf(s, c.id) }))
    .sort((a, b) => b.gap - a.gap)
  return ranked.map((r) => r.id)
}

/** Check in every `every` minutes for `minutes` minutes. */
export function playFor(s: PondState, start: number, minutes: number, every: number) {
  let now = start
  const timeline: { minute: number; friends: number; biomes: number }[] = []
  for (let m = 0; m <= minutes; m += every) {
    now = start + m * MIN
    s = visit(s, now)
    timeline.push({ minute: m, friends: s.residents.filter((r) => r.species !== 'capybara').length, biomes: s.biomes })
  }
  return { state: s, timeline }
}
