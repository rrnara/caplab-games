import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chooseBotAction } from './bot'
import { BOARDS, TUNING } from './config'
import { reactionFor } from './reactions'
import {
  actingPlayer,
  applyAction,
  createGame,
  legalActions,
  ipoCandidates,
  netWorth,
  ownerShare,
  stakesOf,
  takeoverOutcome,
  findOwner,
  isGuarded,
  bidTargets,
  hintsAffordable,
} from './engine'
import type { Action, GameState, Quality } from './types'

type Policy = (s: GameState, actions: Action[]) => Action

const firstLegal: Policy = (_s, actions) => actions[0]
const neverBuyAlwaysPay: Policy = (_s, actions) =>
  actions.find((a) => a.type === 'decline' || a.type === 'crimePay') ?? actions[0]

function play(s: GameState, policy: Policy, maxSteps = 5000): GameState {
  for (let i = 0; i < maxSteps && s.phase.kind !== 'gameOver'; i++) s = applyAction(s, policy(s, legalActions(s)))
  return s
}

test('board has START plus configured squares', () => {
  const s = createGame({ players: ['A'], seed: 1 })
  assert.equal(s.board.length, 22)
  assert.equal(s.board[0], 'start')
  assert.equal(s.board.filter((k) => k === 'crime').length, 3)
})

test('every board layout has START plus its squares, and bots can finish a game on it', () => {
  for (const b of BOARDS) {
    const s = createGame({ players: ['A', 'B', 'C'], seed: 3, board: b.id })
    assert.equal(s.settings.boardId, b.id)
    const total = Object.values(s.settings.squares).reduce((n, c) => n + c, 0)
    assert.equal(s.board.length, total + 1, b.id)
    for (const [kind, count] of Object.entries(s.settings.squares)) assert.equal(s.board.filter((k) => k === kind).length, count, `${b.id} ${kind}`)
    const end = play(s, (st) => chooseBotAction(st), 20000)
    assert.equal(end.phase.kind, 'gameOver', b.id)
  }
})

test('bots never stall: borrowing and repaying stop looping on short-lap boards', () => {
  // Grand Tour seeds 7 and 12 once looped borrow → repay forever.
  for (const seed of [7, 12]) {
    const s = createGame({ players: [{ name: 'T', persona: 'tiger' }, { name: 'E', persona: 'eagle' }, { name: 'B', persona: 'bear' }], seed, board: 'grand' })
    assert.equal(play(s, (st) => chooseBotAction(st), 20000).phase.kind, 'gameOver', `seed ${seed}`)
  }
})

test('square types are evenly spread with no same-type neighbours', () => {
  for (let seed = 0; seed < 500; seed++) {
    const { board } = createGame({ players: ['A'], seed, board: BOARDS[seed % BOARDS.length].id })
    const ring = board.slice(1)
    for (let i = 1; i < ring.length; i++) assert.notEqual(ring[i], ring[i - 1], `seed ${seed} at ${i}`)
    for (const kind of ['startup', 'income', 'tax', 'crime', 'exchange'] as const) {
      const idx = ring.flatMap((k, i) => (k === kind ? [i] : []))
      const gaps = idx.map((v, i) => (i ? v - idx[i - 1] : v + ring.length - idx[idx.length - 1]))
      assert.ok(Math.max(...gaps) <= Math.ceil(ring.length / idx.length) + 3, `seed ${seed} ${kind} gaps ${gaps}`)
    }
  }
})

test('same seed and same actions give identical games', () => {
  const a = play(createGame({ players: ['A', 'B'], seed: 42 }), firstLegal)
  const b = play(createGame({ players: ['A', 'B'], seed: 42 }), firstLegal)
  assert.deepEqual(a, b)
})

test('applyAction does not mutate its input', () => {
  const s = createGame({ players: ['A'], seed: 7 })
  const before = JSON.stringify(s)
  applyAction(s, { type: 'roll' })
  assert.equal(JSON.stringify(s), before)
})

test('illegal actions throw', () => {
  const s = createGame({ players: ['A'], seed: 7 })
  assert.throws(() => applyAction(s, { type: 'buy' }))
})

test('daily fairness: rolls do not depend on player decisions', () => {
  const rolls = (policy: Policy) => {
    let s = createGame({ players: ['A'], seed: 99, mode: 'daily', settings: { zillionaireNetWorth: null } })
    const out: number[] = []
    for (let i = 0; i < 400 && s.phase.kind !== 'gameOver'; i++) {
      s = applyAction(s, policy(s, legalActions(s)))
      const last = s.events.filter((e) => e.kind === 'roll').at(-1)
      if (last && out.length < s.events.filter((e) => e.kind === 'roll').length) out.push(last.amount!)
    }
    return out
  }
  const a = rolls(firstLegal)
  const b = rolls(neverBuyAlwaysPay)
  const n = Math.min(a.length, b.length)
  assert.ok(n > 10)
  assert.deepEqual(a.slice(0, n), b.slice(0, n))
})

test('games end; every player finishes or goes bankrupt', () => {
  for (let seed = 0; seed < 200; seed++) {
    const s = play(createGame({ players: ['A', 'B', 'C'], seed }), firstLegal)
    assert.equal(s.phase.kind, 'gameOver', `seed ${seed}`)
    if (s.phase.kind === 'gameOver' && s.phase.reason !== 'zillionaire') {
      for (const p of s.players) assert.notEqual(p.status, 'playing')
    }
  }
})

test('cash is never negative outside the liquidate phase', () => {
  for (let seed = 0; seed < 200; seed++) {
    let s = createGame({ players: ['A', 'B', 'C'], seed })
    while (s.phase.kind !== 'gameOver') {
      s = applyAction(s, legalActions(s)[0])
      if (s.phase.kind === 'liquidate') continue
      for (const p of s.players) if (p.status !== 'bankrupt') assert.ok(p.cash >= 0, `seed ${seed} ${p.id}`)
    }
  }
})

test('zillionaire ends the game early', () => {
  const s = play(createGame({ players: ['A'], seed: 3, settings: { zillionaireNetWorth: 1600 } }), firstLegal)
  assert.equal(s.phase.kind, 'gameOver')
  if (s.phase.kind === 'gameOver' && s.phase.reason === 'zillionaire') {
    assert.ok(netWorth(s, s.players[0]) >= 1600)
  }
})

const bots = () => [
  { name: 'Fox', persona: 'fox' as const },
  { name: 'Tiger', persona: 'tiger' as const },
  { name: 'Owl', persona: 'owl' as const },
]

/** Plays bot games and collects every state, to check the interaction rules on real play. */
function botStates(seeds: number, perGame: (states: GameState[]) => void) {
  for (let seed = 0; seed < seeds; seed++) {
    let s = createGame({ players: bots(), seed })
    const states = [s]
    for (let i = 0; i < 5000 && s.phase.kind !== 'gameOver'; i++) {
      s = applyAction(s, chooseBotAction(s))
      states.push(s)
    }
    assert.equal(s.phase.kind, 'gameOver', `seed ${seed}`)
    perGame(states)
  }
}

test('bots use every interaction: stakes, buyouts, contracts, tip-offs', () => {
  const kinds = new Set<string>()
  botStates(150, (states) => states.at(-1)!.events.forEach((e) => kinds.add(e.kind)))
  for (const k of ['stakeBought', 'stakePayout', 'bid', 'bidAccepted', 'bidRejected', 'tipoff', 'reward', 'contract', 'contractPaid', 'ipo'])
    assert.ok(kinds.has(k), `never saw ${k}`)
})

test('ownership invariants hold throughout play', () => {
  botStates(80, (states) => {
    for (const s of states) {
      const seen = new Set<string>()
      for (const p of s.players)
        for (const h of p.holdings) {
          assert.ok(!seen.has(h.companyId), 'company owned twice')
          seen.add(h.companyId)
          const outside = h.stakes.reduce((a, x) => a + x.pct, 0) + (h.float ?? 0)
          assert.ok(outside <= 0.5 + 1e-9, 'too much sold to investors')
          assert.ok(!h.stakes.some((x) => x.playerId === p.id), 'owner holds a stake in own company')
          assert.equal(new Set(h.stakes.map((x) => x.playerId)).size, h.stakes.length, 'duplicate stake')
        }
      for (const p of s.players) assert.ok(p.contracts.length <= 3)
      for (const id of seen) assert.ok(!s.decks.startup.draw.includes(id), 'owned company still for sale')
    }
  })
})

test('a stake splits income between owner and investor', () => {
  let found = false
  botStates(80, (states) => {
    for (let i = 1; i < states.length && !found; i++) {
      const fresh = states[i].events.slice(states[i - 1].events.length)
      const inc = fresh.find((e) => e.kind === 'income' && e.companyId)
      const div = fresh.find((e) => e.kind === 'stakePayout' && e.companyId === inc?.companyId)
      if (inc && div) {
        // 25% investor vs 75% owner (± rounding).
        assert.ok(Math.abs(inc.amount! - div.amount! * 3) <= 3, `${inc.amount} vs ${div.amount}`)
        found = true
      }
    }
  })
  assert.ok(found)
})

test('an accepted buyout moves the company and the money', () => {
  let found = false
  botStates(150, (states) => {
    for (let i = 1; i < states.length && !found; i++) {
      const before = states[i - 1]
      if (before.phase.kind !== 'buyoutResponse' || states[i].events.at(-1)?.kind === 'bidRejected') continue
      if (!states[i].events.some((e, k) => k >= before.events.length && e.kind === 'bidAccepted')) continue
      const { companyId, ownerId, bidderId, price } = before.phase
      const after = states[i]
      assert.equal(findOwner(after, companyId)!.owner.id, bidderId)
      const cash = (s: GameState, id: string) => s.players.find((p) => p.id === id)!.cash
      assert.equal(cash(after, bidderId), cash(before, bidderId) - price)
      assert.ok(cash(after, ownerId) >= cash(before, ownerId) + price)
      found = true
    }
  })
  assert.ok(found)
})

test('the tipped-off owner decides, off-turn, and the tipster is paid only if a fine is (or insurance pays it)', () => {
  let cases = 0
  botStates(150, (states) => {
    for (let i = 1; i < states.length; i++) {
      const before = states[i - 1]
      if (before.phase.kind !== 'crimeDecision' || !before.phase.tipsterId) continue
      assert.notEqual(before.phase.ownerId, before.players[before.current].id)
      assert.equal(actingPlayer(before).id, before.phase.ownerId)
      const fresh = states[i].events.slice(before.events.length)
      const paid = fresh.some((e) => e.kind === 'crimePaid' || e.kind === 'crimeCaught' || e.kind === 'insured')
      assert.equal(fresh.some((e) => e.kind === 'reward'), paid)
      cases++
    }
  })
  assert.ok(cases > 0)
})

test('stakes count toward the investor\'s net worth, not the owner\'s', () => {
  botStates(40, (states) => {
    const s = states.at(-1)!
    for (const p of s.players) {
      const stakes = stakesOf(s, p)
      if (stakes.length && p.status !== 'bankrupt') assert.ok(netWorth(s, p) > p.cash)
    }
  })
})

test('values move each lap: risky companies swing both ways, safe ones barely', () => {
  const moves: Record<number, number[]> = { 1: [], 2: [], 3: [] }
  botStates(60, (states) => {
    const s = states.at(-1)!
    for (const p of s.players)
      for (const h of p.holdings) {
        const risk = s.companies[h.companyId].risk
        for (let i = 1; i < h.history.length; i++) moves[risk].push(h.history[i] / h.history[i - 1] - 1)
      }
  })
  const lossRate = (xs: number[]) => xs.filter((x) => x < 0).length / xs.length
  assert.ok(lossRate(moves[3]) > 0.08, `high risk should sometimes lose (${lossRate(moves[3])})`)
  assert.ok(Math.max(...moves[3]) > 0.4, 'high risk should sometimes soar')
  // Low risk only dips when bad news hits the whole market or its sector.
  assert.ok(lossRate(moves[1]) < lossRate(moves[3]) / 2, `low risk ${lossRate(moves[1])} vs high ${lossRate(moves[3])}`)
})

test('selling on the Exchange keeps you there, and leaving after a sale draws no contract', () => {
  let checked = 0
  for (let seed = 0; seed < 60 && checked < 10; seed++) {
    let s = createGame({ players: bots(), seed })
    while (s.phase.kind !== 'gameOver') {
      const sale = legalActions(s).find((a) => a.type === 'sell')
      if (s.phase.kind === 'exchange' && !s.phase.traded && sale) {
        const seller = actingPlayer(s).id
        const contracts = actingPlayer(s).contracts.length
        const cash = actingPlayer(s).cash
        s = applyAction(s, sale)
        assert.equal(s.phase.kind, 'exchange')
        assert.ok(s.phase.kind === 'exchange' && s.phase.traded)
        assert.ok(actingPlayer(s).cash > cash)
        s = applyAction(s, { type: 'pass' })
        assert.equal(s.players.find((p) => p.id === seller)!.contracts.length, contracts, 'no contract after trading')
        checked++
        continue
      }
      s = applyAction(s, chooseBotAction(s))
    }
  }
  assert.ok(checked >= 10)
})

test('a headline breaks as the leader starts each new lap (never on the final lap)', () => {
  botStates(40, (states) => {
    const s = states.at(-1)!
    const news = s.events.filter((e) => e.kind === 'headline').length
    assert.ok(news >= 1 && news <= s.settings.lapCap - 1, `headlines ${news}`)
  })
})

test('debt counts against net worth and grows each lap; insurance pays one bill', () => {
  let s = createGame({ players: bots(), seed: 4 })
  // Play until someone owns a company and it's a fresh turn.
  while (!(s.phase.kind === 'awaitRoll' && actingPlayer(s).holdings.length)) s = applyAction(s, chooseBotAction(s))
  const me = () => actingPlayer(s)
  const before = netWorth(s, me())
  const cash = me().cash
  if (legalActions(s).some((a) => a.type === 'borrow')) {
    s = applyAction(s, { type: 'borrow' })
    assert.equal(me().debt, 250)
    assert.equal(me().cash, cash + 250)
    assert.equal(netWorth(s, me()), before, 'borrowing is net-worth neutral')
  }
  const h = me().holdings.find((x) => !x.insured)
  if (h) {
    s = applyAction(s, { type: 'insure', companyId: h.companyId })
    assert.ok(me().holdings.find((x) => x.companyId === h.companyId)!.insured)
  }
  for (const x of me().holdings.filter((x) => x.insured))
    assert.ok(!legalActions(s).some((a) => a.type === 'insure' && a.companyId === x.companyId), 'cannot insure twice')

  let claims = 0
  botStates(60, (states) => (claims += states.at(-1)!.events.filter((e) => e.kind === 'insured').length))
  assert.ok(claims > 0)
})

test('rival reactions are deterministic and come from computer players', () => {
  botStates(10, (states) => {
    const s = states.at(-1)!
    for (const e of s.events) {
      const a = reactionFor(s, e)
      assert.deepEqual(a, reactionFor(s, e))
      if (a) assert.ok(s.players.find((p) => p.id === a.playerId)?.persona)
    }
  })
})

test('lawsuits: the sued owner decides off-turn, and money moves between the two players', () => {
  let cases = 0
  botStates(150, (states) => {
    for (let i = 1; i < states.length; i++) {
      const before = states[i - 1]
      if (before.phase.kind !== 'lawsuitDefense') continue
      const { ownerId, plaintiffId, companyId } = before.phase
      assert.equal(actingPlayer(before).id, ownerId)
      // Competitors: the plaintiff owns a company in the same sector.
      const sector = before.companies[companyId].sector
      assert.ok(before.players.find((p) => p.id === plaintiffId)!.holdings.some((h) => before.companies[h.companyId].sector === sector))
      const fresh = states[i].events.slice(before.events.length)
      const net = (id: string) => fresh.filter((e) => e.playerId === id && ['settled', 'suitWon', 'suitLost'].includes(e.kind)).reduce((a, e) => a + e.amount!, 0)
      assert.equal(net(ownerId) + net(plaintiffId), 0, 'lawsuit money only changes hands')
      cases++
    }
  })
  assert.ok(cases > 0)
})

test('every lap is a quarter: each owned company reports results', () => {
  botStates(20, (states) => {
    const s = states.at(-1)!
    for (const e of s.events.filter((x) => x.kind === 'quarter')) assert.match(e.text, /^Q\d results: /)
    assert.ok(s.events.some((x) => x.kind === 'quarter'))
  })
})

test('an IPO reprices by risk, sells a float for cash, and only once', () => {
  const swings: Record<number, number[]> = { 1: [], 2: [], 3: [] }
  for (let seed = 0; seed < 400; seed++) {
    let s = createGame({ players: bots(), seed })
    while (s.phase.kind !== 'gameOver') {
      const ipo = legalActions(s).find((a) => a.type === 'ipo')
      if (s.phase.kind === 'exchange' && ipo && ipo.type === 'ipo') {
        const p = actingPlayer(s)
        const before = p.holdings.find((h) => h.companyId === ipo.companyId)!
        const cash = p.cash
        const owned = ownerShare(before)
        s = applyAction(s, ipo)
        const after = actingPlayer(s).holdings.find((h) => h.companyId === ipo.companyId)!
        assert.ok(after.float && after.float >= 0.1)
        assert.ok(ownerShare(after) >= 0.5 - 1e-9, 'owner keeps control')
        assert.ok(Math.abs(ownerShare(after) - (owned - after.float)) < 1e-9)
        assert.equal(actingPlayer(s).cash - cash, Math.round(after.value * after.float))
        assert.ok(s.phase.kind === 'exchange' && s.phase.traded)
        assert.ok(!ipoCandidates(actingPlayer(s)).some((h) => h.companyId === ipo.companyId), 'public companies cannot IPO again')
        swings[s.companies[ipo.companyId].risk].push(after.value / before.value - 1)
        continue
      }
      s = applyAction(s, chooseBotAction(s))
    }
  }
  const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs)
  for (const r of [1, 2, 3]) assert.ok(swings[r].length > 5, `few risk-${r} IPOs`)
  assert.ok(spread(swings[1]) < spread(swings[2]) && spread(swings[2]) < spread(swings[3]), 'riskier IPOs swing wider')
  assert.ok(swings[3].some((x) => x < 0), 'risky IPOs can flop')
  assert.ok(swings[1].every((x) => x >= 0), 'safe IPOs never flop')
})

/** Play bots until a phase of this kind comes up (or the game ends). */
function botsUntil(seedFrom: number, kind: GameState['phase']['kind'], tries = 300): GameState | null {
  for (let seed = seedFrom; seed < seedFrom + tries; seed++) {
    let s = createGame({ players: bots(), seed })
    while (s.phase.kind !== 'gameOver' && s.phase.kind !== kind) s = applyAction(s, chooseBotAction(s))
    if (s.phase.kind === kind) return s
  }
  return null
}

const totalCash = (s: GameState) => s.players.reduce((n, p) => n + p.cash, 0)

test('takeover results follow the grade margin', () => {
  assert.equal(takeoverOutcome('crit', 'miss'), 'takeover')
  assert.equal(takeoverOutcome('crit', 'ok'), 'stake')
  assert.equal(takeoverOutcome('ok', 'miss'), 'stake')
  assert.equal(takeoverOutcome('ok', 'ok'), 'defended')
  assert.equal(takeoverOutcome('miss', 'ok'), 'backfire')
  assert.equal(takeoverOutcome('miss', 'crit'), 'backfire')
})

test('a refused bid can turn hostile: each outcome moves the company and cash correctly', () => {
  const start = botsUntil(0, 'hostileChoice')
  assert.ok(start, 'no refused bid found')
  const ph0 = start.phase
  assert.ok(ph0.kind === 'hostileChoice')
  assert.equal(actingPlayer(start).id, ph0.bidderId)
  const cases: [Quality, Quality, string][] = [
    ['crit', 'miss', 'takeover'],
    ['ok', 'miss', 'stake'],
    ['ok', 'ok', 'defended'],
    ['miss', 'crit', 'backfire'],
  ]
  for (const [a, d, want] of cases) {
    let s: GameState = applyAction(start, { type: 'goHostile' })
    assert.equal(s.phase.kind, 'takeover')
    assert.equal(actingPlayer(s).id, ph0.bidderId, 'raider plays first')
    s = applyAction(s, { type: 'takeoverPlay', quality: a })
    assert.equal(actingPlayer(s).id, ph0.ownerId, 'then the owner defends')
    const before = s
    const value = findOwner(before, ph0.companyId)!.holding.value
    s = applyAction(s, { type: 'takeoverPlay', quality: d })
    assert.ok(s.phase.kind === 'takeoverOver')
    assert.equal(s.phase.outcome, want)
    const owner: NonNullable<ReturnType<typeof findOwner>> = findOwner(s, ph0.companyId)!
    const bidder = s.players.find((p) => p.id === ph0.bidderId)!
    if (want === 'takeover') assert.equal(owner.owner.id, ph0.bidderId)
    else {
      assert.equal(owner.owner.id, ph0.ownerId)
      assert.ok(isGuarded(s, owner.holding), 'a defended company is off the market for a while')
      assert.ok(!bidTargets(s, bidder).some((o) => o.holding.companyId === ph0.companyId))
    }
    if (want === 'stake') assert.ok(owner.holding.stakes.some((x) => x.playerId === ph0.bidderId))
    // Money only leaves the players for legal fees (paid to the bank) on a tie.
    const fee: number = want === 'defended' ? Math.round(value * TUNING.hostile.fee) : 0
    assert.equal(totalCash(before) - totalCash(s), fee)
    s = applyAction(s, { type: 'ack' })
    assert.notEqual(s.phase.kind, 'takeoverOver')
  }
  // Walking away just ends the turn.
  assert.notEqual(applyAction(start, { type: 'pass' }).phase.kind, 'takeover')
})

test('negotiating a funding round: a discount, or the founders walk', () => {
  const start = botsUntil(0, 'stakeOffer')
  assert.ok(start && start.phase.kind === 'stakeOffer')
  const { price, companyId } = start.phase
  const buyer = actingPlayer(start).id
  for (const q of ['crit', 'ok', 'miss'] as Quality[]) {
    let s = applyAction(start, { type: 'negotiate' })
    assert.equal(s.phase.kind, 'negotiation')
    const cash = actingPlayer(s).cash
    s = applyAction(s, { type: 'negotiatePlay', quality: q })
    const me = s.players.find((p) => p.id === buyer)!
    const stake = findOwner(s, companyId)!.holding.stakes.find((x) => x.playerId === buyer)
    if (q === 'miss') {
      assert.ok(!stake)
      assert.equal(me.cash, cash)
    } else {
      assert.ok(stake)
      assert.equal(cash - me.cash, Math.round(price * (1 - TUNING.negotiate[q])))
    }
  }
})

test('puzzle hints cost cash, and only what the player can afford', () => {
  const start = botsUntil(0, 'stakeOffer')!
  const s = applyAction(start, { type: 'negotiate' })
  const cash = actingPlayer(s).cash
  const paid = applyAction(s, { type: 'negotiatePlay', quality: 'miss', hints: 2 })
  assert.equal(cash - paid.players.find((p) => p.id === actingPlayer(s).id)!.cash, 2 * TUNING.hintCost)
  assert.throws(() => applyAction(s, { type: 'negotiatePlay', quality: 'ok', hints: TUNING.maxHints + 1 }))
  const broke: GameState = JSON.parse(JSON.stringify(s))
  actingPlayer(broke).cash = TUNING.hintCost - 1
  assert.equal(hintsAffordable(actingPlayer(broke)), 0)
  assert.throws(() => applyAction(broke, { type: 'negotiatePlay', quality: 'ok', hints: 1 }))
})
