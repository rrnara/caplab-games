import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COUNT_OPTIONS, COUNT_ROUNDS, countHintOut, countMatches, countQuality, hexCells, makeCount, makeSpot, PUZZLE_KINDS, PUZZLE_TIMES, SPOT_COLORS, SPOT_ROUNDS, SPOT_SYMBOLS, spotQuality, type Difficulty } from './puzzles'

test('every puzzle kind has times at every difficulty', () => {
  for (const k of PUZZLE_KINDS) for (const d of [1, 2, 3] as Difficulty[]) assert.ok(PUZZLE_TIMES[k][d].limit > 0, `${k} ${d}`)
})

test('hex boards have the right number of cells', () => {
  assert.equal(hexCells(2).length, 19)
  assert.equal(hexCells(3).length, 37)
})

test('spot it: exactly one tile matches the target, with look-alikes, every round', () => {
  for (const d of [1, 2, 3] as Difficulty[]) {
    for (let seed = 1; seed <= 300; seed++) {
      const p = makeSpot(seed, d)
      assert.equal(p.rounds.length, SPOT_ROUNDS)
      for (const r of p.rounds) {
        assert.equal(r.tiles.length, p.cells.length)
        const want = r.tiles[r.target]
        const matches = r.tiles.filter((t) => t.sym === want.sym && t.col === want.col)
        assert.equal(matches.length, 1, `seed ${seed} d${d}: one exact match`)
        assert.ok(r.tiles.some((t) => t.sym === want.sym && t.col !== want.col), 'a same-symbol decoy')
        assert.ok(r.tiles.some((t) => t.col === want.col && t.sym !== want.sym), 'a same-colour decoy')
        for (const t of r.tiles) assert.ok(t.sym >= 0 && t.sym < SPOT_SYMBOLS && t.col >= 0 && t.col < SPOT_COLORS)
      }
    }
  }
})

test('spot it is seeded, gets harder, and is graded by finds', () => {
  assert.deepEqual(makeSpot(42, 2), makeSpot(42, 2))
  assert.notDeepEqual(makeSpot(42, 2), makeSpot(43, 2))
  assert.ok(makeSpot(1, 3).roundMs < makeSpot(1, 1).roundMs)
  assert.ok(makeSpot(1, 3).cells.length > makeSpot(1, 1).cells.length)
  // The round clocks (plus feedback pauses) fit inside the overall limit.
  for (const d of [1, 2, 3] as Difficulty[]) assert.ok((makeSpot(1, d).roundMs * SPOT_ROUNDS) / 1000 + 3 <= PUZZLE_TIMES.spot[d].limit)
  assert.equal(spotQuality(3, true), 'crit')
  assert.equal(spotQuality(2, true), 'ok')
  assert.equal(spotQuality(1, true), 'miss')
  assert.equal(spotQuality(3, false), 'miss')
})

test('count: the answer is the true count, one of four ascending choices, every round', () => {
  for (const d of [1, 2, 3] as Difficulty[]) {
    for (let seed = 1; seed <= 300; seed++) {
      const p = makeCount(seed, d)
      assert.equal(p.rounds.length, COUNT_ROUNDS)
      const kinds = p.rounds.map((r) => r.ask.kind)
      assert.ok(kinds.includes('sym') && kinds.includes('col'), 'an emoji and a colour question')
      if (d === 3) assert.ok(kinds.includes('both'))
      else assert.ok(!kinds.includes('both'))
      for (const r of p.rounds) {
        assert.equal(r.tiles.length, p.cells.length)
        assert.equal(r.tiles.filter((t) => countMatches(r.ask, t)).length, r.answer, `seed ${seed} d${d}`)
        assert.ok(r.answer >= 3)
        assert.equal(r.options.length, COUNT_OPTIONS)
        assert.ok(r.options.includes(r.answer))
        assert.ok(r.options.every((o, i) => o >= 1 && (i === 0 || o > r.options[i - 1])))
        const out = countHintOut(r)
        assert.equal(out.length, 2)
        assert.ok(!out.includes(r.answer))
        for (const t of r.tiles) assert.ok(t.sym >= 0 && t.sym < SPOT_SYMBOLS && t.col >= 0 && t.col < SPOT_COLORS)
      }
    }
  }
})

test('count is seeded, fits its clock, and is graded by right answers', () => {
  assert.deepEqual(makeCount(7, 3), makeCount(7, 3))
  assert.notDeepEqual(makeCount(7, 3), makeCount(8, 3))
  for (const d of [1, 2, 3] as Difficulty[]) assert.ok((makeCount(1, d).roundMs * COUNT_ROUNDS) / 1000 + 3 <= PUZZLE_TIMES.count[d].limit)
  assert.equal(countQuality(3, true), 'crit')
  assert.equal(countQuality(2, true), 'ok')
  assert.equal(countQuality(1, true), 'miss')
  assert.equal(countQuality(3, false), 'miss')
})
