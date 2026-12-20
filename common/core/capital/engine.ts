import { plannedLength, scaleGoal, type GameGoal, type GoalTargets } from '../goal'
import { createRng, deriveSeed, pick, pickWeighted, rollDie, seedFromString, shuffle, type Rng } from '../rng'
import { boardById, CONTRACT_CARDS, CRIME_CARDS, DEFAULT_SETTINGS, HEADLINES, INCOME_CARDS, SECTOR_PUZZLE, TAX_CARDS, TUNING } from './config'
import { QUALITY_RANK, type Difficulty, type Quality } from '../puzzles'
import { COMPANIES, FLAVOR, NO_COMPANY_TEXT, SECTORS, type FlavorEvent } from './content'
import type {
  Action,
  Company,
  Contract,
  Deck,
  EventKind,
  GameEvent,
  GameOverReason,
  GameState,
  Headline,
  Holding,
  Mode,
  Player,
  PlayerSetup,
  Sector,
  Settings,
  SquareKind,
  TakeoverOutcome,
  ValueCard,
} from './types'

// ---------------------------------------------------------------------------
// Setup

export interface NewGameOptions {
  players: PlayerSetup[]
  mode?: Mode
  /** Omit for a random game. Daily Challenge: use dailySeed(). */
  seed?: number
  settings?: Partial<Settings>
  /** Board layout id (BOARDS). Default: classic. */
  board?: string
  /** Race, fixed length or classic, and how long. Default: the board's own settings. */
  goal?: GameGoal
}

/** Same seed for everyone on a given UTC date — no server needed. */
export function dailySeed(date = new Date()): number {
  return seedFromString(`capital:${date.toISOString().slice(0, 10)}`)
}

/** Zillionaire net worth per goal length, relative to the board's own (see scaleGoal). */
const GOAL_TARGETS: GoalTargets = {
  classic: { short: 0.5, standard: 1, long: 1.9, epic: 3.5 },
  race: { short: 0.38, standard: 0.69, long: 1.38, epic: 2.56 },
}

/** Apply a chosen goal (mode and length) on top of the board's settings. */
function withGoal(base: Settings, goal?: GameGoal): Settings {
  if (!goal) return base
  const { length, target } = scaleGoal(goal, { length: base.lapCap, target: base.zillionaireNetWorth }, GOAL_TARGETS, 500)
  return { ...base, lapCap: length, zillionaireNetWorth: target, goal }
}

/**
 * Laps p should plan for. In a race the lap limit is only a safety net, so plan for the usual
 * length, but always a couple of laps ahead.
 */
export function lapsToPlan(s: GameState, p: Player): number {
  const { lapCap, goal } = s.settings
  return goal?.mode === 'race' ? Math.max(plannedLength(lapCap, goal), p.laps + 2) : lapCap
}

/** A board's settings under a goal (for describing the choice before a game starts). */
export const settingsForGoal = (goal: GameGoal, boardId?: string) =>
  withGoal({ ...DEFAULT_SETTINGS, ...boardById(boardId).settings, boardId: boardById(boardId).id }, goal)

export function createGame(opts: NewGameOptions): GameState {
  if (opts.players.length < 1 || opts.players.length > 4) throw new Error('Capital supports 1–4 players')
  const board = boardById(opts.board)
  const settings = withGoal({ ...DEFAULT_SETTINGS, ...board.settings, boardId: board.id, ...opts.settings }, opts.goal)
  const seed = (opts.seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0
  const setup = createRng(deriveSeed(seed, 'setup'))


  return {
    version: 6,
    mode: opts.mode ?? 'standard',
    seed,
    settings,
    board: buildBoard(settings, setup),
    companies: Object.fromEntries(COMPANIES.map((c) => [c.id, c])),
    players: opts.players.map((setup, i) => ({
      id: `p${i + 1}`,
      ...(typeof setup === 'string' ? { name: setup } : setup),
      cash: settings.startingCash,
      position: 0,
      laps: 0,
      holdings: [],
      contracts: [],
      debt: 0,
      status: 'playing',
    })),
    current: 0,
    turn: 1,
    phase: { kind: 'awaitRoll' },
    decks: {
      startup: { draw: shuffle(COMPANIES.map((c) => c.id), setup), discard: [] },
      income: { draw: shuffle(INCOME_CARDS, setup), discard: [] },
      tax: { draw: shuffle(TAX_CARDS, setup), discard: [] },
      crime: { draw: shuffle(CRIME_CARDS, setup), discard: [] },
      contracts: { draw: shuffle(CONTRACT_CARDS, setup), discard: [] },
      headlines: { draw: shuffle(HEADLINES, setup), discard: [] },
    },
    market: { headline: null, round: 0 },
    worthLog: [],
    rng: {
      dice: deriveSeed(seed, 'dice'),
      decks: deriveSeed(seed, 'decks'),
      events: deriveSeed(seed, 'events'),
    },
    lastRoll: null,
    events: [],
  }
}

/**
 * Spreads each square type evenly around the ring: every type gets slots roughly
 * `ring / count` apart (random phase + small jitter, so boards still vary by seed),
 * and no two neighbouring squares share a type.
 */
export function buildBoard(settings: Settings, rng: Rng): SquareKind[] {
  const counts = Object.entries(settings.squares).filter(([, c]) => c > 0) as [SquareKind, number][]
  const n = counts.reduce((sum, [, c]) => sum + c, 0)
  let best: SquareKind[] = []
  let bestClashes = Infinity
  for (let attempt = 0; attempt < 100 && bestClashes > 0; attempt++) {
    const placed: { pos: number; kind: SquareKind }[] = []
    for (const [kind, count] of counts) {
      const gap = n / count
      const phase = rng.next() * gap
      for (let k = 0; k < count; k++) placed.push({ pos: phase + k * gap + (rng.next() - 0.5) * 0.5, kind })
    }
    placed.sort((a, b) => (a.pos % n) - (b.pos % n))
    const ring = placed.map((p) => p.kind)
    // START sits between the last and first squares, so only internal neighbours can clash.
    const clashes = ring.filter((k, i) => i > 0 && k === ring[i - 1]).length
    if (clashes < bestClashes) {
      best = ring
      bestClashes = clashes
    }
  }
  return ['start', ...best]
}

// ---------------------------------------------------------------------------
// Queries

export const currentPlayer = (s: GameState): Player => s.players[s.current]

export const playerById = (s: GameState, id: string): Player => s.players.find((p) => p.id === id)!

/**
 * Who has to decide right now. Usually the current player, but an owner answers a tip-off or a
 * buyout bid, and whoever is short of cash does the selling, even when it isn't their turn.
 */
export function actingPlayer(s: GameState): Player {
  const ph = s.phase
  if (ph.kind === 'crimeDecision' || ph.kind === 'buyoutResponse' || ph.kind === 'lawsuitDefense') return playerById(s, ph.ownerId)
  if (ph.kind === 'liquidate') return playerById(s, ph.playerId)
  if (ph.kind === 'hostileChoice') return playerById(s, ph.bidderId)
  if (ph.kind === 'takeover') return playerById(s, ph.raider ? ph.ownerId : ph.bidderId)
  if (ph.kind === 'takeoverOver') {
    // Whoever is human closes the result (so a person always gets to see it).
    const bidder = playerById(s, ph.bidderId)
    const owner = playerById(s, ph.ownerId)
    return bidder.persona && !owner.persona ? owner : bidder
  }
  return currentPlayer(s)
}

/** The puzzle a company's deals are fought with: its sector picks the kind, its risk the difficulty. */
export const dealPuzzle = (s: GameState, companyId: string) => {
  const c = s.companies[companyId]
  return { puzzle: companyPuzzle(c.sector, companyId), difficulty: c.risk as Difficulty }
}

/** A company always uses the same one of its sector's puzzles. */
export function companyPuzzle(sector: keyof typeof SECTOR_PUZZLE, companyId: string) {
  const kinds = SECTOR_PUZZLE[sector]
  let h = 0
  for (const ch of companyId) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return kinds[h % kinds.length]
}

/** Seed for one side's takeover or negotiation board. Same game, same turn, same company: same board. */
export const dealSeed = (s: GameState, companyId: string, role: 'raider' | 'owner' | 'buyer') =>
  deriveSeed(s.seed, `deal:${s.turn}:${companyId}:${role}`)

/** Hints p can afford for the next puzzle. */
export const hintsAffordable = (p: Player) => Math.min(TUNING.maxHints, Math.floor(Math.max(0, p.cash) / TUNING.hintCost))

/** A hostile takeover's result from the two grades. */
export function takeoverOutcome(raider: Quality, defender: Quality): TakeoverOutcome {
  const margin = QUALITY_RANK[raider] - QUALITY_RANK[defender]
  return margin >= 2 ? 'takeover' : margin === 1 ? 'stake' : margin === 0 ? 'defended' : 'backfire'
}

/** The stake a raider wins by one grade: capped by the room left for outside investors. */
export const hostileStakePct = (h: Holding) =>
  Math.max(0, Math.min(TUNING.hostile.stakePct, TUNING.maxOutsideStake - outsideShare(h)))

/** Expected value after `laps` laps of average growth, from `from` (default: list price). */
export function companyValue(company: Company, laps: number, from = company.price): number {
  return Math.round(from * (1 + TUNING.growthRate[company.growth] * laps))
}

/** What the whole company counts for in net worth (market value, risk-discounted). */
export function holdingValue(s: GameState, h: Holding): number {
  const c = s.companies[h.companyId]
  return Math.round(h.value * TUNING.riskDiscount[c.risk])
}

/** What selling (all of a company, or a stake in it) to the market fetches. */
export const salePrice = (s: GameState, h: Holding, share = 1) =>
  Math.round(holdingValue(s, h) * share * TUNING.saleRate)

/** One lap's change in value, as a fraction (e.g. 0.12 = +12%). Uses two draws from rng. */
export function lapChange(c: Company, rng: Rng): number {
  const tri = rng.next() + rng.next() - 1 // −1..1, peaked at 0
  return TUNING.growthRate[c.growth] + TUNING.volatility[c.risk] * 2 * tri
}

/**
 * Where a company's value might be after each of the next `laps` laps: 10th, 50th and 90th
 * percentile of simulated paths. Deterministic for a given seed.
 */
export function projectValue(c: Company, from: number, laps: number, seed: number, samples = 400) {
  const rng = createRng(seed)
  const paths: number[][] = Array.from({ length: laps }, () => [])
  for (let i = 0; i < samples; i++) {
    let v = from
    for (let l = 0; l < laps; l++) {
      v = Math.max(c.price * TUNING.valueFloor, v * (1 + lapChange(c, rng)))
      paths[l].push(v)
    }
  }
  const q = (xs: number[], f: number) => xs.sort((a, b) => a - b)[Math.floor(f * (xs.length - 1))]
  return paths.map((xs) => ({ low: Math.round(q(xs, 0.1)), mid: Math.round(q(xs, 0.5)), high: Math.round(q(xs, 0.9)) }))
}

/** Everything the owner doesn't hold: investors' stakes plus any public float. */
export const outsideShare = (h: Holding) => h.stakes.reduce((sum, x) => sum + x.pct, 0) + (h.float ?? 0)
export const ownerShare = (h: Holding) => 1 - outsideShare(h)

export interface Owned {
  owner: Player
  holding: Holding
}

/** Who controls a company, if anyone. */
export function findOwner(s: GameState, companyId: string): Owned | null {
  for (const owner of s.players) {
    const holding = owner.holdings.find((h) => h.companyId === companyId)
    if (holding) return { owner, holding }
  }
  return null
}

/** Every company in play, with its controlling player. */
export function allHoldings(s: GameState): Owned[] {
  return s.players.flatMap((owner) => owner.holdings.map((holding) => ({ owner, holding })))
}

/** Stakes a player holds in other players' companies. */
export function stakesOf(s: GameState, p: Player): (Owned & { pct: number })[] {
  return allHoldings(s).flatMap((o) => {
    const st = o.holding.stakes.find((x) => x.playerId === p.id)
    return st ? [{ ...o, pct: st.pct }] : []
  })
}

export function netWorth(s: GameState, p: Player): number {
  const own = p.holdings.reduce((sum, h) => sum + holdingValue(s, h) * ownerShare(h), 0)
  const stakes = stakesOf(s, p).reduce((sum, o) => sum + holdingValue(s, o.holding) * o.pct, 0)
  return Math.round(p.cash + own + stakes - p.debt)
}

export function lapBonus(s: GameState, p: Player): number {
  const { base, perCompany, perGrowthPoint } = TUNING.lapBonus
  const growth = p.holdings.reduce((sum, h) => sum + s.companies[h.companyId].growth, 0)
  return base + perCompany * p.holdings.length + perGrowthPoint * growth
}

export function crimeEscapeChance(c: Company): number {
  return TUNING.escapeChance[c.risk] + (c.growth === 3 ? TUNING.highGrowthEscapeBonus : 0)
}

/** Whether the current headline affects this company. */
export const hits = (s: GameState, c: Company): Headline | null => {
  const h = s.market.headline
  return h && (h.sectors === 'all' || h.sectors.includes(c.sector)) ? h : null
}

/** How many companies p owns in a sector. */
export const sectorCount = (p: Player, s: GameState, sector: Sector) =>
  p.holdings.filter((h) => s.companies[h.companyId].sector === sector).length

/** Income multiplier for owning several companies in the same sector. */
export function setBonus(s: GameState, p: Player, sector: Sector): number {
  const n = sectorCount(p, s, sector)
  return n >= 3 ? TUNING.setBonus[3] : n === 2 ? TUNING.setBonus[2] : 1
}

/** Most p can still borrow. */
export function loanRoom(s: GameState, p: Player): number {
  const assets = p.holdings.reduce((sum, h) => sum + holdingValue(s, h) * ownerShare(h), 0)
  return Math.max(0, Math.floor(assets * TUNING.loanLimit) - p.debt)
}

export const insurancePremium = (h: Holding) => Math.round(h.value * TUNING.insurancePremium)

export const stakePrice = (s: GameState, h: Holding, pct = TUNING.stakePct) =>
  Math.round(pct * holdingValue(s, h) * TUNING.stakePremium)

/** A bid buys the owner's share at a premium over its full (undiscounted) value; investors keep theirs. */
export const buyoutPrice = (s: GameState, h: Holding) =>
  Math.round(ownerShare(h) * h.value * TUNING.buyoutPremium)

const rivalHoldings = (s: GameState, p: Player) =>
  allHoldings(s).filter((o) => o.owner.id !== p.id && o.owner.status !== 'bankrupt')

/** Rival companies with room for p to take a stake it can afford. */
export function stakeTargets(s: GameState, p: Player): Owned[] {
  return rivalHoldings(s, p).filter(
    (o) =>
      outsideShare(o.holding) + TUNING.stakePct <= TUNING.maxOutsideStake + 1e-9 &&
      !o.holding.stakes.some((x) => x.playerId === p.id) &&
      stakePrice(s, o.holding) <= p.cash,
  )
}

/** Rival companies p can afford to bid for on the Exchange. */
export const bidTargets = (s: GameState, p: Player): Owned[] =>
  rivalHoldings(s, p).filter((o) => buyoutPrice(s, o.holding) <= p.cash && !isGuarded(s, o.holding))

/** Recently fought off a hostile takeover: off the market for now. */
export const isGuarded = (s: GameState, h: Holding) => (h.guardUntil ?? -1) >= s.market.round

/** Rival companies p could sue: ones competing (same sector) with a company p owns. */
export const suitTargets = (s: GameState, p: Player): Owned[] => {
  const mySectors = new Set(p.holdings.map((h) => s.companies[h.companyId].sector))
  return rivalHoldings(s, p).filter(
    (o) => mySectors.has(s.companies[o.holding.companyId].sector) && !o.holding.stakes.some((x) => x.playerId === p.id),
  )
}

export const lawsuitDamages = (h: Holding) => Math.round(h.value * TUNING.lawsuitDamages)

/** The share an IPO would sell: up to ipoFloat, keeping the owner in control (≥ 50%). */
export const ipoFloatFor = (h: Holding) => (h.float ? 0 : Math.round(Math.min(TUNING.ipoFloat, 0.5 - outsideShare(h)) * 100) / 100)

/** Companies p could take public: held at least a quarter, not already public, room to sell a float. */
export const ipoCandidates = (p: Player) => p.holdings.filter((h) => h.lapsHeld >= 1 && ipoFloatFor(h) >= 0.1)

/** One IPO's repricing, as a fraction. Uses two draws from rng. */
export function ipoChange(c: Company, rng: Rng): number {
  return TUNING.ipoMean[c.risk] + TUNING.ipoSpread[c.risk] * 2 * (rng.next() + rng.next() - 1)
}

/** Whether p has anything to do on the Exchange. */
export const exchangeOpen = (s: GameState, p: Player) =>
  bidTargets(s, p).length > 0 || p.holdings.length > 0 || stakesOf(s, p).length > 0

/** Rival companies p could report (not ones it has money in). */
export const tipoffTargets = (s: GameState, p: Player): Owned[] =>
  rivalHoldings(s, p).filter((o) => !o.holding.stakes.some((x) => x.playerId === p.id))

export function legalActions(s: GameState): Action[] {
  const p = actingPlayer(s)
  switch (s.phase.kind) {
    case 'awaitRoll': {
      const banking: Action[] = []
      if (loanRoom(s, p) >= TUNING.loanChunk) banking.push({ type: 'borrow' })
      if (p.debt > 0 && p.cash >= Math.min(TUNING.loanChunk, p.debt)) banking.push({ type: 'repay' })
      for (const h of p.holdings)
        if (!h.insured && p.cash >= insurancePremium(h)) banking.push({ type: 'insure', companyId: h.companyId })
      return [{ type: 'roll' }, ...banking]
    }
    case 'buyDecision': {
      const price = s.companies[s.phase.companyId].price
      const out: Action[] = []
      if (p.cash >= price) out.push({ type: 'buy' })
      if (p.cash >= price + Math.round(price * TUNING.insurancePremium)) out.push({ type: 'buy', insure: true })
      return [...out, { type: 'decline' }]
    }
    case 'lawsuit':
      return [...suitTargets(s, p).map((o): Action => ({ type: 'sue', companyId: o.holding.companyId })), { type: 'pass' }]
    case 'lawsuitDefense':
      return [{ type: 'settle' }, { type: 'fightSuit' }]
    case 'stakeOffer':
      return [{ type: 'buyStake' }, { type: 'negotiate' }, { type: 'pass' }]
    case 'negotiation':
    case 'takeover':
      return (['crit', 'ok', 'miss'] as Quality[]).map((quality): Action =>
        s.phase.kind === 'takeover' ? { type: 'takeoverPlay', quality } : { type: 'negotiatePlay', quality },
      )
    case 'hostileChoice':
      return [{ type: 'goHostile' }, { type: 'pass' }]
    case 'takeoverOver':
      return [{ type: 'ack' }]
    case 'exchange':
      return [
        ...[...p.holdings.map((h) => h.companyId), ...stakesOf(s, p).map((o) => o.holding.companyId)].map(
          (companyId): Action => ({ type: 'sell', companyId }),
        ),
        ...ipoCandidates(p).map((h): Action => ({ type: 'ipo', companyId: h.companyId })),
        ...bidTargets(s, p).map((o): Action => ({ type: 'bid', companyId: o.holding.companyId })),
        { type: 'pass' },
      ]
    case 'buyoutResponse':
      return [{ type: 'acceptBid' }, { type: 'rejectBid' }]
    case 'tipoff':
      return [
        ...tipoffTargets(s, p).map((o): Action => ({ type: 'tipoff', companyId: o.holding.companyId })),
        { type: 'pass' },
      ]
    case 'crimeDecision':
      return [{ type: 'crimePay' }, { type: 'crimeGamble' }, { type: 'crimeForfeit' }]
    case 'liquidate':
      return [...p.holdings.map((h) => h.companyId), ...stakesOf(s, p).map((o) => o.holding.companyId)].map(
        (companyId): Action => ({ type: 'sell', companyId }),
      )
    case 'gameOver':
      return []
  }
}

const isLegal = (s: GameState, a: Action) => {
  // Hints ride along on a puzzle result; the result itself is what must be legal.
  const { hints, ...core } = a as Action & { hints?: number }
  if (hints !== undefined && (!Number.isInteger(hints) || hints < 0 || hints > hintsAffordable(actingPlayer(s)))) return false
  return legalActions(s).some((l) => JSON.stringify(l) === JSON.stringify(core))
}

// ---------------------------------------------------------------------------
// Transitions

interface Ctx {
  s: GameState
  dice: Rng
  decks: Rng
  events: Rng
}

/** Pure: returns a new state; the input is not modified. Throws on an illegal action. */
export function applyAction(state: GameState, action: Action): GameState {
  if (!isLegal(state, action)) throw new Error(`Illegal action ${JSON.stringify(action)} in phase ${state.phase.kind}`)
  const s: GameState = JSON.parse(JSON.stringify(state))
  const ctx: Ctx = { s, dice: createRng(s.rng.dice), decks: createRng(s.rng.decks), events: createRng(s.rng.events) }

  switch (action.type) {
    case 'roll':
      roll(ctx)
      break
    case 'buy':
      buy(ctx, !!action.insure)
      break
    case 'sue':
      sue(ctx, action.companyId)
      break
    case 'ipo':
      ipo(ctx, action.companyId)
      break
    case 'settle':
      settleSuit(ctx)
      break
    case 'fightSuit':
      fightSuit(ctx)
      break
    case 'decline':
      decline(ctx)
      break
    case 'buyStake':
      buyStake(ctx)
      break
    case 'bid':
      bid(ctx, action.companyId)
      break
    case 'acceptBid':
      acceptBid(ctx)
      break
    case 'rejectBid':
      rejectBid(ctx)
      break
    case 'tipoff':
      tipoff(ctx, action.companyId)
      break
    case 'goHostile':
      goHostile(ctx)
      break
    case 'takeoverPlay':
      payHints(ctx, action.hints)
      takeoverPlay(ctx, action.quality)
      break
    case 'ack':
      closeTakeover(ctx)
      break
    case 'negotiate':
      startNegotiation(ctx)
      break
    case 'negotiatePlay':
      payHints(ctx, action.hints)
      negotiatePlay(ctx, action.quality)
      break
    case 'pass':
      pass(ctx)
      break
    case 'borrow': {
      const p = currentPlayer(s)
      p.cash += TUNING.loanChunk
      p.debt += TUNING.loanChunk
      log(ctx, 'borrow', `Borrowed $${TUNING.loanChunk} from the bank.`, '🏦', { amount: TUNING.loanChunk })
      break
    }
    case 'repay': {
      const p = currentPlayer(s)
      const amount = Math.min(TUNING.loanChunk, p.debt)
      p.cash -= amount
      p.debt -= amount
      log(ctx, 'repay', p.debt ? `Repaid $${amount}. Still owe $${p.debt}.` : 'Loan paid off!', '🏦', { amount: -amount })
      break
    }
    case 'insure': {
      const p = currentPlayer(s)
      const h = p.holdings.find((x) => x.companyId === action.companyId)!
      const premium = insurancePremium(h)
      p.cash -= premium
      h.insured = true
      log(ctx, 'insure', `Insured ${s.companies[h.companyId].name}.`, '🛡️', { amount: -premium, companyId: h.companyId })
      break
    }
    case 'crimePay':
      crimePay(ctx)
      break
    case 'crimeGamble':
      crimeGamble(ctx)
      break
    case 'crimeForfeit':
      crimeForfeit(ctx)
      break
    case 'sell':
      sell(ctx, action.companyId)
      break
  }

  s.rng = { dice: ctx.dice.state, decks: ctx.decks.state, events: ctx.events.state }
  return s
}

function roll(ctx: Ctx) {
  const { s } = ctx
  const p = currentPlayer(s)
  let total = 0
  for (let i = 0; i < s.settings.diceCount; i++) total += rollDie(ctx.dice)
  s.lastRoll = total
  log(ctx, 'roll', `Rolled a ${total}.`, '🎲', { amount: total })

  const target = p.position + total
  if (target >= s.board.length) {
    p.laps++
    quarterlyResults(ctx, p)
    const bonus = lapBonus(s, p)
    p.cash += bonus
    log(ctx, 'lap', `Quarter ${p.laps} closes. Management fees roll in.`, '🔁', { amount: bonus })
    if (p.debt > 0) {
      const interest = Math.round(p.debt * TUNING.loanRate)
      p.debt += interest
      log(ctx, 'interest', `Loan interest: debt grows to $${p.debt}.`, '🏦')
    }
    // The first player into a new lap breaks the next headline.
    if (p.laps > s.market.round && p.laps < s.settings.lapCap) breakHeadline(ctx, p.laps)
    if (p.laps >= s.settings.lapCap) {
      p.position = 0
      p.status = 'finished'
      log(ctx, 'finished', `All ${s.settings.lapCap} laps complete!`, '🏁')
      return endTurn(ctx)
    }
    drawContract(ctx, p)
  }
  p.position = target % s.board.length
  resolveSquare(ctx)
}

function resolveSquare(ctx: Ctx) {
  const { s } = ctx
  const p = currentPlayer(s)
  switch (s.board[p.position]) {
    case 'start':
      return endTurn(ctx)

    case 'startup': {
      // Sometimes a rival's company is raising money instead.
      if (ctx.events.next() < TUNING.fundingRoundChance) {
        const targets = stakeTargets(s, p)
        if (targets.length) {
          const { owner, holding } = pickWeighted(targets, (o) => holdingValue(s, o.holding), ctx.events)
          const c = s.companies[holding.companyId]
          const price = stakePrice(s, holding)
          const pct = TUNING.stakePct
          log(ctx, 'stakeOffer', `Funding round: ${c.name} sells a ${pct * 100}% stake for $${price}.`, '📣', {
            companyId: c.id,
          })
          s.phase = { kind: 'stakeOffer', companyId: c.id, ownerId: owner.id, pct, price }
          return
        }
      }
      const companyId = s.decks.startup.draw.shift()
      if (!companyId) {
        log(ctx, 'marketQuiet', 'The market is quiet — no startups for sale.', '😴')
        return endTurn(ctx)
      }
      const c = s.companies[companyId]
      log(ctx, 'offer', `${c.name} (${SECTORS[c.sector].label}) is for sale at $${c.price}.`, SECTORS[c.sector].emoji, {
        companyId,
      })
      s.phase = { kind: 'buyDecision', companyId }
      return
    }

    case 'income': {
      const card = drawCard(ctx, 'income')
      if (!p.holdings.length) {
        const amount = Math.round(TUNING.baseIncome * card.mult)
        p.cash += amount
        log(ctx, 'income', pick(NO_COMPANY_TEXT.income, ctx.events), '🏦', { amount })
        return endTurn(ctx)
      }
      const h = pickWeighted(p.holdings, (h) => TUNING.incomeWeight[s.companies[h.companyId].risk], ctx.events)
      const c = s.companies[h.companyId]
      const upside = 1 + ctx.events.next() * TUNING.incomeUpside[c.risk]
      const set = setBonus(s, p, c.sector)
      const news = hits(s, c)?.incomeMult ?? 1
      const total = Math.round(h.value * TUNING.incomeYield * card.mult * upside * set * news)
      const mine = ownerCut(h, total)
      p.cash += mine
      const extras = [set > 1 ? `🧩 ${SECTORS[c.sector].label} set ×${set}` : '', news !== 1 ? `📰 ×${news}` : ''].filter(Boolean)
      log(ctx, 'income', flavor(ctx, card.big ? 'incomeBig' : 'income', c) + (extras.length ? ` (${extras.join(', ')})` : ''), card.big ? '💰' : '📈', {
        amount: mine,
        companyId: c.id,
        big: card.big,
      })
      payInvestors(ctx, h, total, 'stakePayout', `Your stake in ${c.name} pays a dividend.`)
      redeemContracts(ctx, c, !!card.big)
      return endTurn(ctx)
    }

    case 'tax': {
      const card = drawCard(ctx, 'tax')
      if (!p.holdings.length) {
        const amount = Math.round(TUNING.baseTax * card.mult)
        p.cash -= amount
        log(ctx, 'tax', pick(NO_COMPANY_TEXT.tax, ctx.events), '🧾', { amount: -amount })
        return settle(ctx, p)
      }
      const h = pickWeighted(p.holdings, (h) => TUNING.taxWeight[s.companies[h.companyId].risk], ctx.events)
      const c = s.companies[h.companyId]
      const total = -Math.round(c.price * TUNING.taxRate * TUNING.taxRiskMult[c.risk] * card.mult * (hits(s, c)?.taxMult ?? 1))
      if (h.insured) {
        h.insured = false
        log(ctx, 'insured', `${flavor(ctx, 'tax', c)} Insurance covers the $${-total} bill.`, '🛡️', { companyId: c.id })
        return endTurn(ctx)
      }
      const mine = ownerCut(h, total)
      p.cash += mine
      log(ctx, 'tax', flavor(ctx, 'tax', c), '🧾', { amount: mine, companyId: c.id })
      payInvestors(ctx, h, total, 'stakeCharge', `Your share of ${c.name}'s tax bill.`)
      return settle(ctx, p)
    }

    case 'crime': {
      const card = drawCard(ctx, 'crime')
      if (card.tipoff && tipoffTargets(s, p).length) {
        s.phase = { kind: 'tipoff', mult: card.mult, big: card.big }
        return
      }
      if (card.lawsuit && suitTargets(s, p).length) {
        s.phase = { kind: 'lawsuit' }
        return
      }
      if (!p.holdings.length) {
        log(ctx, 'crimeNone', pick(NO_COMPANY_TEXT.crime, ctx.events), '🕵️')
        return endTurn(ctx)
      }
      const h = pickWeighted(p.holdings, (h) => crimeWeight(s, h), ctx.events)
      openCase(ctx, p, h, card.mult, card.big)
      return
    }

    case 'exchange': {
      if (exchangeOpen(s, p)) {
        s.phase = { kind: 'exchange', traded: false }
        return
      }
      if (!drawContract(ctx, p)) log(ctx, 'exchange', 'A quiet day on the Exchange.', '🏛️')
      return endTurn(ctx)
    }
  }
}

function buy(ctx: Ctx, insure: boolean) {
  const { s } = ctx
  if (s.phase.kind !== 'buyDecision') return
  const p = currentPlayer(s)
  const c = s.companies[s.phase.companyId]
  p.cash -= c.price
  const h: Holding = { companyId: c.id, lapsHeld: 0, value: c.price, history: [c.price], stakes: [] }
  p.holdings.push(h)
  log(ctx, 'buy', `Bought ${c.name}!`, '🤝', { amount: -c.price, companyId: c.id })
  if (insure) {
    const premium = insurancePremium(h)
    p.cash -= premium
    h.insured = true
    log(ctx, 'insure', `Insured ${c.name}.`, '🛡️', { amount: -premium, companyId: c.id })
  }
  endTurn(ctx)
}

/** Take a company public: the market reprices it (risk decides how wildly), and the owner sells a float at that price. */
function ipo(ctx: Ctx, companyId: string) {
  const { s } = ctx
  if (s.phase.kind !== 'exchange') return
  const p = currentPlayer(s)
  const h = p.holdings.find((x) => x.companyId === companyId)!
  const c = s.companies[companyId]
  const change = ipoChange(c, ctx.events)
  h.value = Math.round(Math.max(c.price * TUNING.valueFloor, h.value * (1 + change)))
  h.history[h.history.length - 1] = h.value
  const float = ipoFloatFor(h)
  const raised = Math.round(h.value * float)
  h.float = float
  p.cash += raised
  const pctText = `${change >= 0 ? '+' : '−'}${Math.round(Math.abs(change) * 100)}%`
  log(
    ctx,
    'ipo',
    change >= 0.3
      ? `${c.name}'s IPO pops ${pctText}! Sold ${Math.round(float * 100)}% to the public.`
      : change >= 0
        ? `${c.name} goes public, priced ${pctText}. Sold ${Math.round(float * 100)}% to the public.`
        : `${c.name}'s IPO flops: ${pctText}. Sold ${Math.round(float * 100)}% to the public anyway.`,
    change >= 0.3 ? '🔔' : change >= 0 ? '📈' : '📉',
    { amount: raised, companyId, big: Math.abs(change) >= 0.3 },
  )
  s.phase.traded = true
}

function sue(ctx: Ctx, companyId: string) {
  const { s } = ctx
  const p = currentPlayer(s)
  const { owner, holding } = findOwner(s, companyId)!
  const c = s.companies[companyId]
  log(ctx, 'lawsuit', `Sued ${c.name} for infringing its patents!`, '⚖️', { companyId })
  s.phase = {
    kind: 'lawsuitDefense',
    companyId,
    ownerId: owner.id,
    plaintiffId: p.id,
    damages: lawsuitDamages(holding),
    winChance: TUNING.lawsuitDefenseChance,
  }
}

/** Defendant pays the plaintiff to make it go away. */
function settleSuit(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'lawsuitDefense') return
  const { companyId, ownerId, plaintiffId, damages } = s.phase
  payDamages(ctx, ownerId, plaintiffId, damages, companyId, 'settled', 'Settled out of court.')
}

function fightSuit(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'lawsuitDefense') return
  const { companyId, ownerId, plaintiffId, damages, winChance } = s.phase
  const c = s.companies[companyId]
  if (ctx.events.next() < winChance) {
    // The plaintiff pays the defendant's legal fees.
    const plaintiff = playerById(s, plaintiffId)
    const fees = Math.round(damages * TUNING.lawsuitFees)
    plaintiff.cash -= fees
    playerById(s, ownerId).cash += fees
    log(ctx, 'suitWon', `Case dismissed! ${c.name} wins, and the plaintiff pays legal fees.`, '🎉', {
      amount: fees,
      companyId,
      playerId: ownerId,
    })
    log(ctx, 'suitLost', 'Lost the lawsuit and owes legal fees.', '💸', { amount: -fees, companyId, playerId: plaintiffId })
    return settle(ctx, plaintiff)
  }
  payDamages(ctx, ownerId, plaintiffId, damages * TUNING.lawsuitLossMult, companyId, 'suitLost', `Guilty! ${c.name} must pay damages.`)
}

function payDamages(ctx: Ctx, ownerId: string, plaintiffId: string, amount: number, companyId: string, kind: EventKind, text: string) {
  const { s } = ctx
  const owner = playerById(s, ownerId)
  owner.cash -= amount
  playerById(s, plaintiffId).cash += amount
  log(ctx, kind, text, kind === 'settled' ? '🤝' : '⚖️', { amount: -amount, companyId, playerId: ownerId })
  log(ctx, 'suitWon', kind === 'settled' ? 'They settled. Damages collected!' : 'Won in court! Damages collected.', '💰', {
    amount,
    companyId,
    playerId: plaintiffId,
  })
  settle(ctx, owner)
}

function decline(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'buyDecision') return
  const c = s.companies[s.phase.companyId]
  log(ctx, 'decline', `${c.name} goes to another buyer.`, '👋', { companyId: c.id })
  endTurn(ctx)
}

function buyStake(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'stakeOffer') return
  const { companyId, ownerId, pct, price } = s.phase
  const p = currentPlayer(s)
  const owner = playerById(s, ownerId)
  const h = owner.holdings.find((x) => x.companyId === companyId)!
  const c = s.companies[companyId]
  p.cash -= price
  owner.cash += price
  h.stakes.push({ playerId: p.id, pct })
  log(ctx, 'stakeBought', `Bought a ${pct * 100}% stake in ${c.name}.`, '📈', { amount: -price, companyId })
  log(ctx, 'stakeBought', `Raised $${price} selling ${pct * 100}% of ${c.name}.`, '💼', {
    amount: price,
    companyId,
    playerId: owner.id,
  })
  // Hints bought while negotiating can leave the buyer short.
  settle(ctx, p)
}

function bid(ctx: Ctx, companyId: string) {
  const { s } = ctx
  const p = currentPlayer(s)
  const { owner, holding } = findOwner(s, companyId)!
  const price = buyoutPrice(s, holding)
  log(ctx, 'bid', `Offered $${price} to take over ${s.companies[companyId].name}.`, '🏛️', { companyId })
  s.phase = { kind: 'buyoutResponse', companyId, ownerId: owner.id, bidderId: p.id, price }
}

function acceptBid(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'buyoutResponse') return
  const { companyId, ownerId, bidderId, price } = s.phase
  const owner = playerById(s, ownerId)
  const bidder = playerById(s, bidderId)
  const h = owner.holdings.find((x) => x.companyId === companyId)!
  const c = s.companies[companyId]
  bidder.cash -= price
  owner.cash += price
  owner.holdings = owner.holdings.filter((x) => x !== h)
  // A bidder who already had a stake folds it into full ownership.
  h.stakes = h.stakes.filter((x) => x.playerId !== bidderId)
  bidder.holdings.push(h)
  log(ctx, 'bidAccepted', `Sold ${c.name} to a rival.`, '🤝', { amount: price, companyId, playerId: owner.id })
  log(ctx, 'bidAccepted', `Took over ${c.name}!`, '🏛️', { amount: -price, companyId, playerId: bidder.id, big: true })
  endTurn(ctx)
}

function rejectBid(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'buyoutResponse') return
  const c = s.companies[s.phase.companyId]
  log(ctx, 'bidRejected', `Turned down the offer for ${c.name}.`, '🙅', { companyId: c.id, playerId: s.phase.ownerId })
  const { companyId, ownerId, bidderId } = s.phase
  s.phase = { kind: 'hostileChoice', companyId, ownerId, bidderId }
}

// ---------------------------------------------------------------------------
// Hostile takeovers and negotiations (puzzle duels)

function payHints(ctx: Ctx, hints = 0) {
  if (!hints) return
  const p = actingPlayer(ctx.s)
  const cost = hints * TUNING.hintCost
  p.cash -= cost
  log(ctx, 'hint', `Bought ${hints === 1 ? 'a hint' : `${hints} hints`}.`, '💡', { amount: -cost, playerId: p.id })
}

function goHostile(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'hostileChoice') return
  const { companyId, ownerId, bidderId } = s.phase
  log(ctx, 'hostile', `Launched a hostile takeover of ${s.companies[companyId].name}!`, '⚔️', { companyId, big: true })
  s.phase = { kind: 'takeover', companyId, ownerId, bidderId, ...dealPuzzle(s, companyId) }
}

function takeoverPlay(ctx: Ctx, quality: Quality) {
  const { s } = ctx
  const ph = s.phase
  if (ph.kind !== 'takeover') return
  if (!ph.raider) {
    ph.raider = quality
    return
  }
  const { companyId, ownerId, bidderId, raider } = ph
  const owner = playerById(s, ownerId)
  const bidder = playerById(s, bidderId)
  const h = owner.holdings.find((x) => x.companyId === companyId)!
  const c = s.companies[companyId]
  let outcome = takeoverOutcome(raider, quality)
  let amount = 0
  let pct: number | undefined
  if (outcome === 'stake' && hostileStakePct(h) < 0.05) outcome = 'defended'
  switch (outcome) {
    case 'takeover': {
      amount = Math.round(ownerShare(h) * h.value)
      bidder.cash -= amount
      owner.cash += amount
      owner.holdings = owner.holdings.filter((x) => x !== h)
      h.stakes = h.stakes.filter((x) => x.playerId !== bidderId)
      h.guardUntil = undefined
      bidder.holdings.push(h)
      log(ctx, 'takeover', `Hostile takeover! Seized ${c.name} for $${amount}.`, '🏴', { amount: -amount, companyId, playerId: bidderId, big: true })
      log(ctx, 'takeover', `Lost ${c.name} in a hostile takeover (paid $${amount}).`, '😱', { amount, companyId, playerId: ownerId })
      break
    }
    case 'stake': {
      pct = hostileStakePct(h)
      amount = Math.round(pct * h.value)
      bidder.cash -= amount
      owner.cash += amount
      const mine = h.stakes.find((x) => x.playerId === bidderId)
      if (mine) mine.pct += pct
      else h.stakes.push({ playerId: bidderId, pct })
      log(ctx, 'shareGrab', `Grabbed a ${Math.round(pct * 100)}% stake in ${c.name} for $${amount}.`, '📈', {
        amount: -amount,
        companyId,
        playerId: bidderId,
        big: true,
      })
      log(ctx, 'shareGrab', `Kept ${c.name}, but a raider bought ${Math.round(pct * 100)}% of it.`, '🛡️', { amount, companyId, playerId: ownerId })
      break
    }
    case 'defended': {
      amount = Math.round(h.value * TUNING.hostile.fee)
      bidder.cash -= amount
      log(ctx, 'defended', `${c.name} fought off the takeover. Legal fees: $${amount}.`, '🛡️', { amount: -amount, companyId, playerId: bidderId })
      break
    }
    case 'backfire': {
      amount = Math.round(h.value * TUNING.hostile.breakFee)
      bidder.cash -= amount
      owner.cash += amount
      log(ctx, 'backfire', `The takeover of ${c.name} backfired! Paid a $${amount} break fee.`, '💥', {
        amount: -amount,
        companyId,
        playerId: bidderId,
        big: true,
      })
      log(ctx, 'backfire', `Crushed a takeover of ${c.name}: +$${amount} break fee.`, '🛡️', { amount, companyId, playerId: ownerId })
      break
    }
  }
  if (outcome !== 'takeover') h.guardUntil = s.market.round + TUNING.hostile.guardRounds
  s.phase = { kind: 'takeoverOver', companyId, ownerId, bidderId, raider, defender: quality, outcome, amount, ...(pct ? { pct } : {}) }
}

function closeTakeover(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'takeoverOver') return
  // Fees can leave the raider short; they sell up like after any bill.
  settle(ctx, playerById(s, s.phase.bidderId))
}

function startNegotiation(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'stakeOffer') return
  const { companyId, ownerId, pct, price } = s.phase
  log(ctx, 'negotiated', `Haggling over the ${s.companies[companyId].name} stake…`, '🤝', { companyId })
  s.phase = { kind: 'negotiation', companyId, ownerId, pct, price, ...dealPuzzle(s, companyId) }
}

function negotiatePlay(ctx: Ctx, quality: Quality) {
  const { s } = ctx
  if (s.phase.kind !== 'negotiation') return
  const { companyId, ownerId, pct } = s.phase
  const c = s.companies[companyId]
  if (quality === 'miss') {
    log(ctx, 'walkedAway', `The founders of ${c.name} walked away from the deal.`, '🚪', { companyId })
    return settle(ctx, currentPlayer(s))
  }
  const price = Math.round(s.phase.price * (1 - TUNING.negotiate[quality]))
  // Hand over to the plain purchase at the negotiated price.
  s.phase = { kind: 'stakeOffer', companyId, ownerId, pct, price }
  log(ctx, 'negotiated', `Talked ${c.name} down ${Math.round(TUNING.negotiate[quality] * 100)}% to $${price}.`, quality === 'crit' ? '🌟' : '🤝', { companyId })
  buyStake(ctx)
}

function tipoff(ctx: Ctx, companyId: string) {
  const { s } = ctx
  if (s.phase.kind !== 'tipoff') return
  const { mult, big } = s.phase
  const p = currentPlayer(s)
  const { owner, holding } = findOwner(s, companyId)!
  log(ctx, 'tipoff', `Tipped off the authorities about ${s.companies[companyId].name}.`, '🕵️', { companyId })
  openCase(ctx, owner, holding, mult, big, p.id)
}

function pass(ctx: Ctx) {
  const { s } = ctx
  const p = currentPlayer(s)
  switch (s.phase.kind) {
    case 'stakeOffer':
      log(ctx, 'pass', `Passed on the ${s.companies[s.phase.companyId].name} funding round.`, '👋')
      break
    case 'exchange':
      // Leaving without doing a deal still nets a contract.
      if (!s.phase.traded && !drawContract(ctx, p)) log(ctx, 'pass', 'Left the Exchange without a deal.', '👋')
      break
    case 'tipoff':
      log(ctx, 'pass', 'Kept quiet. Nothing to report.', '🤐')
      break
    case 'lawsuit':
      log(ctx, 'pass', 'Decided not to sue.', '🕊️')
      break
  }
  endTurn(ctx)
}

function crimePay(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'crimeDecision') return
  chargeFine(ctx, s.phase.fine, 'crimePaid', 'Settled out of court.', '💸')
}

function crimeGamble(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'crimeDecision') return
  const c = s.companies[s.phase.companyId]
  if (ctx.events.next() < s.phase.escapeChance) {
    log(ctx, 'crimeEscaped', `Charges dropped! ${c.name} walks free.`, '😎', { companyId: c.id, playerId: s.phase.ownerId })
    return endTurn(ctx)
  }
  chargeFine(ctx, s.phase.failFine, 'crimeCaught', `Guilty! ${c.name} takes a heavy penalty.`, '⚖️')
}

/** Owner pays (investors chip in their share), the tipster collects a reward, then the owner settles up. */
function chargeFine(ctx: Ctx, fine: number, kind: EventKind, text: string, emoji: string) {
  const { s } = ctx
  if (s.phase.kind !== 'crimeDecision') return
  const { companyId, ownerId, tipsterId } = s.phase
  const owner = playerById(s, ownerId)
  const h = owner.holdings.find((x) => x.companyId === companyId)!
  const c = s.companies[companyId]
  if (tipsterId) {
    const reward = Math.round(fine * TUNING.tipoffReward)
    playerById(s, tipsterId).cash += reward
    log(ctx, 'reward', 'Whistleblower reward.', '🕵️', { amount: reward, companyId, playerId: tipsterId })
  }
  if (h.insured) {
    h.insured = false
    log(ctx, 'insured', `${text} Insurance covers the $${fine}.`, '🛡️', { companyId, playerId: owner.id })
    return endTurn(ctx)
  }
  const mine = ownerCut(h, -fine)
  owner.cash += mine
  log(ctx, kind, text, emoji, { amount: mine, companyId, playerId: owner.id })
  payInvestors(ctx, h, -fine, 'stakeCharge', `Your share of ${c.name}'s legal bill.`)
  settle(ctx, owner)
}

function crimeForfeit(ctx: Ctx) {
  const { s } = ctx
  if (s.phase.kind !== 'crimeDecision') return
  const owner = playerById(s, s.phase.ownerId)
  const c = s.companies[s.phase.companyId]
  log(ctx, 'forfeit', `${c.name} is forfeited back to the market.`, '🏳️', { companyId: c.id, playerId: owner.id })
  removeHolding(ctx, owner, c.id, true)
  endTurn(ctx)
}

function sell(ctx: Ctx, companyId: string) {
  const { s } = ctx
  const p = actingPlayer(s)
  const c = s.companies[companyId]
  const h = p.holdings.find((x) => x.companyId === companyId)
  if (h) {
    const total = salePrice(s, h)
    const mine = ownerCut(h, total)
    p.cash += mine
    log(ctx, 'sell', `Sold ${c.name} for $${mine}.`, '🏷️', { amount: mine, companyId, playerId: p.id })
    payInvestors(ctx, h, total, 'stakeCashout', `${c.name} was sold; your stake is cashed out.`)
    removeHolding(ctx, p, companyId, false)
  } else {
    const { holding } = findOwner(s, companyId)!
    const st = holding.stakes.find((x) => x.playerId === p.id)!
    const value = salePrice(s, holding, st.pct)
    p.cash += value
    holding.stakes = holding.stakes.filter((x) => x !== st)
    log(ctx, 'stakeCashout', `Sold a ${st.pct * 100}% stake in ${c.name}.`, '🏷️', { amount: value, companyId, playerId: p.id })
  }
  // On the Exchange you can keep trading; otherwise this was a forced sale to cover a debt.
  if (s.phase.kind === 'exchange') {
    s.phase.traded = true
    return
  }
  settle(ctx, p)
}

// ---------------------------------------------------------------------------
// Helpers

/** A charge is due: done if cash ≥ 0; else sell companies or stakes, or bankrupt if there are none. */
function settle(ctx: Ctx, p: Player) {
  if (p.cash >= 0) return endTurn(ctx)
  if (p.holdings.length || stakesOf(ctx.s, p).length) {
    ctx.s.phase = { kind: 'liquidate', playerId: p.id }
    return
  }
  p.status = 'bankrupt'
  p.contracts = []
  log(ctx, 'bankrupt', 'Bankrupt!', '💥', { playerId: p.id })
  endTurn(ctx)
}

function endTurn(ctx: Ctx) {
  const { s } = ctx
  s.worthLog.push(s.players.map((pl) => netWorth(s, pl)))

  // Stakes, buyouts and contracts move money off-turn, so anyone can cross the line.
  const z = s.settings.zillionaireNetWorth
  if (z !== null) {
    const rich = s.players.filter((pl) => pl.status !== 'bankrupt' && netWorth(s, pl) >= z)
    if (rich.length) {
      const top = rich.reduce((best, pl) => (netWorth(s, pl) > netWorth(s, best) ? pl : best))
      log(ctx, 'zillionaire', `ZILLIONAIRE in ${top.laps} ${top.laps === 1 ? 'lap' : 'laps'}!`, '👑', { playerId: top.id })
      return gameOver(ctx, 'zillionaire', top.id)
    }
  }

  for (let k = 1; k <= s.players.length; k++) {
    const idx = (s.current + k) % s.players.length
    if (s.players[idx].status === 'playing') {
      s.current = idx
      s.turn++
      s.phase = { kind: 'awaitRoll' }
      return
    }
  }

  const solvent = s.players.filter((pl) => pl.status !== 'bankrupt')
  if (!solvent.length) return gameOver(ctx, 'bankrupt', null)
  const winner = solvent.reduce((best, pl) => (netWorth(s, pl) > netWorth(s, best) ? pl : best))
  gameOver(ctx, 'lapCap', winner.id)
}

function gameOver(ctx: Ctx, reason: GameOverReason, winnerId: string | null) {
  ctx.s.phase = { kind: 'gameOver', reason, winnerId }
  const winner = ctx.s.players.find((p) => p.id === winnerId)
  log(ctx, 'gameOver', winner ? `Game over — ${winner.name} has the top net worth.` : 'Game over — everyone went bankrupt.', '🏆')
}

export type Verdict = 'smashed' | 'beat' | 'inline' | 'missed' | 'disaster'

/** How a quarter's change compares with what the company was expected to do. */
export function verdictFor(c: Company, change: number): Verdict {
  const surprise = change - TUNING.growthRate[c.growth]
  if (surprise >= 0.25) return 'smashed'
  if (surprise >= 0.08) return 'beat'
  if (surprise > -0.08) return 'inline'
  if (surprise > -0.25) return 'missed'
  return 'disaster'
}

export const VERDICTS: Record<Verdict, { label: string; emoji: string }> = {
  smashed: { label: 'smashed estimates', emoji: '🚀' },
  beat: { label: 'beat estimates', emoji: '📈' },
  inline: { label: 'in line', emoji: '➖' },
  missed: { label: 'missed estimates', emoji: '📉' },
  disaster: { label: 'disaster quarter', emoji: '💥' },
}

/** End of a quarter (a lap): every company p owns reports results, which move its value. */
function quarterlyResults(ctx: Ctx, p: Player) {
  if (!p.holdings.length) return
  const tally: Record<Verdict, number> = { smashed: 0, beat: 0, inline: 0, missed: 0, disaster: 0 }
  const headlines: [Company, Verdict, number][] = []
  for (const h of p.holdings) {
    const c = ctx.s.companies[h.companyId]
    const before = h.value
    const boost = hits(ctx.s, c)?.growth ?? 0
    let move = lapChange(c, ctx.events) + boost
    // Public markets overreact: surprises in either direction are bigger.
    if (h.float) move = TUNING.growthRate[c.growth] + (move - TUNING.growthRate[c.growth]) * TUNING.publicSwing
    h.value = Math.round(Math.max(c.price * TUNING.valueFloor, before * (1 + move)))
    h.lapsHeld++
    h.history.push(h.value)
    const change = h.value / before - 1
    const v = verdictFor(c, change)
    tally[v]++
    if (v === 'smashed' || v === 'disaster') headlines.push([c, v, change])
  }
  const parts = (Object.keys(tally) as Verdict[]).filter((v) => tally[v]).map((v) => `${tally[v]} ${VERDICTS[v].label}`)
  log(ctx, 'quarter', `Q${p.laps} results: ${parts.join(', ')}.`, '📊', { playerId: p.id })
  for (const [c, v, change] of headlines) {
    const pctText = `${change >= 0 ? '+' : '−'}${Math.round(Math.abs(change) * 100)}%`
    log(ctx, 'valueMove', `${c.name} ${VERDICTS[v].label}: ${pctText}!`, VERDICTS[v].emoji, { companyId: c.id, big: true, playerId: p.id })
  }
}

/** Which company a Crime card picks: risky ones, and any the news has regulators looking at. */
function crimeWeight(s: GameState, h: Holding) {
  const c = s.companies[h.companyId]
  return TUNING.crimeWeight[c.risk] * (hits(s, c)?.crimeFocus ? 4 : 1)
}

/** Draws the next headline and applies its one-off value change. */
function breakHeadline(ctx: Ctx, round: number) {
  const { s } = ctx
  const deck = s.decks.headlines
  if (!deck.draw.length) {
    deck.draw = shuffle(deck.discard, ctx.decks)
    deck.discard = []
  }
  const news = deck.draw.shift()
  if (!news) return
  deck.discard.push(news)
  s.market = { headline: news, round }
  if (news.instant) {
    for (const { holding } of allHoldings(s)) {
      const c = s.companies[holding.companyId]
      if (!hits(s, c)) continue
      holding.value = Math.round(Math.max(c.price * TUNING.valueFloor, holding.value * (1 + news.instant)))
      // The value shown for "this lap" reflects the news.
      holding.history[holding.history.length - 1] = holding.value
    }
  }
  log(ctx, 'headline', `${news.title}! ${news.text}`, news.emoji, { big: true })
}

/** A crime case against `owner`'s company: the owner must respond. */
function openCase(ctx: Ctx, owner: Player, h: Holding, mult: number, big?: boolean, tipsterId?: string) {
  const c = ctx.s.companies[h.companyId]
  const fine = Math.round(c.price * TUNING.crimeRate * mult * (hits(ctx.s, c)?.fineMult ?? 1))
  log(ctx, 'crime', flavor(ctx, big ? 'crimeBig' : 'crime', c), '🚨', { companyId: c.id, big, playerId: owner.id })
  ctx.s.phase = {
    kind: 'crimeDecision',
    companyId: c.id,
    ownerId: owner.id,
    ...(tipsterId ? { tipsterId } : {}),
    fine,
    failFine: fine * TUNING.crimeFailMult,
    escapeChance: crimeEscapeChance(c),
  }
}

/** The owner's part of a payout (+) or bill (−) after investors take theirs. */
function ownerCut(h: Holding, total: number): number {
  return total - h.stakes.reduce((sum, st) => sum + Math.round(total * st.pct), 0) - Math.round(total * (h.float ?? 0))
}

/** Investors' parts of a payout or bill. Bills are capped at their cash: nobody goes broke off-turn for a stake. */
function payInvestors(ctx: Ctx, h: Holding, total: number, kind: EventKind, text: string) {
  for (const st of h.stakes) {
    const inv = playerById(ctx.s, st.playerId)
    let part = Math.round(total * st.pct)
    if (part < 0) part = -Math.min(-part, Math.max(0, inv.cash))
    if (!part) continue
    inv.cash += part
    log(ctx, kind, text, kind === 'stakeCharge' ? '🧾' : '🤝', { amount: part, companyId: h.companyId, playerId: inv.id })
  }
}

function removeHolding(ctx: Ctx, owner: Player, companyId: string, investorsLose: boolean) {
  const h = owner.holdings.find((x) => x.companyId === companyId)
  owner.holdings = owner.holdings.filter((x) => x.companyId !== companyId)
  if (h && investorsLose) {
    for (const st of h.stakes) {
      log(ctx, 'stakeLost', `${ctx.s.companies[companyId].name} was forfeited — your stake is gone.`, '💨', {
        companyId,
        playerId: st.playerId,
      })
    }
  }
  // Back to the open market at a random spot in the startup deck.
  const draw = ctx.s.decks.startup.draw
  draw.splice(Math.floor(ctx.events.next() * (draw.length + 1)), 0, companyId)
}

function drawContract(ctx: Ctx, p: Player): boolean {
  if (p.contracts.length >= TUNING.contractHand) return false
  const deck = ctx.s.decks.contracts
  if (!deck.draw.length) {
    deck.draw = shuffle(deck.discard, ctx.decks)
    deck.discard = []
  }
  const card = deck.draw.shift()
  if (!card) return false
  p.contracts.push(card)
  const sector = SECTORS[card.sector]
  log(ctx, 'contract', `Signed a ${sector.label} contract worth $${card.value}.`, '📜', {
    playerId: p.id,
  })
  return true
}

/** Income hit company c: everyone holding a contract in its sector cashes one in. */
function redeemContracts(ctx: Ctx, c: Company, big: boolean) {
  for (const p of ctx.s.players) {
    if (p.status === 'bankrupt') continue
    const i = p.contracts.findIndex((k) => k.sector === c.sector)
    if (i < 0) continue
    const [card] = p.contracts.splice(i, 1)
    ctx.s.decks.contracts.discard.push(card)
    const amount = card.value * (big ? TUNING.contractBigMult : 1) * (hits(ctx.s, c)?.contractMult ?? 1)
    log(ctx, 'contractPaid', `${SECTORS[c.sector].label} contract delivers, thanks to ${c.name}.`, '📜', {
      amount,
      companyId: c.id,
      playerId: p.id,
      big,
    })
  }
}

function drawCard(ctx: Ctx, deckName: 'income' | 'tax' | 'crime'): ValueCard {
  const deck: Deck<ValueCard> = ctx.s.decks[deckName]
  if (!deck.draw.length) {
    deck.draw = shuffle(deck.discard, ctx.decks)
    deck.discard = []
  }
  const card = deck.draw.shift()!
  deck.discard.push(card)
  return card
}

function flavor(ctx: Ctx, event: FlavorEvent, c: Company): string {
  const pool = FLAVOR[event][c.sector] ?? FLAVOR[event].generic!
  return pick(pool, ctx.events).replaceAll('{Company}', c.name)
}

function log(ctx: Ctx, kind: EventKind, text: string, emoji: string, extra: Partial<GameEvent> = {}) {
  const { s } = ctx
  s.events.push({ seq: s.events.length, turn: s.turn, playerId: currentPlayer(s).id, kind, text, emoji, ...extra })
}
