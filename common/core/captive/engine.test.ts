import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyAction, chooseBotAction, createGame, deduce, DISTRICTS, explainHunch, legalActions, makeTiles, PERSONA_IDS, spiral, TUNING, type GameState } from './index'

const bots = (n: number) => PERSONA_IDS.slice(0, n).map((id) => ({ name: id, persona: id }))
const four = (seed = 1) => createGame({ seed, players: [{ name: 'You' }, ...bots(3)] })

/** Put the game in the choose phase with tokens where we want them. */
function rolled(s: GameState, pos: Record<number, number>): GameState {
  for (const [id, p] of Object.entries(pos)) s.tokens[Number(id)].pos = p
  return applyAction(s, { type: 'roll' })
}

test('spiral covers the grid and ends in the middle', () => {
  const cells = spiral(7)
  assert.equal(cells.length, 49)
  assert.equal(new Set(cells.map((c) => c.join())).size, 49)
  assert.deepEqual(cells[48], [3, 3])
})

test('special squares: the right counts, never on a start or side by side', () => {
  for (let seed = 0; seed < 30; seed++) {
    const tiles = makeTiles(seed)
    const n = (k: string) => tiles.filter((t) => t.kind === k).length
    assert.equal(n('tram'), TUNING.tiles.tram)
    assert.equal(n('hideout'), TUNING.tiles.hideout)
    assert.equal(n('fog'), TUNING.tiles.fog)
    for (const st of TUNING.starts) assert.equal(tiles[st].kind, 'street')
    tiles.forEach((t, i) => i > 0 && t.kind !== 'street' && assert.equal(tiles[i - 1].kind, 'street'))
  }
})

test('every player gets a different secret fugitive; two decoys stay', () => {
  const s = four()
  const f = s.players.map((p) => p.fugitive)
  assert.equal(new Set(f).size, 4)
  assert.ok(f.every((x) => x >= 0 && x < 6))
})

test('same seed, same game', () => {
  const run = () => {
    let s = createGame({ seed: 7, players: bots(4) })
    while (s.phase.kind !== 'gameOver') s = applyAction(s, chooseBotAction(s))
    return s.players.map((p) => p.score)
  }
  assert.deepEqual(run(), run())
})

test('bots and random play finish matches at 2–5 players', () => {
  for (const n of [2, 3, 4, 5]) {
    let s = createGame({ seed: n, players: bots(n) })
    let guard = 0
    while (s.phase.kind !== 'gameOver') {
      const acts = legalActions(s)
      s = applyAction(s, guard % 3 ? chooseBotAction(s) : acts[guard % acts.length])
      assert.ok(++guard < 3000)
    }
    assert.equal(s.scoreLog.length, TUNING.rounds)
  }
})

test('pushing a rival’s fugitive under the Lamp scores a catch and makes them a hunter', () => {
  let s = four()
  const L = s.tiles.length
  const rival = s.players[1]
  s = rolled(s, { [rival.fugitive]: L - 1 })
  s = applyAction(s, { type: 'move', token: rival.fugitive })
  assert.equal(s.players[0].score, TUNING.points.catch)
  assert.equal(s.players[1].caught, true)
  assert.equal(s.tokens[rival.fugitive].out, true)
  assert.equal(s.tokens[rival.fugitive].ownerId, rival.id)
  assert.match(s.events.at(-1)!.text, /You score/)
})

test('a decoy under the Lamp scores nothing', () => {
  let s = four()
  const decoy = s.tokens.find((t) => !s.players.some((p) => p.fugitive === t.id))!.id
  s = rolled(s, { [decoy]: s.tiles.length - 1 })
  s = applyAction(s, { type: 'move', token: decoy })
  assert.equal(s.players[0].score, 0)
  assert.equal(s.tokens[decoy].ownerId, null)
  assert.equal(s.players[0].stats.decoys, 1)
})

test('landing on a token knocks it back', () => {
  let s = four()
  s.tiles = s.tiles.map(() => ({ kind: 'street', jump: 0 }))
  s = rolled(s, { 0: 10, 1: 30 })
  const roll = (s.phase as { roll: number }).roll
  s.tokens[1].pos = 10 + roll
  s = applyAction(s, { type: 'move', token: 0 })
  assert.equal(s.tokens[0].pos, 10 + roll)
  assert.equal(s.tokens[1].pos, 10 + roll - TUNING.bump)
})

test('the round ends at the turn cap: survivors score, then a fresh deal', () => {
  let s = four()
  s.settings.turnsEach = 1
  // Keep everyone safe: all tokens far from the Lamp.
  while (s.phase.kind !== 'roundOver') {
    s.tokens.forEach((t) => (t.pos = 0))
    s.tiles = s.tiles.map(() => ({ kind: 'street', jump: 0 }))
    s = applyAction(s, chooseBotAction(s))
  }
  assert.ok(s.players.every((p) => p.score === TUNING.points.survive))
  s = applyAction(s, { type: 'next' })
  assert.equal(s.round, 2)
  assert.equal(s.current, 1)
  assert.ok(s.tokens.every((t) => !t.out))
  // Everyone is back on a start square (shuffled: nobody always starts nearest the Lamp).
  assert.deepEqual(s.tokens.map((t) => t.pos).sort((a, b) => a - b), [...s.starts].sort((a, b) => a - b))
})

test('characters swap starting spots between nights', () => {
  const seen = new Set<number>()
  for (let seed = 0; seed < 20; seed++) {
    const s = four(seed)
    seen.add(s.tokens[5].pos)
  }
  assert.ok(seen.size >= 4, `the Mime started on only ${seen.size} squares`)
})

test('reading the table: your own token and caught ones are certain, the rest sum up', () => {
  let s = four(3)
  while (s.history.length < 12 && s.phase.kind !== 'roundOver') s = applyAction(s, chooseBotAction(s))
  const me = s.players[0]
  const h = deduce(s, me.id)
  assert.deepEqual(h[me.fugitive], { owner: { [me.id]: 1 }, decoy: 0, known: true })
  for (const x of h) {
    const sum = Object.values(x.owner).reduce((a, b) => a + b, 0) + x.decoy
    assert.ok(Math.abs(sum - 1) < 1e-9)
  }
  // Each hidden rival owns exactly one token in total.
  for (const p of s.players.slice(1).filter((p) => !p.caught)) {
    const total = h.reduce((a, x) => a + (x.known ? 0 : (x.owner[p.id] ?? 0)), 0)
    assert.ok(Math.abs(total - 1) < 1e-9)
  }
})

test('a player who keeps their own token safe is read as its owner', () => {
  // One rival, many moves: they always push everything but token 2.
  let s = createGame({ seed: 5, players: [{ name: 'A' }, { name: 'B' }] })
  s.tiles = s.tiles.map(() => ({ kind: 'street', jump: 0 }))
  for (let i = 0; i < 10; i++) {
    s = applyAction(s, { type: 'roll' })
    const ph = s.phase as Extract<GameState['phase'], { kind: 'choose' }>
    const pick = ph.options.filter((o) => o.token !== 2 && !o.caught).sort((a, b) => b.to - a.to)[0] ?? ph.options[0]
    s = applyAction(s, { type: 'move', token: pick.token })
    if (s.phase.kind === 'roundOver') break
  }
  const h = deduce(s, null)
  const b = (t: number) => h[t].owner.p1 ?? 0
  if (!s.tokens[2].out) assert.ok(b(2) > 1 / 6, `token 2 read at ${b(2).toFixed(2)}`)
  // …and the reasoning says why: at least one line pointing at a player, mostly toward "theirs".
  const why = explainHunch(s, null, 2)
  assert.ok(why.reasons.length > 0)
  assert.ok(why.reasons.reduce((a, r) => a + r.weight, 0) > 0)
  assert.ok(why.facts.some((f) => /decoys/.test(f)))
})

test('every district makes a valid board and a match bots can finish', () => {
  for (const d of DISTRICTS) {
    const tiles = makeTiles(3, d)
    assert.equal(tiles.length, d.size * d.size - 1)
    for (const st of d.starts) assert.equal(tiles[st].kind, 'street')
    for (const [k, n] of Object.entries(d.tiles)) assert.equal(tiles.filter((t) => t.kind === k).length, n, `${d.id} ${k}`)
    let s = createGame({ seed: 9, players: bots(4), district: d.id })
    assert.equal(s.district, d.id)
    assert.equal(s.settings.turnsEach, d.turnsEach)
    while (s.phase.kind !== 'gameOver') s = applyAction(s, chooseBotAction(s))
  }
})
