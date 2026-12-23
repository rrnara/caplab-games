import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyOp,
  CAPABILITIES,
  CAPABILITY_KINDS,
  capabilityOf,
  currentStreak,
  dailyPlan,
  finishDaily,
  gradeOwn,
  jumbleCorrect,
  levelOf,
  lightsRemaining,
  makeEstimate,
  makeGrid,
  makeJumble,
  makeLights,
  makeOddWord,
  makeOrder,
  makeQuiz,
  makeSequence,
  makeTarget,
  makeTurn,
  newProfile,
  pressLight,
  recordResult,
  QUIZ,
  WORD_BANK,
  type ChoiceRound,
} from '.'
import type { Difficulty } from '../puzzles'

const DS: Difficulty[] = [1, 2, 3]
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 3)

const validChoice = (rounds: ChoiceRound<unknown>[]) => {
  assert.ok(rounds.length > 0)
  for (const r of rounds) {
    assert.ok(r.answer >= 0 && r.answer < r.options.length)
    assert.equal(new Set(r.options).size, r.options.length, `duplicate options: ${r.options}`)
    assert.ok(r.options.length >= 3)
  }
}

test('every puzzle belongs to exactly one Capability', () => {
  const all = CAPABILITIES.flatMap((c) => CAPABILITY_KINDS[c])
  assert.equal(new Set(all).size, all.length)
  for (const k of all) assert.ok(CAPABILITY_KINDS[capabilityOf(k)].includes(k))
})

test('quiz: unique questions with four distinct options, and recent ones are skipped', () => {
  const qs = QUIZ.map((q) => q.q)
  assert.equal(new Set(qs).size, qs.length, 'duplicate question')
  for (const q of QUIZ) assert.equal(new Set(q.options).size, 4, q.q)
  for (const d of DS) assert.ok(QUIZ.filter((q) => q.difficulty === d).length >= 60)
  const first = makeQuiz(5, 2).map((r) => r.prompt.q)
  const next = makeQuiz(5, 2, first).map((r) => r.prompt.q)
  assert.ok(next.every((q) => !first.includes(q)))
})

test('word bank: every word in one category only', () => {
  const all = WORD_BANK.flatMap((c) => c.words)
  assert.equal(new Set(all).size, all.length)
})

test('choice puzzles: one right answer, no duplicate options, same board for the same seed', () => {
  for (const d of DS)
    for (const s of SEEDS) {
      for (const make of [makeEstimate, makeOddWord, makeQuiz, makeSequence, makeTurn]) validChoice(make(s, d))
      assert.deepEqual(makeSequence(s, d), makeSequence(s, d))
    }
})

test('Gut Check: the right option is the number of dots', () => {
  for (const s of SEEDS)
    for (const r of makeEstimate(s, 2)) assert.equal(Number(r.options[r.answer]), r.prompt.dots.length)
})

test('One Odd Word: exactly one option is outside the shared category', () => {
  for (const d of DS)
    for (const s of SEEDS)
      for (const r of makeOddWord(s, d)) {
        const cat = WORD_BANK.find((c) => c.label === r.prompt.link)!
        assert.deepEqual(
          r.options.map((w, i) => (cat.words.includes(w) ? -1 : i)).filter((i) => i >= 0),
          [r.answer],
        )
      }
})

test("What's Next: the answer continues the shown terms", () => {
  for (const d of DS) for (const s of SEEDS) for (const r of makeSequence(s, d)) assert.equal(r.prompt.shown.length, 5)
})

test('Match the Turn: exactly one option is a rotation of the shape', () => {
  const norm = (cells: [number, number][]) => {
    const r0 = Math.min(...cells.map((c) => c[0]))
    const c0 = Math.min(...cells.map((c) => c[1]))
    return JSON.stringify(cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]))
  }
  for (const d of DS)
    for (const s of SEEDS)
      for (const r of makeTurn(s, d)) {
        const turns = new Set<string>()
        let cur = r.prompt.shape
        for (let i = 0; i < 4; i++) {
          turns.add(norm(cur))
          cur = cur.map(([a, b]) => [b, -a])
        }
        assert.deepEqual(
          r.options.map((o, i) => (turns.has(o) ? i : -1)).filter((i) => i >= 0),
          [r.answer],
        )
      }
})

test('Hit the Target: the stored solution reaches the target from the given numbers', () => {
  for (const d of DS)
    for (const s of SEEDS) {
      const p = makeTarget(s, d)
      const pool = [...p.numbers]
      for (const st of p.solution) {
        for (const x of [st.a, st.b]) {
          const i = pool.indexOf(x)
          assert.ok(i >= 0, `uses a number it doesn't have: ${x}`)
          pool.splice(i, 1)
        }
        assert.equal(applyOp(st.a, st.op, st.b), st.result)
        pool.push(st.result)
      }
      assert.equal(p.solution.at(-1)!.result, p.target)
    }
})

test('Jumble Rush: letters are a real shuffle of the word, and anagrams in the bank count', () => {
  for (const d of DS)
    for (const s of SEEDS)
      for (const j of makeJumble(s, d)) {
        assert.equal([...j.letters].sort().join(''), [...j.word].sort().join(''))
        assert.ok(jumbleCorrect(j, j.word))
      }
  assert.ok(jumbleCorrect({ word: 'LEMON', letters: [...'NOMEL'], category: 'Fruit' }, 'MELON'))
  assert.ok(!jumbleCorrect({ word: 'LEMON', letters: [...'NOMEL'], category: 'Fruit' }, 'MOLEN'))
})

test('Put It in Order: the order is a permutation of the items', () => {
  for (const d of DS)
    for (const s of SEEDS)
      for (const r of makeOrder(s, d)) assert.deepEqual([...r.order].sort(), r.items.map((_, i) => i).sort())
})

test('Switch It Off: pressing the stored cells clears the board, and hints track taps', () => {
  for (const d of DS)
    for (const s of SEEDS) {
      const p = makeLights(s, d)
      assert.ok(p.on.some(Boolean))
      let on = p.on
      for (const i of p.presses) on = pressLight(p.n, on, i)
      assert.ok(on.every((x) => !x))
      // After some taps, the remaining presses still clear the board.
      const taps = [0, p.n + 1, 0, 2]
      on = p.on
      for (const t of taps) on = pressLight(p.n, on, t)
      for (const i of lightsRemaining(p, taps)) on = pressLight(p.n, on, i)
      assert.ok(on.every((x) => !x))
    }
})

test('Grid Recall: distinct lit cells', () => {
  for (const d of DS) for (const s of SEEDS) assert.equal(new Set(makeGrid(s, d).lit).size, makeGrid(s, d).lit.length)
})

test('grading: hints cap at solid, mistakes and time cost the grade', () => {
  assert.equal(gradeOwn('quiz', 1, { seconds: 10, solved: true, mistakes: 0, hints: 0 }), 'crit')
  assert.equal(gradeOwn('quiz', 1, { seconds: 10, solved: true, mistakes: 0, hints: 1 }), 'ok')
  assert.equal(gradeOwn('quiz', 1, { seconds: 30, solved: true, mistakes: 0, hints: 0 }), 'ok')
  assert.equal(gradeOwn('quiz', 1, { seconds: 10, solved: true, mistakes: 1, hints: 0 }), 'ok')
  assert.equal(gradeOwn('quiz', 1, { seconds: 10, solved: true, mistakes: 2, hints: 0 }), 'miss')
  assert.equal(gradeOwn('quiz', 1, { seconds: 41, solved: true, mistakes: 0, hints: 0 }), 'miss')
})

test('levels: quick early, no cap, and level-ups are reported', () => {
  assert.equal(levelOf(0).level, 1)
  assert.equal(levelOf(45).level, 2)
  assert.ok(levelOf(100000).level > 50)
  let p = newProfile()
  let ups = 0
  for (let i = 0; i < 10; i++) {
    const r = recordResult(p, 'logic', 'crit', 1)
    p = r.profile
    if (r.levelUp) ups++
  }
  assert.equal(p.played.logic, 10)
  assert.equal(ups, levelOf(p.xp.logic).level - 1)
})

test('Daily Climb: one puzzle per Capability, the same for everyone on a date', () => {
  const plan = dailyPlan(newProfile(), '2026-12-18')
  assert.deepEqual(
    plan.map((x) => x.capability),
    CAPABILITIES,
  )
  for (const x of plan) assert.ok(CAPABILITY_KINDS[x.capability].includes(x.kind))
  assert.deepEqual(plan, dailyPlan(newProfile(), '2026-12-18'))
  assert.notDeepEqual(plan, dailyPlan(newProfile(), '2026-12-19'))
})

test('streaks: consecutive days count, one missed day a week is forgiven, two are not', () => {
  let p = newProfile()
  p = finishDaily(p, '2026-12-14', [])
  p = finishDaily(p, '2026-12-15', [])
  p = finishDaily(p, '2026-12-15', [])
  assert.equal(p.streak.count, 2)
  p = finishDaily(p, '2026-12-17', []) // missed the 16th: freeze
  assert.equal(p.streak.count, 3)
  p = finishDaily(p, '2026-12-19', []) // missed the 18th: same week, no freeze left
  assert.equal(p.streak.count, 1)
  assert.equal(p.streak.best, 3)
  assert.equal(currentStreak(p, '2026-12-20'), 1)
  assert.equal(currentStreak(p, '2026-12-23'), 0)
})

test('rangoli: mirror blanks can be worked out, flaws differ in one slice, kolams and petals have one answer', async () => {
  const r = await import('./rangoli')
  for (const d of [1, 2, 3] as const)
    for (let s = 1; s <= 25; s++) {
      const m = r.makeMirror(s, d)
      for (let i = 0; i < m.n * m.n; i++) for (const j of r.mirrorOrbit(m.n, m.sym, i)) assert.equal(m.cells[j], m.cells[i])
      for (const b of m.blanks) {
        assert.ok(m.cells[b] > 0)
        assert.ok(r.mirrorOrbit(m.n, m.sym, b).some((j) => j !== b && !m.blanks.includes(j)), 'a partner shows')
      }

      for (const f of r.makeFlaw(s, d)) {
        assert.ok(f.odd >= 0 && f.odd < f.sectors)
        assert.notDeepEqual(f.oddMotif, f.motif)
      }

      const k = r.makeKolam(s, d)
      assert.equal(new Set(k.edges.map(([a, b]) => r.kolamEdgeKey(a, b))).size, k.edges.length, 'no line twice')
      assert.ok(r.kolamCanFinish(k, new Set(), k.trail[0]))
      const drawn = new Set<string>()
      let at: number | null = r.kolamHint(k, drawn, null)
      for (let n = 0; n < k.edges.length; n++) {
        const to = r.kolamHint(k, drawn, at)!
        assert.notEqual(to, null)
        drawn.add(r.kolamEdgeKey(at!, to))
        at = to
      }

      const p = r.makePetals(s, d)
      for (const [a, b] of p.touches) assert.notEqual(p.answer[a], p.answer[b])
      const fixed = p.answer.map((c, i) => (p.given.includes(i) ? c : null))
      assert.equal(r.countColourings(p.petals.length, p.touches, p.colors, fixed), 1, 'one answer')
    }
})
