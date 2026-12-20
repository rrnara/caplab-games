import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AWAY_EVENTS,
  BIOMES,
  DAY,
  DECOR,
  GUESTS,
  HOUR,
  MIN,
  PAIRS,
  SPECIES,
  advance,
  build,
  createPond,
  cropById,
  feed,
  harvest,
  offer,
  pet,
  plant,
  stageOf,
  speciesById,
  type PondState,
} from './index'
import { playFor } from './play'

const T0 = Date.UTC(2026, 11, 1, 9)

test('content is consistent', () => {
  for (const sp of SPECIES) {
    assert.ok(cropById[sp.favorite], `${sp.id} favourite exists`)
    assert.ok(!sp.likes.includes(sp.favorite), `${sp.id} favourite not also a like`)
    // A species' favourite must be growable by the time it can visit.
    assert.ok(cropById[sp.favorite].biome <= sp.biome, `${sp.id} favourite grows in time`)
    if (sp.needs) {
      const d = DECOR.find((x) => x.id === sp.needs)!
      assert.ok(d.biome <= sp.biome, `${sp.id} decor is buildable in time`)
      for (const c of Object.keys(d.cost)) assert.ok(cropById[c as keyof typeof cropById].biome <= d.biome, `${d.id} cost grows in time`)
    }
  }
  for (const p of PAIRS) assert.ok(speciesById[p.a] && speciesById[p.b])
  // Enough guests exist to open every area.
  for (const b of BIOMES) assert.ok(GUESTS.filter((g) => g.biome < BIOMES.indexOf(b)).length >= b.friends, `${b.name} reachable`)
})

test('new pond: two capybaras, empty plots, a duckling soon', () => {
  const s = createPond(42, T0)
  assert.equal(s.residents.length, 2)
  assert.ok(s.residents.every((r) => r.species === 'capybara'))
  assert.equal(s.plots.length, 3)
  const later = advance(s, T0 + MIN)
  assert.equal(later.visitor?.species, 'duckling')
  assert.ok(later.events.some((e) => e.kind === 'visitor'))
})

test('planting and harvesting take real time', () => {
  let s = createPond(1, T0)
  s = plant(s, 0, 'carrot', T0)
  assert.equal(harvest(s, 0, T0 + MIN), s, 'not ripe yet')
  const before = s.inventory.carrot ?? 0
  s = harvest(s, 0, T0 + 3 * MIN)
  assert.equal(s.inventory.carrot, before + cropById.carrot.yield)
  assert.equal(s.plots[0].crop, null)
  assert.equal(plant(s, 0, 'yuzu', T0), s, 'locked crops cannot be planted')
})

test('favourite treat wins a visitor over; misses are remembered, never punished', () => {
  let s = advance(createPond(7, T0), T0 + MIN)
  s = { ...s, inventory: { grass: 2, carrot: 2, melon: 1 } }
  const miss = offer(s, 'melon', T0 + MIN)
  assert.equal(miss.reaction, 'meh')
  assert.equal(miss.state.notes.duckling?.tried.melon, 'meh')
  assert.ok(miss.state.visitor, 'still here after a miss')
  const hit = offer(miss.state, 'grass', T0 + MIN)
  assert.equal(hit.reaction, 'love')
  assert.equal(hit.joined?.species, 'duckling')
  assert.equal(hit.state.visitor, null)
  assert.ok(hit.state.mutualisms.includes('capybara-duckling'), 'pair discovered on joining')
})

test('three liked treats also win a visitor over', () => {
  let s = advance(createPond(7, T0), T0 + MIN)
  s = { ...s, inventory: { carrot: 3 } }
  for (let i = 0; i < 2; i++) s = offer(s, 'carrot', T0 + MIN).state
  assert.ok(s.visitor)
  const r = offer(s, 'carrot', T0 + MIN)
  assert.equal(r.joined?.species, 'duckling')
})

test('decor draws the species that needs it', () => {
  let s = createPond(3, T0)
  s = { ...s, inventory: { grass: 10 } }
  const before = advance(s, T0 + 30 * 1000)
  s = build(before, 'log', T0 + 30 * 1000)
  assert.ok(s.decor.log)
  assert.equal(s.inventory.grass, 6)
})

test('pet and feed build bonds slowly, with cooldowns', () => {
  let s = createPond(5, T0)
  const id = s.residents[0].id
  const b0 = s.residents[0].bond
  s = pet(s, id, T0).state
  assert.equal(s.residents[0].bond, b0 + 1)
  const again = pet(s, id, T0 + MIN)
  assert.equal(again.closer, false)
  assert.equal(again.state.residents[0].bond, b0 + 1)
  s = { ...s, inventory: { melon: 2 } }
  const f = feed(s, id, 'melon', T0)
  assert.equal(f.reaction, 'love')
  assert.equal(f.state.residents[0].bond, b0 + 3)
})

test('time away is capped and only a few events greet you', () => {
  const s = createPond(9, T0)
  const back = advance(s, T0 + 30 * DAY)
  const life = back.events.filter((e) => !['visitor', 'wish', 'milestone', 'left'].includes(e.kind))
  assert.ok(life.length <= AWAY_EVENTS, `got ${life.length} life events`)
  assert.ok(back.residents.length >= 2, 'nothing is ever taken away')
})

test('bad events never remove anything the player has', () => {
  let s = createPond(11, T0)
  s = { ...s, inventory: { grass: 50, carrot: 50, melon: 50 } }
  let now = T0
  for (let i = 0; i < 400; i++) {
    const before = { residents: s.residents.length, items: Object.keys(s.items).length, decor: Object.keys(s.decor).length, grass: s.inventory.grass ?? 0 }
    now += 20 * MIN
    s = advance(s, now)
    assert.ok(s.residents.length >= before.residents)
    assert.ok(Object.keys(s.items).length >= before.items)
    assert.ok(Object.keys(s.decor).length >= before.decor)
    assert.ok((s.inventory.grass ?? 0) >= before.grass)
  }
})

test('same seed and timeline give the same pond', () => {
  const a = playFor(createPond(77, T0), T0, 600, 10).state
  const b = playFor(createPond(77, T0), T0, 600, 10).state
  assert.deepEqual(a, b)
})

test('a caring player grows the whole pond over a couple of weeks of check-ins', () => {
  // Check in every 2 hours, 8 times a day, for 14 days.
  let s: PondState = createPond(2024, T0)
  let now = T0
  for (let day = 0; day < 14; day++) {
    for (let k = 0; k < 8; k++) {
      s = playFor(s, now, 0, 1).state
      now += 2 * HOUR
    }
    now += 8 * HOUR
  }
  assert.equal(s.biomes, BIOMES.length, `opened ${s.biomes} areas`)
  assert.ok(s.residents.filter((r) => r.species !== 'capybara').length >= 10)
  assert.ok(s.mutualisms.length >= 8)
  assert.ok(s.residents.some((r) => stageOf(r.bond) >= 2))
})
