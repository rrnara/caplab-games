import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMove, goalMet, solveVessels, startVessels, vesselPar, vesselStars, type VesselLevel } from './vessels'
import { VESSEL_LEVELS } from './vesselLevels'

const PARS: Record<string, number> = {
  '4-1': 6, '4-2': 7, '4-3': 8, '4-4': 8, '4-5': 10, '4-6': 11, '4-7': 12, '4-8': 13,
  '5-1': 4, '5-2': 6, '5-3': 8, '5-4': 10, '5-5': 12, '5-6': 14, '5-7': 16, '5-8': 18,
}

test('every vessel level is solvable at its par, and the solution replays', () => {
  for (const lv of VESSEL_LEVELS) {
    const path = solveVessels(lv)
    assert.ok(path, lv.id)
    assert.equal(path.length, PARS[lv.id], lv.id)
    let s = startVessels(lv)
    assert.ok(!goalMet(lv, s), lv.id)
    for (const m of path) s = applyMove(lv, s, m)!
    assert.ok(goalMet(lv, s), lv.id)
    for (const v of lv.vessels) assert.ok(s.amounts[v.id] >= 0 && s.amounts[v.id] <= v.cap, lv.id)
  }
})

test('valves level out, keep the odd unit high, and stop at the sill', () => {
  const lv: VesselLevel = {
    id: 't', chapter: 5, name: '', tip: '', pumps: [], boat: 'a', goal: { kind: 'boat', to: 'b' },
    vessels: [
      { id: 'a', kind: 'chamber', name: 'A', cap: 6, start: 5, x: 0, floor: 0 },
      { id: 'b', kind: 'chamber', name: 'B', cap: 6, start: 0, x: 1, floor: 2 },
    ],
    valves: [{ id: 'v', a: 'a', b: 'b' }],
  }
  // A's surface is 5, B is dry with its floor at 2: 1 unit fills B up to 3, then 5-... levels: A 4 / B 1 → surfaces 4 and 3.
  const s = applyMove(lv, startVessels(lv), { kind: 'valve', id: 'v' })!
  assert.equal(s.amounts.a + s.amounts.b, 5)
  assert.ok(s.amounts.a >= s.amounts.b)
  assert.equal(applyMove(lv, s, { kind: 'valve', id: 'v' }), null, 'nearly level: nothing more moves')
  // The boat can't move until the surfaces match.
  assert.equal(applyMove(lv, s, { kind: 'boat', to: 'b' }), null)
})

test('stars: par for three, near par for two, hints cost one', () => {
  const lv = VESSEL_LEVELS.find((l) => l.id === '4-2')!
  const par = vesselPar(lv)
  assert.equal(vesselStars(lv, par), 3)
  assert.equal(vesselStars(lv, par + 2), 2)
  assert.equal(vesselStars(lv, par + 20), 1)
  assert.equal(vesselStars(lv, par, 1), 2)
  assert.equal(vesselStars(lv, par, 5), 1)
})
