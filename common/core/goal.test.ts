import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as captain from './captain'
import * as capital from './capital'
import { GOAL_LENGTHS, plannedLength, RACE_SAFETY } from './goal'

const cap3 = [{ name: 'A' }, { name: 'B', persona: 'fox' as const }, { name: 'C', persona: 'owl' as const }]

test('no goal keeps the map and board settings', () => {
  const t = captain.createGame({ players: cap3, seed: 1, mapId: 'ring' }).settings
  const tg = captain.settingsForGoal({ mode: 'classic', length: 'standard' }, 'ring')
  assert.equal(t.rounds, tg.rounds)
  assert.equal(t.admiralGold, tg.admiralGold)
  assert.equal(t.goal, undefined)
  const c = capital.createGame({ players: cap3, seed: 1, board: 'grand' }).settings
  const g = capital.settingsForGoal({ mode: 'classic', length: 'standard' }, 'grand')
  assert.equal(c.lapCap, g.lapCap)
  assert.equal(c.zillionaireNetWorth, g.zillionaireNetWorth)
})

test('fixed length turns the early win off; race keeps it with a long safety limit', () => {
  for (const length of GOAL_LENGTHS) {
    const fixed = captain.settingsForGoal({ mode: 'rounds', length })
    const race = captain.settingsForGoal({ mode: 'race', length })
    assert.equal(fixed.admiralGold, null)
    assert.ok(race.admiralGold! > 0)
    assert.equal(race.rounds, fixed.rounds * RACE_SAFETY)
    assert.equal(plannedLength(race.rounds, { mode: 'race', length }), fixed.rounds)
    assert.equal(capital.settingsForGoal({ mode: 'rounds', length }).zillionaireNetWorth, null)
  }
})

test('longer goals mean more rounds and bigger targets', () => {
  for (const mode of ['classic', 'race'] as const) {
    const t = GOAL_LENGTHS.map((length) => captain.settingsForGoal({ mode, length }))
    const z = GOAL_LENGTHS.map((length) => capital.settingsForGoal({ mode, length }))
    for (let i = 1; i < t.length; i++) {
      assert.ok(t[i].rounds > t[i - 1].rounds && t[i].admiralGold! > t[i - 1].admiralGold!)
      assert.ok(z[i].lapCap > z[i - 1].lapCap && z[i].zillionaireNetWorth! > z[i - 1].zillionaireNetWorth!)
    }
  }
})

test('a fixed-length Captain game never ends on gold', () => {
  for (let seed = 0; seed < 5; seed++) {
    let s = captain.createGame({ players: cap3.map((p, i) => ({ ...p, persona: (['fox', 'owl', 'lion'] as const)[i] })), seed, goal: { mode: 'rounds', length: 'short' } })
    while (s.phase.kind !== 'gameOver') s = captain.applyAction(s, captain.chooseBotAction(s))
    assert.equal(s.phase.reason, 'rounds')
  }
})
