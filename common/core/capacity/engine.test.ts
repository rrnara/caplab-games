import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  act,
  buckets,
  CHAPTERS,
  controlLabels,
  controls,
  fillNames,
  grade,
  hintFor,
  interactive,
  LEVELS,
  playSolution,
  replay,
  solvePlan,
  startSettings,
  startSim,
  step,
  topoOrder,
} from './index'

test('levels are well formed', () => {
  const ids = new Set<string>()
  for (const lv of LEVELS) {
    assert.ok(!ids.has(lv.id), `duplicate ${lv.id}`)
    ids.add(lv.id)
    const nodeIds = new Set(lv.nodes.map((n) => n.id))
    assert.equal(nodeIds.size, lv.nodes.length, `${lv.id}: node ids unique`)
    for (const p of lv.pipes) assert.ok(nodeIds.has(p.from) && nodeIds.has(p.to), `${lv.id}: pipe ${p.id}`)
    topoOrder(lv) // throws on a loop
    for (const n of lv.nodes) {
      const outs = lv.pipes.filter((p) => p.from === n.id).length
      const ins = lv.pipes.filter((p) => p.to === n.id).length
      assert.ok(n.x >= 0 && n.x <= 6 && n.y >= 0 && n.y <= 10, `${lv.id}/${n.id} on the board`)
      if (n.kind === 'source') assert.equal(outs, 1, `${lv.id}/${n.id}`)
      if (n.kind === 'split') assert.equal(outs, 2, `${lv.id}/${n.id}`)
      if (n.kind === 'gate' || n.kind === 'join' || n.kind === 'tank') assert.equal(outs, 1, `${lv.id}/${n.id}`)
      if (n.kind === 'bucket' || n.kind === 'drain') assert.equal(outs, 0, `${lv.id}/${n.id}`)
      if (n.kind !== 'source') assert.ok(ins >= 1, `${lv.id}/${n.id} gets water`)
      if (n.kind === 'bucket') assert.ok(n.cap > n.target + n.tol)
    }
    // Live levels have something to tap; levels without planning must be live.
    if (!lv.planning) assert.ok(interactive(lv), lv.id)
    for (const id of Object.keys(lv.solution.set)) assert.ok(controls(lv).some((c) => c.id === id && !c.fixed), `${lv.id} sets ${id}`)
    for (const a of lv.solution.live) assert.ok(!fillNames(lv, a.say).includes('{'), `${lv.id}: ${a.say}`)
  }
  for (const ch of CHAPTERS) assert.equal(LEVELS.filter((l) => l.chapter === ch.id).length, 8)
})

test('every level’s written solution earns three stars, and the starting setup does not', () => {
  for (const lv of LEVELS) {
    const r = playSolution(lv, lv.solution)
    assert.equal(r.grade!.stars, 3, `${lv.id}: ${JSON.stringify(r.grade)}`)
    assert.equal(r.burst.length, 0)
    if (lv.planning) assert.ok(grade(lv, replay(lv, startSettings(lv), [])).stars < 3, `${lv.id} already solved`)
    // Replaying the recorded taps gives the same result: what rewind relies on.
    const again = replay(lv, { ...startSettings(lv), ...lv.solution.set }, r.actions, r.tick)
    assert.deepEqual(again.fill, r.fill, lv.id)
  }
})

test('plan levels have exactly one way to three stars', () => {
  for (const lv of LEVELS.filter((l) => !interactive(l))) assert.equal(solvePlan(lv).length, 1, lv.id)
})

test('closed valves hold water back; nothing is lost', () => {
  const lv = LEVELS.find((l) => l.id === '1-1')!
  const s = replay(lv, startSettings(lv), [])
  assert.equal(s.waste, 0)
  assert.equal(s.fill.b, 0)
  assert.equal(s.supply.s, 8)
})

test('a thin pipe bursts when two flows merge into it', () => {
  const lv = LEVELS.find((l) => l.id === '1-6')!
  const s = replay(lv, startSettings(lv), [])
  assert.ok(s.burst.includes('j>b'))
  const g = grade(lv, s)
  assert.ok(g.bursts > 0 && g.stars <= 1)
})

test('leaks lose their share', () => {
  const lv = LEVELS.find((l) => l.id === '2-1')!
  const s = replay(lv, { p: 4 }, []) // everything down the leaky pipe
  assert.ok(Math.abs(s.fill.a - 6) < 1e-6)
  assert.ok(Math.abs(s.waste - 2) < 1e-6)
})

test('clogs block until cleared, and a blocked branch sends its share the other way', () => {
  const lv = LEVELS.find((l) => l.id === '3-6')!
  let s = startSim(lv)
  while (s.tick * 0.05 < 2) s = step(lv, s)
  assert.ok(s.clogged.includes('p>a'))
  const before = s.fill.a
  for (let i = 0; i < 10; i++) s = step(lv, s)
  assert.equal(s.fill.a, before)
  assert.ok(s.flow['p>d'] > 2.9, 'all of it goes right')
  s = act(lv, s, { kind: 'clear', id: 'p>a' })
  s = step(lv, s)
  assert.ok(s.fill.a > before)
})

test('only live controls can be changed during a run', () => {
  const lv = LEVELS.find((l) => l.id === '2-7')!
  const s = startSim(lv)
  assert.equal(act(lv, s, { kind: 'toggle', id: 'p' }).setting.p, s.setting.p)
  assert.notEqual(act(lv, s, { kind: 'toggle', id: 'g' }).setting.g, s.setting.g)
})

test('grading: stars for precision, hints cost a star', () => {
  const lv = LEVELS.find((l) => l.id === '1-4')!
  const good = replay(lv, { p: 3 }, [])
  assert.equal(grade(lv, good).stars, 3)
  assert.equal(grade(lv, good, 1).stars, 2)
  assert.equal(grade(lv, good, 5).stars, 1)
  assert.equal(grade(lv, replay(lv, { p: 2 }, [])).stars, 0)
  for (const b of buckets(lv)) assert.ok(grade(lv, good).hits[b.id])
})

test('hints walk through the solution', () => {
  const lv = LEVELS.find((l) => l.id === '1-8')!
  const first = hintFor(lv, startSettings(lv), 0)!
  assert.ok(first.id && controlLabels(lv)[first.id])
  assert.equal(hintFor(lv, { ...startSettings(lv), ...lv.solution.set }, 0), null)
  const live = LEVELS.find((l) => l.id === '2-4')!
  assert.match(hintFor(live, startSettings(live), 0)!.text, /^Switch B when Lettuce reaches 8\.$/)
})

test('daily puzzles are seeded, solvable and not already solved', async () => {
  const { makeDaily } = await import('./daily')
  assert.deepEqual(makeDaily('2026-12-20'), makeDaily('2026-12-20'))
  const names = new Set<string>()
  for (let d = 1; d <= 30; d++) {
    const key = `2027-01-${String(d).padStart(2, '0')}`
    const lv = makeDaily(key)
    assert.equal(lv.id, `daily-${key}`)
    names.add(lv.name)
    assert.equal(playSolution(lv, lv.solution).grade!.stars, 3, key)
    assert.ok(grade(lv, replay(lv, startSettings(lv), [])).stars < 3, key)
  }
  assert.ok(names.size >= 4, 'days vary')
})
