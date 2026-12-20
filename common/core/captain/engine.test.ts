import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chooseBotAction } from './bot'
import { CARDS, MAPS, TUNING } from './config'
import {
  actingPlayer,
  applyAction,
  createGame,
  distance,
  exchangeOutcome,
  legalActions,
  hintsAffordable,
  netWorth,
  nextHop,
  stepFromA,
} from './engine'
import {
  flagsQuality,
  fuseSolved,
  fuseTrace,
  gradeSolve,
  makeFlags,
  makeGunner,
  gunnerHit,
  gunnerQuality,
  gunnerSight,
  makePairs,
  pairsQuality,
  makeFuse,
  makeReef,
  fuseHint,
  reefHint,
  openings,
  reefPar,
  slide,
  type Dir,
  type FusePuzzle,
} from '../puzzles'
import type { Difficulty, GameState } from './types'

const bots = () => [
  { name: 'Fox', persona: 'fox' as const },
  { name: 'Tiger', persona: 'tiger' as const },
  { name: 'Owl', persona: 'owl' as const },
]

function playOut(seed: number, onState?: (s: GameState) => void): GameState {
  // Cycle through every chart.
  let s = createGame({ players: bots(), seed, mapId: MAPS[seed % MAPS.length].id })
  for (let i = 0; i < 6000 && s.phase.kind !== 'gameOver'; i++) {
    s = applyAction(s, chooseBotAction(s))
    onState?.(s)
  }
  return s
}

// ─── Map ───────────────────────────────────────────────────────────────────────
test('every map is well formed', () => {
  for (const m of MAPS) {
    const ids = new Set(m.ports.map((p) => p.id))
    assert.equal(ids.size, m.ports.length, m.id)
    for (const p of m.ports) assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, `${m.id}/${p.id}`)
    const seen = new Set<string>()
    for (const [a, b] of m.routes) {
      assert.ok(ids.has(a) && ids.has(b) && a !== b, `${m.id} ${a}-${b}`)
      const key = [a, b].sort().join('|')
      assert.ok(!seen.has(key), `${m.id} duplicate ${key}`)
      seen.add(key)
    }
    for (const n of [2, 3, 4]) {
      assert.equal(m.starts[n].length, n, `${m.id} starts ${n}`)
      assert.equal(new Set(m.starts[n]).size, n)
      for (const id of m.starts[n]) assert.ok(ids.has(id))
    }
    // Labels sit under islands: keep ports far enough apart to read.
    for (const a of m.ports)
      for (const b of m.ports)
        if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.2, `${m.id}: ${a.id} too close to ${b.id}`)
  }
})

test('on every map, every port can reach every other, and nextHop moves closer', () => {
  for (const m of MAPS) {
    const s = createGame({ players: bots(), seed: 1, mapId: m.id })
    assert.equal(s.mapId, m.id)
    for (const a of m.ports)
      for (const b of m.ports) {
        assert.ok(Number.isFinite(distance(s, a.id, b.id)), `${m.id} ${a.id}→${b.id}`)
        if (a.id === b.id) continue
        const hop = nextHop(s, a.id, b.id)!
        assert.ok(distance(s, hop, b.id) < distance(s, a.id, b.id))
      }
  }
})

// ─── Puzzles ───────────────────────────────────────────────────────────────────
/** Solve a fuse puzzle by searching rotations along the trace (tests only). */
function solveFuse(p: FusePuzzle): boolean {
  const rots = p.tiles.map((t) => t.rot)
  const tryFrom = (r: number, c: number, enter: Dir, seen: Set<number>): boolean => {
    if (r < 0 || r >= p.h || c < 0 || c >= p.w) return false
    const i = r * p.w + c
    if (seen.has(i)) return false
    for (let k = 0; k < 4; k++) {
      const rot = (rots[i] + k) % 4
      const [a, b] = openings({ kind: p.tiles[i].kind, rot })
      if (a !== enter && b !== enter) continue
      const out = (a === enter ? b : a) as Dir
      const next = new Set(seen).add(i)
      if (c === p.w - 1 && out === 1) {
        if (r === p.endRow) return true
        continue
      }
      const dr = [-1, 0, 1, 0][out]
      const dc = [0, 1, 0, -1][out]
      if (tryFrom(r + dr, c + dc, ((out + 2) % 4) as Dir, next)) return true
    }
    return false
  }
  return tryFrom(p.startRow, 0, 3, new Set())
}

test('fuse puzzles are seeded, start broken and are solvable', () => {
  for (const d of [1, 2, 3] as Difficulty[])
    for (let seed = 0; seed < 60; seed++) {
      const p = makeFuse(seed, d)
      assert.deepEqual(p, makeFuse(seed, d))
      assert.ok(!fuseSolved(p), 'starts unsolved')
      assert.ok(solveFuse(p), `fuse ${d}/${seed} unsolvable`)
    }
})

test('reef puzzles are seeded, solvable within their par range', () => {
  const ranges: Record<Difficulty, [number, number]> = { 1: [2, 3], 2: [3, 5], 3: [5, 7] }
  for (const d of [1, 2, 3] as Difficulty[])
    for (let seed = 0; seed < 60; seed++) {
      const p = makeReef(seed, d)
      assert.deepEqual(p, makeReef(seed, d))
      assert.equal(reefPar(p), p.par)
      assert.ok(p.par >= ranges[d][0] && p.par <= ranges[d][1])
      assert.ok(!p.rocks[p.start] && !p.rocks[p.goal])
    }
})

test('a reef slide stops at rocks, edges and the goal', () => {
  // 3x3, rock in the middle of the top row; goal bottom-right.
  const p = { w: 3, h: 3, rocks: [false, true, false, false, false, false, false, false, false], goal: 8 }
  assert.equal(slide(p, 0, 1), 0) // blocked by rock immediately
  assert.equal(slide(p, 3, 1), 5) // slides to the edge
  assert.equal(slide(p, 6, 1), 8) // reaches the goal
  assert.equal(slide(p, 2, 2), 8) // down the right column onto the goal
})

test('flag sequences never repeat a flag twice in a row; grading', () => {
  for (let seed = 0; seed < 100; seed++) {
    const p = makeFlags(seed, 3)
    for (let i = 1; i < p.sequence.length; i++) assert.notEqual(p.sequence[i], p.sequence[i - 1])
    assert.ok(p.sequence.every((f) => p.flags.includes(f)))
  }
  assert.equal(flagsQuality(0, true), 'crit')
  assert.equal(flagsQuality(1, true), 'ok')
  assert.equal(flagsQuality(2, true), 'miss')
  assert.equal(flagsQuality(0, false), 'miss')
  assert.equal(gradeSolve('fuse', 1, 5, true), 'crit')
  assert.equal(gradeSolve('fuse', 1, 30, true), 'ok')
  assert.equal(gradeSolve('fuse', 1, 50, true), 'miss')
  assert.equal(gradeSolve('reef', 1, 5, true, false), 'ok')
})

// ─── Duel maths ────────────────────────────────────────────────────────────────
test('puzzle quality scales cards; evasive crit dodges; burn and recoil apply', () => {
  const ok = exchangeOutcome({ cardId: 'cannon', quality: 'ok' }, { cardId: 'reinforced', quality: 'ok' }, 0, 100)
  const crit = exchangeOutcome({ cardId: 'cannon', quality: 'crit' }, { cardId: 'reinforced', quality: 'miss' }, 0, 100)
  assert.equal(ok.damage, 5 - 3)
  assert.ok(crit.damage > ok.damage)
  const dodge = exchangeOutcome({ cardId: 'broadside', quality: 'crit' }, { cardId: 'evasive', quality: 'crit' }, 2, 100)
  assert.equal(dodge.dodged, true)
  assert.equal(dodge.damage, 2, 'burn still lands')
  const fumble = exchangeOutcome({ cardId: 'cannon', quality: 'ok' }, { cardId: 'evasive', quality: 'miss' }, 0, 100)
  assert.equal(fumble.damage, 5)
  const ram = exchangeOutcome({ cardId: 'ram', quality: 'ok' }, { cardId: 'returnFire', quality: 'ok' }, 0, 100)
  assert.equal(ram.recoil, CARDS.ram.selfDamage! + CARDS.returnFire.reflect!)
  const fire = exchangeOutcome({ cardId: 'fire', quality: 'ok' }, { cardId: 'brace', quality: 'ok' }, 0, 100)
  assert.equal(fire.burn, 2)
  const board = exchangeOutcome({ cardId: 'boarding', quality: 'ok' }, { cardId: 'brace', quality: 'ok' }, 0, 500)
  assert.equal(board.stolen, 50)
})

// ─── Engine ────────────────────────────────────────────────────────────────────
test('same seed and same actions give identical games', () => {
  assert.deepEqual(playOut(7), playOut(7))
})

test('applyAction does not mutate its input; illegal actions throw', () => {
  const s = createGame({ players: bots(), seed: 3 })
  const copy = JSON.stringify(s)
  applyAction(s, chooseBotAction(s))
  assert.equal(JSON.stringify(s), copy)
  assert.throws(() => applyAction(s, { type: 'ack' }))
})

test('gunner and pairs puzzles are seeded and fair', () => {
  for (const d of [1, 2, 3] as Difficulty[])
    for (let seed = 0; seed < 50; seed++) {
      const g = makeGunner(seed, d)
      assert.deepEqual(g, makeGunner(seed, d))
      for (let i = 0; i < g.shots.length; i++) {
        const t = g.shots[i].target
        assert.ok(t - g.zone > 0 && t + g.zone < 1)
        assert.ok(gunnerHit(g, i, t))
        assert.ok(!gunnerHit(g, i, t + g.zone * 1.5))
      }
      const pr = makePairs(seed, d)
      assert.deepEqual(pr, makePairs(seed, d))
      assert.equal(pr.cards.length, pr.cols * pr.rows)
      const counts = new Map<number, number>()
      for (const c of pr.cards) counts.set(c, (counts.get(c) ?? 0) + 1)
      for (const n of counts.values()) assert.equal(n, 2)
      assert.equal(pairsQuality(pr, pr.critMisses, true), 'crit')
      assert.equal(pairsQuality(pr, pr.critMisses + 1, true), 'ok')
      assert.equal(pairsQuality(pr, 0, false), 'miss')
    }
  assert.equal(gunnerSight({ target: 0.5, sweepMs: 1000 }, 500), 0.5)
  assert.equal(gunnerSight({ target: 0.5, sweepMs: 1000 }, 1500), 0.5)
  assert.equal(gunnerQuality(3, true), 'crit')
  assert.equal(gunnerQuality(2, true), 'ok')
  assert.equal(gunnerQuality(1, true), 'miss')
})

test('arriving in port ends with End turn; the course is chosen next turn', () => {
  for (let seed = 0; seed < 40; seed++) {
    let s = createGame({ players: bots(), seed })
    for (let i = 0; i < 400 && s.phase.kind !== 'gameOver'; i++) {
      if (s.phase.kind === 'port') {
        const acts = legalActions(s)
        if (s.phase.rolled) {
          assert.ok(acts.some((a) => a.type === 'endTurn'))
          assert.ok(!acts.some((a) => a.type === 'setCourse'))
          const who = s.current
          s = applyAction(s, { type: 'endTurn' })
          // The last turn of the game can end in port: then the game is simply over.
          if (s.phase.kind !== 'gameOver') assert.notEqual(s.current, who)
          continue
        }
        assert.ok(!acts.some((a) => a.type === 'endTurn'))
      }
      s = applyAction(s, chooseBotAction(s))
    }
  }
})

test('following hints solves fuse and reef boards', () => {
  for (const d of [1, 2, 3] as Difficulty[])
    for (let seed = 0; seed < 40; seed++) {
      const f = makeFuse(seed, d)
      const rots = f.tiles.map((t) => t.rot)
      for (let guard = 0; guard < 100; guard++) {
        const h = fuseHint(f, rots)
        if (!h) break
        assert.ok(h.taps >= 1 && h.taps <= 3)
        rots[h.index] += h.taps
      }
      assert.ok(fuseSolved({ ...f, tiles: f.tiles.map((t, i) => ({ ...t, rot: rots[i] })) }), `fuse ${d}/${seed}`)

      const r = makeReef(seed, d)
      let pos = r.start
      let moves = 0
      while (pos !== r.goal && moves < 50) {
        pos = slide(r, pos, reefHint(r, pos)!)
        moves++
      }
      assert.equal(pos, r.goal)
      assert.equal(moves, r.par, `reef ${d}/${seed} hints take the shortest way`)
    }
})

test('hints cost gold, and only what the captain can afford', () => {
  let s = createGame({ players: bots(), seed: 0 })
  // Find a challenge to try hints on.
  for (let seed = 0; seed < 200; seed++) {
    s = createGame({ players: bots(), seed })
    for (let i = 0; i < 400 && s.phase.kind !== 'challenge' && s.phase.kind !== 'gameOver'; i++) s = applyAction(s, chooseBotAction(s))
    if (s.phase.kind === 'challenge') break
  }
  assert.equal(s.phase.kind, 'challenge')
  const p = actingPlayer(s)
  const before = p.gold
  const after = applyAction(s, { type: 'challenge', quality: 'ok', hints: 2 })
  const without = applyAction(s, { type: 'challenge', quality: 'ok' })
  assert.equal(without.players.find((x) => x.id === p.id)!.gold - after.players.find((x) => x.id === p.id)!.gold, 2 * TUNING.hintCost)
  assert.throws(() => applyAction(s, { type: 'challenge', quality: 'ok', hints: TUNING.maxHints + 1 }))
  assert.throws(() => applyAction(s, { type: 'challenge', quality: 'ok', hints: 1.5 }))
  const broke: GameState = JSON.parse(JSON.stringify(s))
  actingPlayer(broke).gold = TUNING.hintCost - 1
  assert.equal(hintsAffordable(actingPlayer(broke)), 0)
  assert.throws(() => applyAction(broke, { type: 'challenge', quality: 'ok', hints: 1 }))
  assert.ok(before >= 2 * TUNING.hintCost)
})

test('the first turn starts in port; setting course lets you roll the same turn', () => {
  let s = createGame({ players: bots(), seed: 5 })
  assert.equal(s.phase.kind, 'port')
  const course = legalActions(s).find((a) => a.type === 'setCourse')!
  s = applyAction(s, course)
  assert.equal(s.phase.kind, 'awaitRoll')
  assert.equal(s.current, 0)
})

test('games end; invariants hold throughout', () => {
  for (let seed = 0; seed < 60; seed++) {
    const s = playOut(seed, (st) => {
      for (const p of st.players) {
        assert.ok(p.gold >= 0, 'gold never negative')
        assert.ok(p.ship.hull >= 0 && p.ship.hull <= p.ship.hullMax)
        assert.ok(p.cargo.reduce((n, c) => n + c.size, 0) <= p.ship.hold, 'hold overfilled')
        if (p.at.kind === 'sea') {
          const pos = stepFromA(st, p)!
          assert.ok(pos.step > 0 && pos.step < pos.route.length)
        }
        if (st.phase.kind !== 'duel' && st.phase.kind !== 'duelOver') assert.ok(p.ship.hull >= 1, 'sunk ships are towed')
      }
    })
    assert.equal(s.phase.kind, 'gameOver', `seed ${seed}`)
  }
})

test('bots deliver, shop, raid and take on challenges', () => {
  const kinds = new Map<string, number>()
  for (let seed = 0; seed < 80; seed++) playOut(seed).events.forEach((e) => kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + 1))
  for (const k of ['deliver', 'buy', 'raid', 'exchange', 'challenge', 'prize', 'hazard', 'repair'])
    assert.ok(kinds.get(k), `never saw ${k}`)
  assert.ok(kinds.get('plundered'), 'never plundered')
})

test('a raid runs at most three exchanges, alternating attacker then defender', () => {
  let checked = 0
  for (let seed = 0; seed < 80 && checked < 10; seed++) {
    let s = createGame({ players: bots(), seed })
    while (s.phase.kind !== 'gameOver') {
      if (s.phase.kind === 'duel') {
        const ph = s.phase
        assert.equal(actingPlayer(s).id, ph.attack ? ph.defenderId : ph.attackerId)
        assert.ok(ph.exchange <= TUNING.exchanges)
      }
      if (s.phase.kind === 'duelOver') {
        assert.ok(s.phase.history.length >= 1 && s.phase.history.length <= TUNING.exchanges)
        checked++
      }
      s = applyAction(s, chooseBotAction(s))
    }
  }
  assert.ok(checked >= 10)
})

test('net worth counts gold, half of assets and cargo, less repairs', () => {
  const s = createGame({ players: bots(), seed: 2 })
  const p = s.players[0]
  const starter = (CARDS.cannon.cost + CARDS.reinforced.cost) * TUNING.assetValue
  assert.equal(netWorth(s, p), TUNING.startGold + starter)
})
