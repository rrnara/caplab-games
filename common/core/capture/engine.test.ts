import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRng } from '../rng'
import { hexDistance } from './board'
import { chooseBotAction } from './bot'
import { CARDS, REALMS, TUNING } from './config'
import {
  actingPlayer,
  applyAction,
  attackChance,
  rollBonus,
  capitalOf,
  createGame,
  defenseOf,
  finalScore,
  garrisonView,
  illegal,
  kingdomsHeld,
  landScore,
  legalActions,
  reachable,
  settingsForGoal,
  sureWin,
} from './engine'
import type { Action, GameState } from './types'

const three = (seed = 1) => createGame({ seed, players: [{ name: 'A' }, { name: 'B', persona: 'fox' }, { name: 'C', persona: 'bear' }] })

/** Edit a copy of a state directly (for setting up positions). */
const edit = (s: GameState, f: (s: GameState) => void): GameState => {
  const c: GameState = JSON.parse(JSON.stringify(s))
  f(c)
  return c
}

test('board: every capital looks out on the same land', () => {
  for (const n of [2, 3, 4])
    for (let seed = 1; seed <= 20; seed++) {
      const s = createGame({ seed, players: Array.from({ length: n }, (_, i) => ({ name: `P${i}` })) })
      const rings = s.players.map((p) => {
        const cap = s.cells[capitalOf(s, p.id)]
        return s.cells
          .map((c) => `${hexDistance(c, cap)}:${c.terrain}:${c.peril ?? ''}`)
          .sort()
          .join('|')
      })
      for (const r of rings) assert.equal(r, rings[0], `seed ${seed}, ${n} players`)
    }
})

test('random legal play always finishes, and the same moves give the same game', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rng = createRng(seed)
    let s = three(seed)
    const moves: Action[] = []
    for (let i = 0; i < 3000 && s.phase.kind !== 'gameOver'; i++) {
      const acts = legalActions(s)
      // Mostly end the market quickly so games move along.
      const a = s.phase.kind === 'market' && rng.next() < 0.6 ? acts[0] : acts[Math.floor(rng.next() * acts.length)]
      moves.push(a)
      s = applyAction(s, a)
    }
    assert.equal(s.phase.kind, 'gameOver')
    let r = three(seed)
    for (const a of moves) r = applyAction(r, a)
    assert.deepEqual(r, s)
  }
})

test('bots finish games at every table size', () => {
  for (const n of [2, 3, 4]) {
    let s = createGame({ seed: 9 + n, players: (['lion', 'tiger', 'owl', 'fox'] as const).slice(0, n).map((id) => ({ name: id, persona: id })) })
    for (let i = 0; i < 6000 && s.phase.kind !== 'gameOver'; i++) s = applyAction(s, chooseBotAction(s))
    assert.equal(s.phase.kind, 'gameOver')
  }
})

test('rival land slows the march; perils and capital walls block it', () => {
  const s = three(3)
  const me = s.players[0]
  const home = s.cells[me.at]
  const ring1 = (x: GameState) => x.cells.map((c, i) => ({ c, i })).filter(({ c }) => hexDistance(c, home) === 1)
  // Ring the capital with rival land: a 2 can stop on it but not cross it; a 3 crosses one square.
  const walled = edit(s, (x) => {
    for (const { c } of ring1(x)) c.owner = 'p1'
  })
  const inRing = ring1(walled).map(({ i }) => i).sort((a, b) => a - b)
  assert.deepEqual(reachable(walled, walled.players[0], 2), inRing)
  assert.ok(reachable(walled, walled.players[0], 3).some((i) => hexDistance(walled.cells[i], home) === 2))
  // Ring it with perils instead: nothing beyond them.
  const perils = edit(s, (x) => {
    for (const { c } of ring1(x)) {
      c.terrain = 'peril'
      c.peril = 'bandits'
      c.owner = null
    }
  })
  assert.deepEqual(reachable(perils, perils.players[0], 6), inRing)
})

test('garrisons stay hidden from rivals until sprung or scouted', () => {
  let s = three(4)
  const cap = capitalOf(s, 'p0')
  s = edit(s, (x) => {
    x.phase = { kind: 'market', offers: [] }
  })
  const before = s.players[0].gold
  s = applyAction(s, { type: 'garrison', cell: cap, shield: 'palisade', trap: { kind: 'pairs', difficulty: 2 } })
  const c = s.cells[cap]
  assert.equal(s.players[0].gold, before - TUNING.trapCost[2])
  assert.deepEqual(garrisonView(c, 'p0'), { present: true, shield: 'palisade', trap: { kind: 'pairs', difficulty: 2 } })
  assert.deepEqual(garrisonView(c, 'p1'), { present: true, shield: null, trap: undefined })
  assert.equal(defenseOf(s, cap), TUNING.baseDefense.kingdom + CARDS.palisade.power)
  // The event log never names the card or the trap.
  assert.ok(!s.events.some((e) => /palisade|pairs|armory/i.test(e.text)))
})

test('an unguarded weak square falls without a puzzle; a guarded one needs one', () => {
  let s = three(5)
  const target = s.cells.findIndex((c) => c.terrain === 'plain' && c.owner === null)
  s = edit(s, (x) => {
    x.cells[target].owner = 'p1'
    x.phase = { kind: 'land', cell: target, options: ['raid', 'conquer'] }
    x.players[0].at = target
  })
  assert.ok(sureWin(s, target, 'conquer', 'longsword'))
  const won = applyAction(s, { type: 'attack', mode: 'conquer', cardId: 'longsword' })
  assert.equal(won.cells[target].owner, 'p0')
  const guarded = edit(s, (x) => {
    x.cells[target].garrison = { id: 99, shield: 'gate', trap: null, revealed: false }
  })
  assert.equal(illegal(guarded, { type: 'attack', mode: 'conquer', cardId: 'longsword' }), 'needs a puzzle')
  // Iron Gate holds against a solid Longsword; the card is lost and the garrison revealed.
  const lost = applyAction(guarded, { type: 'attack', mode: 'conquer', cardId: 'longsword', quality: 'ok' })
  assert.equal(lost.cells[target].owner, 'p1')
  assert.ok(!lost.players[0].weapons.includes('longsword'))
  assert.equal(lost.cells[target].garrison?.revealed, true)
})

test('the trap, not the weapon, sets the puzzle; the grade goes on the public record', () => {
  let s = three(6)
  const target = s.cells.findIndex((c) => c.terrain === 'farm' && c.owner === null)
  s = edit(s, (x) => {
    x.cells[target].owner = 'p1'
    x.cells[target].garrison = { id: 7, shield: 'palisade', trap: { kind: 'reef', difficulty: 3 }, revealed: false }
    x.phase = { kind: 'land', cell: target, options: ['raid', 'conquer'] }
  })
  const after = applyAction(s, { type: 'attack', mode: 'raid', cardId: 'longsword', quality: 'crit' })
  assert.equal(after.phase.kind, 'attackOver')
  if (after.phase.kind !== 'attackOver') return
  assert.deepEqual(after.phase.result.puzzle, { kind: 'reef', difficulty: 3 })
  assert.equal(after.phase.result.trapped, true)
  assert.equal(after.players[0].history.reef.crit, 1)
})

test('sieges wear down a capital; taking a second capital wins', () => {
  let s = three(7)
  const cap = capitalOf(s, 'p1')
  s = edit(s, (x) => {
    x.cells[cap].fort = 5
    x.players[0].weapons.push('trebuchet')
    x.players[0].at = cap
    x.phase = { kind: 'land', cell: cap, options: ['siege'] }
  })
  const hit = applyAction(
    edit(s, (x) => {
      x.cells[cap].fort = 30
    }),
    { type: 'attack', mode: 'siege', cardId: 'trebuchet', quality: 'ok' },
  )
  assert.equal(hit.cells[cap].fort, 30 - (CARDS.trebuchet.power + CARDS.trebuchet.siege!))
  assert.equal(hit.cells[cap].owner, 'p1')
  const taken = applyAction(s, { type: 'attack', mode: 'siege', cardId: 'trebuchet', quality: 'ok' })
  assert.equal(taken.cells[cap].owner, 'p0')
  assert.equal(kingdomsHeld(taken, 'p0'), 2)
  assert.equal(taken.phase.kind, 'gameOver')
  if (taken.phase.kind === 'gameOver') assert.equal(taken.phase.reason, 'kingdoms')
})

test('fixed-length games have no early win, and the final round is averaged', () => {
  const st = settingsForGoal({ mode: 'rounds', length: 'short' })
  assert.equal(st.landTarget, null)
  assert.equal(st.kingdomWin, false)
  let s = createGame({ seed: 8, goal: { mode: 'rounds', length: 'short' }, players: (['lion', 'owl', 'fox'] as const).map((id) => ({ name: id, persona: id })) })
  for (let i = 0; i < 6000 && s.phase.kind !== 'gameOver'; i++) s = applyAction(s, chooseBotAction(s))
  assert.equal(s.phase.kind, 'gameOver')
  const last = s.scoreLog.slice(-3)
  const avg = last.reduce((t, r) => t + r[0], 0) / 3
  assert.equal(finalScore(s, 'p0'), Math.round(avg * 10) / 10)
  assert.ok(Math.abs(finalScore(s, 'p0') - landScore(s, 'p0')) <= 10)
})

test('the chronicle speaks to "You" properly', () => {
  let s = createGame({ seed: 3, players: [{ name: 'You' }, { name: 'Tigra', persona: 'tiger' }] })
  for (let i = 0; i < 4000 && s.phase.kind !== 'gameOver'; i++) s = applyAction(s, chooseBotAction(s))
  const text = s.events.map((e) => e.text).join('\n')
  assert.ok(!/You’s|You (buys|claims|rolls|collects|holds|is|marches|raids|conquers|garrisons|strengthens|sends|takes)\b/.test(text), text)
  assert.ok(/You (claim|roll|collect)\b/.test(text))
})

test('a person defends live against a computer ruler, and reads the result', () => {
  let s = createGame({ seed: 11, players: [{ name: 'You' }, { name: 'Tigra', persona: 'tiger' }] })
  const target = s.cells.findIndex((c) => c.terrain === 'farm' && c.owner === null)
  s = edit(s, (x) => {
    x.current = 1
    x.cells[target].owner = 'p0'
    x.cells[target].garrison = { id: 5, shield: 'wall', trap: null, revealed: false }
    x.players[1].at = target
    x.phase = { kind: 'land', cell: target, options: ['raid', 'conquer'] }
  })
  s = applyAction(s, { type: 'attack', mode: 'conquer', cardId: 'longsword', quality: 'crit' })
  assert.equal(s.phase.kind, 'defend')
  assert.equal(actingPlayer(s).id, 'p0')
  // A brilliant defense: Stone Wall 3 × 1.3 → 4, plus the farm's 2 (and any support) beats a 5.
  s = applyAction(s, { type: 'defend', quality: 'crit' })
  assert.equal(s.phase.kind, 'attackOver')
  if (s.phase.kind !== 'attackOver') return
  assert.equal(s.phase.result.defendQ, 'crit')
  assert.equal(s.phase.result.success, false)
  assert.equal(s.cells[target].owner, 'p0')
  assert.equal(actingPlayer(s).id, 'p0')
  s = applyAction(s, { type: 'ack' })
  assert.equal(s.phase.kind, 'market')
  assert.equal(actingPlayer(s).id, 'p1')
})

test('claims bring open plains along; the market only offers after gaining land', () => {
  let s = three(12)
  const me = s.players[0]
  s = applyAction(s, { type: 'roll' })
  if (s.phase.kind !== 'move') return
  const open = s.phase.targets.find((i) => s.cells[i].owner === null && s.cells[i].terrain !== 'peril')!
  const before = s.cells.filter((c) => c.owner === me.id).length
  s = applyAction(s, { type: 'move', cell: open })
  assert.ok(s.cells.filter((c) => c.owner === me.id).length >= before + 1)
  assert.equal(s.phase.kind, 'market')
  if (s.phase.kind === 'market') assert.ok(s.phase.offers.length > 0)
  const idle = edit(three(12), (x) => {
    x.phase = { kind: 'land', cell: 0, options: ['peril'] }
  })
  const left = applyAction(idle, { type: 'leave' })
  if (left.phase.kind === 'market') assert.equal(left.phase.offers.length, 0)
})

test('watchtowers add to rolls; the dragon prowls each round', () => {
  let s = three(13)
  const tower = s.cells.findIndex((c) => c.terrain === 'tower')
  assert.ok(tower >= 0)
  s = edit(s, (x) => {
    x.cells[tower].owner = 'p0'
  })
  assert.equal(rollBonus(s, 'p0'), TUNING.towerStep)
  const lair = s.cells.findIndex((c) => c.peril === 'dragon')
  let t = edit(s, (x) => {
    x.phase = { kind: 'market', offers: [] }
    x.current = 2
  })
  t = applyAction(t, { type: 'endTurn' })
  const moved = t.cells.findIndex((c) => c.peril === 'dragon')
  assert.ok(moved >= 0)
  assert.notEqual(moved, lair)
})

test('win chances come from public facts and the attacker’s own record', () => {
  const s = three(14)
  const target = s.cells.findIndex((c) => c.terrain === 'plain' && c.owner === null)
  const open = edit(s, (x) => {
    x.cells[target].owner = 'p1'
  })
  assert.equal(attackChance(open, open.players[0], target, 'conquer', 'longsword'), 1)
  const gated = edit(open, (x) => {
    x.cells[target].garrison = { id: 3, shield: 'gate', trap: null, revealed: true }
  })
  assert.equal(attackChance(gated, gated.players[0], target, 'conquer', 'shortbow'), 0)
  const p = attackChance(gated, gated.players[0], target, 'conquer', 'longsword')
  assert.ok(p >= 0 && p <= 1)
})

test('every realm keeps the board fair and playable', () => {
  for (const realm of REALMS) {
    for (const n of [2, 3, 4]) {
      const players = ['lion', 'tiger', 'owl', 'fox'].slice(0, n).map((p) => ({ name: p, persona: p as 'lion' }))
      let s = createGame({ seed: 21, players, realm: realm.id })
      assert.equal(s.settings.realm, realm.id)
      // Same land around every capital: terrain counts by distance from each capital match.
      const caps = s.cells.filter((c) => c.terrain === 'kingdom')
      const ring = (k: (typeof caps)[number]) => s.cells.filter((c) => hexDistance(c, k) <= 2).map((c) => c.terrain).sort().join()
      for (const k of caps) assert.equal(ring(k), ring(caps[0]), `${realm.id} ${n}`)
      assert.ok(s.cells.filter((c) => c.terrain === 'tower').length >= n * realm.towers - (realm.towers > 1 ? n : 0))
      let guard = 0
      while (s.phase.kind !== 'gameOver' && guard++ < 20000) s = applyAction(s, chooseBotAction(s))
      assert.equal(s.phase.kind, 'gameOver')
    }
  }
})
