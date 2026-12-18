// Capital bot: utility-based heuristic driven by a persona's traits (shared_game_architecture.md §5.3).
// Pure and deterministic for a given state, so it runs identically on-device and in Cloud Functions.
// Uses only public information plus the bot's own holdings (in Capital everything is public anyway).

import { PERSONAS, type Traits } from '../personas'
import { botOdds, botQuality, puzzleSkill, type Difficulty, type Quality } from '../puzzles'
import { createRng, deriveSeed, type Rng } from '../rng'
import { DEFAULT_SETTINGS, TUNING } from './config'
import {
  actingPlayer,
  buyoutPrice,
  dealPuzzle,
  hostileStakePct,
  takeoverOutcome,
  companyValue,
  findOwner,
  holdingValue,
  netWorth,
  insurancePremium,
  ipoCandidates,
  ipoFloatFor,
  lapsToPlan,
  lawsuitDamages,
  suitTargets,
  loanRoom,
  ownerShare,
  sectorCount,
  salePrice,
  playerById,
  stakesOf,
  legalActions,
  tipoffTargets,
  type Owned,
} from './engine'
import type { Action, Company, GameState, Holding, Player, TakeoverOutcome } from './types'

// Rough per-lap landing rates on the default board (6 rolls/lap × share of squares).
// Measured on the classic board; other boards scale by how many of each square they have.
const LANDINGS_PER_LAP_CLASSIC = { income: 1.7, tax: 1.4, crime: 0.85 }
const landings = (s: GameState, kind: 'income' | 'tax' | 'crime') =>
  (LANDINGS_PER_LAP_CLASSIC[kind] * s.settings.squares[kind]) / DEFAULT_SETTINGS.squares[kind]

export function chooseBotAction(s: GameState): Action {
  const p = actingPlayer(s)
  const traits = PERSONAS[p.persona ?? 'lion'].traits
  // Deterministic per decision, independent of the game's own random streams.
  const rng = createRng(deriveSeed(s.seed, `bot:${s.events.length}`))
  const phase = s.phase

  switch (phase.kind) {
    case 'awaitRoll':
      return chooseBanking(s, p, traits) ?? { type: 'roll' }
    case 'buyDecision': {
      const c = s.companies[phase.companyId]
      const wantsIt = p.cash >= c.price && buyScore(s, p, c, traits) + noise(rng, 0.15) > 0.25
      if (!wantsIt) return { type: 'decline' }
      // Cautious personas insure risky buys on the spot.
      const insure = c.risk === 3 ? traits.defensiveness > 0.45 : c.risk === 2 && traits.defensiveness > 0.8
      const reserve = 150 + 700 * traits.defensiveness
      const premium = Math.round(c.price * TUNING.insurancePremium)
      return insure && p.cash - c.price - premium > reserve ? { type: 'buy', insure: true } : { type: 'buy' }
    }
    case 'lawsuit':
      return chooseSuit(s, p, traits, rng)
    case 'lawsuitDefense': {
      // Settle (certain cost) vs. court (lose: pay double; win: collect fees), penalised by risk aversion.
      const { damages, winChance } = phase
      const fees = damages * TUNING.lawsuitFees
      const loss = damages * TUNING.lawsuitLossMult
      const courtMean = (1 - winChance) * loss - winChance * fees
      const spread = Math.sqrt(winChance * (1 - winChance)) * (loss + fees)
      const court = courtMean + (1 - traits.riskTolerance) * 0.8 * spread
      return court * (1 + noise(rng, 0.15)) < damages ? { type: 'fightSuit' } : { type: 'settle' }
    }
    case 'stakeOffer': {
      const { holding } = findOwner(s, phase.companyId)!
      const score = buyScore(s, p, s.companies[phase.companyId], traits, {
        price: phase.price,
        share: phase.pct,
        from: holding.value,
        stake: true,
      })
      if (score + noise(rng, 0.15) <= 0.2) return { type: 'pass' }
      // Haggle if the expected discount beats the chance the founders walk away.
      const { difficulty } = dealPuzzle(s, phase.companyId)
      const o = botOdds(difficulty, puzzleSkill(traits))
      const saved = phase.price * (o.crit * TUNING.negotiate.crit + o.ok * TUNING.negotiate.ok)
      const lost = o.miss * phase.price * Math.max(0.05, score)
      return saved - lost + noise(rng, 0.05) * phase.price > 0 && rng.next() < 0.4 + traits.guile * 0.5
        ? { type: 'negotiate' }
        : { type: 'buyStake' }
    }
    case 'negotiation':
      return { type: 'negotiatePlay', quality: botQuality(rng, phase.difficulty, puzzleSkill(traits)) }
    case 'hostileChoice':
      return chooseHostile(s, p, traits, rng)
    case 'takeover': {
      // Raider and owner play back to back with no event between: give each their own draw.
      const own = createRng(deriveSeed(s.seed, `bot:${s.events.length}:takeover:${p.id}`))
      return { type: 'takeoverPlay', quality: botQuality(own, phase.difficulty, puzzleSkill(traits)) }
    }
    case 'takeoverOver':
      return { type: 'ack' }
    case 'exchange':
      return (
        chooseIpo(s, p, traits, rng) ??
        chooseExchangeSale(s, p, traits, rng) ??
        (phase.traded ? { type: 'pass' } : chooseBid(s, p, traits, rng))
      )
    case 'buyoutResponse':
      return chooseBidResponse(s, p, traits, rng)
    case 'tipoff':
      return chooseTipoff(s, p, traits, rng)
    case 'crimeDecision':
      return chooseCrimeResponse(s, p, traits, rng)
    case 'liquidate':
      return chooseSale(s, p)
    case 'gameOver':
      throw new Error('game is over')
  }
}

interface Deal {
  /** What it costs (default: list price). */
  price?: number
  /** Fraction of the company acquired (default: all). */
  share?: number
  /** The company's current market value (default: list price). */
  from?: number
  /** A minority stake: no lap bonus, no say in crime cases. */
  stake?: boolean
}

/** Expected return on buying, adjusted by personality. > ~0.25 means "buy". */
export function buyScore(s: GameState, p: Player, c: Company, traits: Traits, deal: Deal = {}): number {
  const price = deal.price ?? c.price
  const own = deal.share ?? 1
  const remaining = Math.max(0.5, lapsToPlan(s, p) - p.laps - 0.5)
  // A company only gets picked by the owner's Income/Tax/Crime cards when the owner lands there.
  const pickShare = deal.stake ? 1 / 3 : 1 / (p.holdings.length + 1)
  const base = deal.from ?? c.price

  const endValue = companyValue(c, remaining, base) * TUNING.riskDiscount[c.risk] * own
  const lapGain = deal.stake ? 0 : (TUNING.lapBonus.perCompany + TUNING.lapBonus.perGrowthPoint * c.growth) * remaining
  const income =
    base * TUNING.incomeYield * (1 + (TUNING.growthRate[c.growth] * remaining) / 2) * landings(s, 'income') * remaining * pickShare * own
  const tax = c.price * TUNING.taxRate * TUNING.taxRiskMult[c.risk] * landings(s, 'tax') * remaining * pickShare * own
  const crime = c.price * TUNING.crimeRate * 1.2 * landings(s, 'crime') * remaining * pickShare * own * (c.risk / 2)
  const roi = (endValue + lapGain + income - tax - crime - price) / price

  // Long-horizon thinkers value compounding; rushers want companies early.
  const horizon = traits.economicFocus * 0.6
  const rush = p.laps < 2 ? traits.aggression * 0.3 : 0
  const riskAversion = (1 - traits.riskTolerance) * (c.risk - 1) * 0.2
  const reserve = 150 + 350 * traits.defensiveness
  const after = p.cash - price
  const shortfall = after < reserve ? ((reserve - after) / reserve) * (0.4 + traits.defensiveness) : 0

  // Collectors chase sector sets (income bonus); only for whole companies.
  const set = deal.stake ? 0 : Math.min(2, sectorCount(p, s, c.sector)) * 0.12 * (0.5 + traits.economicFocus)

  return roi * (0.5 + horizon) + rush - riskAversion - shortfall + set
}

/**
 * Before rolling: insure risky companies (cautious personas), borrow to expand early (bold ones),
 * and pay debt down once there's spare cash. Each call returns at most one step.
 */
function chooseBanking(s: GameState, p: Player, traits: Traits): Action | null {
  const reserve = 150 + 700 * traits.defensiveness
  const legal = new Set(legalActions(s).map((a) => JSON.stringify(a)))
  const ok = (a: Action) => legal.has(JSON.stringify(a))

  if (p.debt > 0 && (p.laps >= lapsToPlan(s, p) - 2 || p.cash > reserve + 600) && ok({ type: 'repay' })) return { type: 'repay' }

  for (const h of p.holdings) {
    const c = s.companies[h.companyId]
    const want = c.risk === 3 ? traits.defensiveness > 0.45 : c.risk === 2 && traits.defensiveness > 0.8
    const insure: Action = { type: 'insure', companyId: h.companyId }
    if (want && !h.insured && p.cash - insurancePremium(h) > reserve && ok(insure)) return insure
  }

  const bold = traits.aggression * 0.6 + traits.riskTolerance * 0.4
  // Borrow only before the payback window above opens (same lap count as on the classic 5-lap board).
  if (bold > 0.7 && p.laps < lapsToPlan(s, p) - 2 && p.debt === 0 && p.cash < 400 && loanRoom(s, p) >= TUNING.loanChunk) return { type: 'borrow' }
  return null
}

function chooseCrimeResponse(s: GameState, p: Player, traits: Traits, rng: Rng): Action {
  if (s.phase.kind !== 'crimeDecision') throw new Error('not a crime decision')
  const { fine, failFine, escapeChance, companyId } = s.phase
  const h = p.holdings.find((x) => x.companyId === companyId)!
  if (h.insured) return { type: 'crimePay' }
  const share = ownerShare(h)
  const aversion = (1 - traits.riskTolerance) * 0.9

  // Cost of each option (lower is better); gambling is penalised by its spread for cautious bots.
  // Investors cover their share of any fine.
  const gambleMean = (1 - escapeChance) * failFine * share
  const gambleSpread = Math.sqrt(escapeChance * (1 - escapeChance)) * failFine * share
  const forcedSale = (cost: number) => (p.cash < cost ? (cost - p.cash) * 0.3 : 0)
  const costs: [Action, number][] = [
    [{ type: 'crimePay' }, fine * share + forcedSale(fine * share)],
    [{ type: 'crimeGamble' }, gambleMean + aversion * gambleSpread + forcedSale(failFine) * (1 - escapeChance)],
    // Forfeiting loses the company outright; worth it only for weak holdings.
    [{ type: 'crimeForfeit' }, holdingValue(s, h) * share * (0.8 + traits.economicFocus * 0.4)],
  ]
  for (const entry of costs) entry[1] *= 1 + noise(rng, 0.1)
  costs.sort((a, b) => a[1] - b[1])
  return costs[0][0]
}

/** Cash in stakes first, then sell the weakest company: lowest growth, then best fit for the shortfall. */
function chooseSale(s: GameState, p: Player): Action {
  const stakes = stakesOf(s, p)
  if (stakes.length) return { type: 'sell', companyId: stakes[0].holding.companyId }
  const deficit = -p.cash
  const ranked = [...p.holdings].sort((a, b) => {
    const ca = s.companies[a.companyId]
    const cb = s.companies[b.companyId]
    if (ca.growth !== cb.growth) return ca.growth - cb.growth
    const covers = (v: number) => (v >= deficit ? 0 : 1)
    const va = holdingValue(s, a)
    const vb = holdingValue(s, b)
    return covers(va) - covers(vb) || va - vb
  })
  return { type: 'sell', companyId: ranked[0].companyId }
}

/** On the Exchange: bid for the best-value rival company, especially the leader's. */
function chooseBid(s: GameState, p: Player, traits: Traits, rng: Rng): Action {
  const leader = topRival(s, p)
  let best: { companyId: string; score: number } | null = null
  for (const a of legalActionsOfType(s, 'bid')) {
    const { owner, holding } = findOwner(s, a.companyId)!
    const c = s.companies[a.companyId]
    // Don't waste a bid the owner would obviously refuse.
    if (buyoutPrice(s, holding) < keepValue(s, owner, holding) * (0.8 + traits.guile * 0.2)) continue
    const score =
      buyScore(s, p, c, traits, { price: buyoutPrice(s, holding), share: ownerShare(holding), from: holding.value }) +
      (owner.id === leader?.id ? traits.opportunism * 0.2 : 0) +
      traits.aggression * 0.1
    if (!best || score > best.score) best = { companyId: a.companyId, score }
  }
  return best && best.score + noise(rng, 0.15) > 0.2 ? { type: 'bid', companyId: best.companyId } : { type: 'pass' }
}

/**
 * Unload a company or stake if cashing out now beats holding on, after allowing for how much
 * its value could still swing (cautious personas lock in gains; gamblers ride the risk).
 */
function chooseExchangeSale(s: GameState, p: Player, traits: Traits, rng: Rng): Action | null {
  const remaining = Math.max(0.5, lapsToPlan(s, p) - p.laps - 0.5)
  const swing = (h: Holding) =>
    (1 - traits.riskTolerance) * TUNING.volatility[s.companies[h.companyId].risk] * h.value * Math.sqrt(remaining)
  let best: { companyId: string; gain: number } | null = null
  const consider = (companyId: string, cashNow: number, keep: number) => {
    const gain = cashNow - keep * (1 + noise(rng, 0.1))
    if (gain > 0 && (!best || gain > best.gain)) best = { companyId, gain }
  }
  for (const h of p.holdings) {
    const share = ownerShare(h)
    consider(h.companyId, salePrice(s, h) * share, keepValue(s, p, h) - swing(h) * share)
  }
  for (const o of stakesOf(s, p)) {
    const c = s.companies[o.holding.companyId]
    const keep =
      (companyValue(c, remaining, o.holding.value) * TUNING.riskDiscount[c.risk] +
        o.holding.value * TUNING.incomeYield * landings(s, 'income') * remaining / 3) * o.pct
    consider(c.id, salePrice(s, o.holding, o.pct), keep - swing(o.holding) * o.pct)
  }
  return best ? { type: 'sell', companyId: (best as { companyId: string }).companyId } : null
}

/**
 * IPO when the expected repricing plus selling a float at full (undiscounted) price beats
 * the risk of a flop, weighed by how much the persona minds a gamble.
 */
function chooseIpo(s: GameState, p: Player, traits: Traits, rng: Rng): Action | null {
  let best: { companyId: string; score: number } | null = null
  for (const h of ipoCandidates(p)) {
    const c = s.companies[h.companyId]
    const float = ipoFloatFor(h)
    const mean = TUNING.ipoMean[c.risk]
    const spread = TUNING.ipoSpread[c.risk]
    // Gain: repricing on the owner's share, plus the float sold at full price instead of its discounted worth.
    const gain = h.value * (mean * ownerShare(h) + float * (1 - TUNING.riskDiscount[c.risk]))
    // Cost: giving the public a share of future income, and exposure to the swing.
    const incomeGiven = h.value * TUNING.incomeYield * landings(s, 'income') * Math.max(0.5, lapsToPlan(s, p) - p.laps) * float / Math.max(1, p.holdings.length)
    const risk = (1 - traits.riskTolerance) * spread * h.value * 1.2
    const score = (gain - incomeGiven - risk) / h.value + noise(rng, 0.05)
    if (score > 0.06 && (!best || score > best.score)) best = { companyId: h.companyId, score }
  }
  return best ? { type: 'ipo', companyId: best.companyId } : null
}

/** Sell if the offer beats what the company is likely to earn us, unless it would crown a rival. */
function chooseBidResponse(s: GameState, p: Player, traits: Traits, rng: Rng): Action {
  if (s.phase.kind !== 'buyoutResponse') throw new Error('not a bid')
  const { companyId, bidderId, price } = s.phase
  const h = p.holdings.find((x) => x.companyId === companyId)!
  const keep = keepValue(s, p, h)
  const bidder = playerById(s, bidderId)
  // Don't hand the leader a company, unless the money is too good.
  const spite = netWorth(s, bidder) > netWorth(s, p) ? 0.15 + traits.aggression * 0.25 : 0
  const greed = 0.75 + traits.economicFocus * 0.4 + spite
  // Refusing invites a hostile takeover: count what that would likely cost (or earn) us.
  const hostile = hostileValueForOwner(s, h, keep, puzzleSkill(traits), skillOf(bidder))
  const refuse = (keep + hostile * 0.6) * greed
  return price > refuse * (1 + noise(rng, 0.1)) ? { type: 'acceptBid' } : { type: 'rejectBid' }
}

/** A player's puzzle skill as a rival sees it: personas by their traits, people as average. */
const skillOf = (p: Player) => (p.persona ? puzzleSkill(PERSONAS[p.persona].traits) : 0.5)

/** Chance of each takeover result for these skills (raider plays first, owner defends). */
function takeoverOdds(difficulty: Difficulty, raider: number, owner: number): Record<TakeoverOutcome, number> {
  const a = botOdds(difficulty, raider)
  const d = botOdds(difficulty, owner)
  const out: Record<TakeoverOutcome, number> = { takeover: 0, stake: 0, defended: 0, backfire: 0 }
  for (const qa of ['crit', 'ok', 'miss'] as Quality[]) for (const qd of ['crit', 'ok', 'miss'] as Quality[]) out[takeoverOutcome(qa, qd)] += a[qa] * d[qd]
  return out
}

/** What a hostile attempt is worth to the owner on average (negative: it would likely cost them). */
function hostileValueForOwner(s: GameState, h: Holding, keep: number, ownerSkill: number, raiderSkill: number) {
  const { difficulty } = dealPuzzle(s, h.companyId)
  const o = takeoverOdds(difficulty, raiderSkill, ownerSkill)
  const fair = ownerShare(h) * h.value
  const pct = hostileStakePct(h)
  const lossFull = keep - fair
  const lossStake = (pct / Math.max(0.01, ownerShare(h))) * Math.max(0, keep - fair)
  return -o.takeover * lossFull - o.stake * lossStake + o.backfire * h.value * TUNING.hostile.breakFee
}

/** After a refused bid: go hostile when the odds favour it (aggressive personas take thinner odds). */
function chooseHostile(s: GameState, p: Player, traits: Traits, rng: Rng): Action {
  if (s.phase.kind !== 'hostileChoice') throw new Error('not a hostile choice')
  const { companyId, ownerId } = s.phase
  const owner = playerById(s, ownerId)
  const h = owner.holdings.find((x) => x.companyId === companyId)!
  const c = s.companies[companyId]
  const { difficulty } = dealPuzzle(s, companyId)
  const o = takeoverOdds(difficulty, puzzleSkill(traits), skillOf(owner))
  const fair = ownerShare(h) * h.value
  if (p.cash < fair) return { type: 'pass' }
  const worth = buyScore(s, p, c, traits, { price: fair, share: ownerShare(h), from: h.value })
  const gainFull = Math.max(0, worth) * fair
  const gainStake = Math.max(0, worth) * hostileStakePct(h) * h.value
  const ev =
    o.takeover * gainFull + o.stake * gainStake - o.defended * h.value * TUNING.hostile.fee - o.backfire * h.value * TUNING.hostile.breakFee
  const nerve = (traits.aggression + traits.riskTolerance) / 2
  return ev > h.value * 0.04 * (1 - nerve) + noise(rng, 0.02) * h.value ? { type: 'goHostile' } : { type: 'pass' }
}

/** Expected value of keeping a company to the end of the game. */
function keepValue(s: GameState, p: Player, h: Holding): number {
  const c = s.companies[h.companyId]
  const remaining = Math.max(0.5, lapsToPlan(s, p) - p.laps - 0.5)
  const share = ownerShare(h)
  const pickShare = 1 / p.holdings.length
  const endValue = companyValue(c, remaining, h.value) * TUNING.riskDiscount[c.risk] * share
  const lapGain = (TUNING.lapBonus.perCompany + TUNING.lapBonus.perGrowthPoint * c.growth) * remaining
  const income = h.value * TUNING.incomeYield * landings(s, 'income') * remaining * pickShare * share
  const costs =
    c.price * (TUNING.taxRate * landings(s, 'tax') + TUNING.crimeRate * landings(s, 'crime') * (c.risk / 2)) * remaining * pickShare * share
  return endValue + lapGain + income - costs
}

/** Report the rival company that would cost them most; gentle personas often keep quiet. */
function chooseTipoff(s: GameState, p: Player, traits: Traits, rng: Rng): Action {
  const willing = traits.aggression * 0.6 + traits.opportunism * 0.4 + noise(rng, 0.15)
  if (willing < 0.3) return { type: 'pass' }
  const leader = topRival(s, p)
  const targets = tipoffTargets(s, p)
  const harm = (o: Owned) => {
    const c = s.companies[o.holding.companyId]
    return c.price * (1 - crimeEscapeEstimate(c)) * (o.owner.id === leader?.id ? 1.5 : 1)
  }
  const best = targets.reduce((a, b) => (harm(b) > harm(a) ? b : a))
  return { type: 'tipoff', companyId: best.holding.companyId }
}

/** Sue the competitor whose damages are biggest; peaceful personas often let it go. */
function chooseSuit(s: GameState, p: Player, traits: Traits, rng: Rng): Action {
  const willing = traits.aggression * 0.5 + traits.opportunism * 0.3 + traits.guile * 0.2 + noise(rng, 0.15)
  if (willing < 0.35) return { type: 'pass' }
  const leader = topRival(s, p)
  const targets = suitTargets(s, p)
  const worth = (o: Owned) => lawsuitDamages(o.holding) * (o.owner.id === leader?.id ? 1.4 : 1)
  const best = targets.reduce((a, b) => (worth(b) > worth(a) ? b : a))
  return { type: 'sue', companyId: best.holding.companyId }
}

const crimeEscapeEstimate = (c: Company) => TUNING.escapeChance[c.risk]

function topRival(s: GameState, p: Player): Player | null {
  const rivals = s.players.filter((x) => x.id !== p.id && x.status !== 'bankrupt')
  return rivals.length ? rivals.reduce((a, b) => (netWorth(s, b) > netWorth(s, a) ? b : a)) : null
}

function legalActionsOfType<T extends Action['type']>(s: GameState, type: T) {
  return legalActions(s).filter((a): a is Extract<Action, { type: T }> => a.type === type)
}

const noise = (rng: Rng, amount: number) => (rng.next() * 2 - 1) * amount
