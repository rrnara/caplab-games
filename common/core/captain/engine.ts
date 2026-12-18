// Captain rules engine. Pure: applyAction(state, action) returns a new state and never
// mutates its input. All randomness comes from seeded streams stored in the state.
import { scaleGoal, type GameGoal, type GoalTargets } from '../goal'
import { createRng, deriveSeed, pickWeighted, rollDie, type Rng } from '../rng'
import type { PersonaId } from '../personas'
import {
  BASIC_SHIELD,
  BASIC_WEAPON,
  buildRoutes,
  CARDS,
  DEFAULT_SETTINGS,
  DIFFICULTY,
  GOODS,
  mapById,
  SEA_EVENTS,
  STARTER_CARDS,
  TUNING,
  UPGRADE_INFO,
  type SeaEvent,
} from './config'
import type {
  Action,
  CardDef,
  Cargo,
  EventKind,
  Exchange,
  GameEvent,
  GameState,
  Offer,
  Phase,
  Player,
  Quality,
  Route,
  Settings,
  Upgrade,
} from './types'

export interface PlayerSetup {
  name: string
  persona?: PersonaId
}

/** Admiral gold per goal length, relative to the map's own (see scaleGoal). */
const GOAL_TARGETS: GoalTargets = {
  classic: { short: 0.77, standard: 1, long: 1.7, epic: 2.8 },
  race: { short: 0.6, standard: 0.73, long: 1.1, epic: 2.05 },
}

/** Apply a chosen goal (mode and length) on top of the map's settings. */
function withGoal(base: Settings, goal?: GameGoal): Settings {
  if (!goal) return base
  const { length, target } = scaleGoal(goal, { length: base.rounds, target: base.admiralGold }, GOAL_TARGETS, 50)
  return { ...base, rounds: length, admiralGold: target, goal }
}

/** A map's settings under a goal (for describing the choice before a game starts). */
export const settingsForGoal = (goal: GameGoal, mapId?: string) => withGoal({ ...DEFAULT_SETTINGS, ...mapById(mapId).settings }, goal)

export function createGame(opts: { players: PlayerSetup[]; seed: number; mapId?: string; settings?: Partial<Settings>; goal?: GameGoal }): GameState {
  const n = opts.players.length
  if (n < 2 || n > 4) throw new Error('Captain needs 2–4 captains')
  const map = mapById(opts.mapId)
  const starts = map.starts[n]
  const s: GameState = {
    version: 1,
    seed: opts.seed >>> 0,
    mapId: map.id,
    settings: withGoal({ ...DEFAULT_SETTINGS, ...map.settings, ...opts.settings }, opts.goal),
    ports: map.ports,
    routes: buildRoutes(map),
    players: opts.players.map(
      (p, i): Player => ({
        id: `p${i}`,
        name: p.name,
        persona: p.persona,
        gold: TUNING.startGold,
        ship: {
          hold: TUNING.startHold,
          speed: 0,
          hullMax: TUNING.startHull,
          hull: TUNING.startHull,
          upgrades: { hold: 0, speed: 0, hull: 0 },
        },
        at: { kind: 'port', port: starts[i] },
        heading: null,
        cargo: [],
        cards: [...STARTER_CARDS],
        safeUntil: 0,
        stats: { delivered: 0, raidsWon: 0, raidsLost: 0, plunder: 0, crits: 0, puzzles: 0 },
      }),
    ),
    current: 0,
    round: 1,
    turn: 1,
    phase: { kind: 'awaitRoll' },
    lastRoll: null,
    events: [],
    raids: 0,
    sailed: null,
    rng: {
      dice: deriveSeed(opts.seed, 'dice'),
      events: deriveSeed(opts.seed, 'events'),
      market: deriveSeed(opts.seed, 'market'),
    },
    worthLog: [],
  }
  s.worthLog.push(s.players.map((p) => netWorth(s, p)))
  const ctx = context(s)
  startTurn(ctx)
  return finish(ctx)
}

// ─── Lookups ───────────────────────────────────────────────────────────────────
export const currentPlayer = (s: GameState) => s.players[s.current]
export const playerById = (s: GameState, id: string) => s.players.find((p) => p.id === id)!
export const portById = (s: GameState, id: string) => s.ports.find((p) => p.id === id)!
export const routeById = (s: GameState, id: string) => s.routes.find((r) => r.id === id)!
export const routesFrom = (s: GameState, port: string) => s.routes.filter((r) => r.a === port || r.b === port)
export const otherEnd = (r: Route, port: string) => (r.a === port ? r.b : r.a)
export const routeBetween = (s: GameState, a: string, b: string) =>
  s.routes.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a))

/** Who has to decide right now. Off-turn: the defender in a duel, a human reading a raid result. */
export function actingPlayer(s: GameState): Player {
  const ph = s.phase
  if (ph.kind === 'duel') return playerById(s, ph.attack ? ph.defenderId : ph.attackerId)
  if (ph.kind === 'duelOver') {
    const a = playerById(s, ph.attackerId)
    const d = playerById(s, ph.defenderId)
    return !a.persona ? a : !d.persona ? d : a
  }
  return currentPlayer(s)
}

/** Shortest sailing distance in steps between two ports. */
export function distance(s: GameState, from: string, to: string): number {
  return dijkstra(s, from)[to] ?? Infinity
}

function dijkstra(s: GameState, from: string): Record<string, number> {
  const dist: Record<string, number> = { [from]: 0 }
  const done = new Set<string>()
  for (;;) {
    let u: string | null = null
    for (const k of Object.keys(dist)) if (!done.has(k) && (u === null || dist[k] < dist[u])) u = k
    if (u === null) return dist
    done.add(u)
    for (const r of routesFrom(s, u)) {
      const v = otherEnd(r, u)
      const d = dist[u] + r.length
      if (dist[v] === undefined || d < dist[v]) dist[v] = d
    }
  }
}

/** The neighbouring port to sail to next on the shortest way from `from` to `to`. */
export function nextHop(s: GameState, from: string, to: string): string | null {
  if (from === to) return null
  const dTo = dijkstra(s, to)
  let best: string | null = null
  let bestD = Infinity
  for (const r of routesFrom(s, from)) {
    const v = otherEnd(r, from)
    const d = r.length + (dTo[v] ?? Infinity)
    if (d < bestD) {
      bestD = d
      best = v
    }
  }
  return best
}

/** Position along a route counted from its `a` end (for raid range and drawing). */
export function stepFromA(s: GameState, p: Player): { route: Route; step: number } | null {
  if (p.at.kind !== 'sea') return null
  const route = routeById(s, p.at.route)
  return { route, step: p.at.from === route.a ? p.at.step : route.length - p.at.step }
}

export const isBasic = (cardId: string) => cardId === BASIC_WEAPON || cardId === BASIC_SHIELD
export const cargoUsed = (p: Player) => p.cargo.reduce((n, c) => n + c.size, 0)
export const holdFree = (p: Player) => p.ship.hold - cargoUsed(p)
export const weaponsOf = (p: Player) => p.cards.filter((c) => CARDS[c].kind === 'weapon')
export const shieldsOf = (p: Player) => p.cards.filter((c) => CARDS[c].kind === 'shield')

/** Cards a captain can still play this raid (each owned card once; the basic card any time). */
export function playable(p: Player, kind: 'weapon' | 'shield', used: string[]): string[] {
  const own = p.cards.filter((c) => CARDS[c].kind === kind && !used.includes(c))
  return [...own, kind === 'weapon' ? BASIC_WEAPON : BASIC_SHIELD]
}

export const upgradePrice = (p: Player, u: Upgrade) => TUNING.upgradeCost[u][p.ship.upgrades[u]] ?? null
export const repairCost = (p: Player) => (p.ship.hullMax - p.ship.hull) * TUNING.repairPerHull

export function netWorth(s: GameState, p: Player): number {
  const cargo = p.cargo.reduce((n, c) => n + c.reward * TUNING.cargoValue, 0)
  const cards = p.cards.reduce((n, c) => n + CARDS[c].cost * TUNING.assetValue, 0)
  let ups = 0
  for (const u of Object.keys(p.ship.upgrades) as Upgrade[])
    for (let i = 0; i < p.ship.upgrades[u]; i++) ups += TUNING.upgradeCost[u][i] * TUNING.assetValue
  return Math.round(p.gold + cargo + cards + ups - repairCost(p))
}

/**
 * Rivals the current player could raid: at sea on the same route, not protected, and either
 * sailed past this move (`passed`: the stretch covered, counted from the route's `a` end) or
 * within range of where the ship stopped.
 */
export function raidTargets(s: GameState, p: Player, passed?: [number, number]): Player[] {
  const me = stepFromA(s, p)
  if (!me) return []
  const lo = Math.min(me.step, ...(passed ?? [])) - TUNING.raidRange
  const hi = Math.max(me.step, ...(passed ?? [])) + TUNING.raidRange
  const range = TUNING.raidRange
  return s.players.filter((o) => {
    if (o.id === p.id || o.safeUntil > s.round) return false
    const them = stepFromA(s, o)
    if (!them) return false
    if (them.route.id === me.route.id) return them.step >= lo && them.step <= hi
    // Different routes meeting at a port: close if both are near that port.
    for (const port of [me.route.a, me.route.b]) {
      if (port !== them.route.a && port !== them.route.b) continue
      const mine = port === me.route.a ? me.step : me.route.length - me.step
      const theirs = port === them.route.a ? them.step : them.route.length - them.step
      if (mine + theirs <= range + 1) return true
    }
    return false
  })
}

/** Puzzle seed for one side of one exchange: both sides of every duel get distinct, reproducible boards. */
export const duelSeed = (s: GameState, raid: number, exchange: number, role: 'attack' | 'defend') =>
  deriveSeed(s.seed, `duel:${raid}:${exchange}:${role}`)

export const cardDifficulty = (c: CardDef) => DIFFICULTY[c.tier]

// ─── Legal actions ─────────────────────────────────────────────────────────────
export function legalActions(s: GameState): Action[] {
  const ph = s.phase
  const p = actingPlayer(s)
  switch (ph.kind) {
    case 'port': {
      const out: Action[] = []
      for (const c of ph.cargo) if (c.size <= holdFree(p)) out.push({ type: 'takeCargo', cargoId: c.id })
      for (const o of ph.offers) if (canBuy(p, o)) out.push({ type: 'buy', offerId: o.id })
      if (p.ship.hull < p.ship.hullMax && p.gold >= TUNING.repairPerHull) out.push({ type: 'repair' })
      if (ph.rolled) out.push({ type: 'endTurn' })
      else if (p.at.kind === 'port') for (const r of routesFrom(s, p.at.port)) out.push({ type: 'setCourse', to: otherEnd(r, p.at.port) })
      return out
    }
    case 'awaitRoll':
      return [{ type: 'roll' }]
    case 'raidChoice':
      return [...ph.targets.map((t): Action => ({ type: 'raid', targetId: t })), { type: 'noRaid' }]
    case 'challenge':
      return [...(['crit', 'ok', 'miss'] as Quality[]).map((q): Action => ({ type: 'challenge', quality: q })), { type: 'skip' }]
    case 'duel': {
      const attacking = !ph.attack
      const cards = playable(p, attacking ? 'weapon' : 'shield', attacking ? ph.usedA : ph.usedD)
      const out: Action[] = []
      for (const c of cards) for (const q of ['crit', 'ok', 'miss'] as Quality[]) out.push({ type: 'duelPlay', cardId: c, quality: q })
      if (!attacking && ph.exchange > 1) out.push({ type: 'surrender' })
      return out
    }
    case 'duelOver':
      return [{ type: 'ack' }]
    case 'gameOver':
      return []
  }
}

function canBuy(p: Player, o: Offer): boolean {
  if (p.gold < o.price) return false
  if (o.kind === 'upgrade') return p.ship.upgrades[o.upgrade] < TUNING.upgradeMax
  const c = CARDS[o.cardId]
  if (p.cards.includes(c.id)) return false
  return c.kind === 'weapon' ? weaponsOf(p).length < TUNING.maxWeapons : shieldsOf(p).length < TUNING.maxShields
}

const same = (a: Action, b: Action) => JSON.stringify(a) === JSON.stringify(b)

// ─── Apply ─────────────────────────────────────────────────────────────────────
interface Ctx {
  s: GameState
  dice: Rng
  events: Rng
  market: Rng
}

function context(s: GameState): Ctx {
  return { s, dice: createRng(s.rng.dice), events: createRng(s.rng.events), market: createRng(s.rng.market) }
}

function finish(ctx: Ctx): GameState {
  ctx.s.rng = { dice: ctx.dice.state, events: ctx.events.state, market: ctx.market.state }
  return ctx.s
}

/** Hints most a captain can buy for the next puzzle, given their gold. */
export const hintsAffordable = (p: Player) => Math.min(TUNING.maxHints, Math.floor(Math.max(0, p.gold) / TUNING.hintCost))

export function applyAction(state: GameState, action: Action): GameState {
  // Hints ride along on a puzzle result; legality is checked on the result itself.
  const hints = 'hints' in action ? (action.hints ?? 0) : 0
  const core = hints || 'hints' in action ? (({ hints: _h, ...rest }) => rest)(action as Action & { hints?: number }) : action
  if (!legalActions(state).some((a) => same(a, core as Action))) throw new Error(`Illegal action ${JSON.stringify(action)} in ${state.phase.kind}`)
  if (!Number.isInteger(hints) || hints < 0 || hints > hintsAffordable(actingPlayer(state)))
    throw new Error(`Can't buy ${hints} hints`)
  const s: GameState = JSON.parse(JSON.stringify(state))
  const ctx = context(s)
  const p = actingPlayer(s)
  if (hints) {
    p.gold -= hints * TUNING.hintCost
    log(ctx, 'hint', p.id, `${p.name} buys ${hints === 1 ? 'a hint' : `${hints} hints`}.`, '💡', { amount: hints * TUNING.hintCost })
  }
  switch (action.type) {
    case 'takeCargo':
      takeCargo(ctx, p, action.cargoId)
      break
    case 'buy':
      buy(ctx, p, action.offerId)
      break
    case 'repair':
      repair(ctx, p)
      break
    case 'setCourse':
      setCourse(ctx, p, action.to)
      break
    case 'endTurn':
      endTurn(ctx)
      break
    case 'roll':
      roll(ctx, p)
      break
    case 'raid':
      startRaid(ctx, p, action.targetId)
      break
    case 'noRaid':
      endTurn(ctx)
      break
    case 'challenge':
      resolveChallenge(ctx, p, action.quality)
      break
    case 'skip':
      log(ctx, 'challenge', p.id, `${p.name} sails past.`, '⛵')
      afterMove(ctx, p)
      break
    case 'duelPlay':
      duelPlay(ctx, p, action.cardId, action.quality)
      break
    case 'surrender':
      surrender(ctx)
      break
    case 'ack':
      endTurn(ctx)
      break
  }
  return finish(ctx)
}

function log(ctx: Ctx, kind: EventKind, playerId: string, text: string, emoji: string, extra: Partial<GameEvent> = {}) {
  ctx.s.events.push({ kind, playerId, text, emoji, turn: ctx.s.turn, ...extra })
}

// ─── Turn flow ─────────────────────────────────────────────────────────────────
function startTurn(ctx: Ctx) {
  const p = currentPlayer(ctx.s)
  if (p.at.kind === 'port') enterPort(ctx, p, false)
  else ctx.s.phase = { kind: 'awaitRoll' }
}

function enterPort(ctx: Ctx, p: Player, rolled: boolean) {
  if (p.at.kind !== 'port') return
  ctx.s.phase = { kind: 'port', rolled, offers: storeOffers(ctx, p), cargo: cargoOffers(ctx, p.at.port) }
}

function cargoOffers(ctx: Ctx, port: string): Cargo[] {
  const { s, market } = ctx
  const others = s.ports.filter((x) => x.id !== port)
  const out: Cargo[] = []
  for (let i = 0; i < TUNING.cargoOffers; i++) {
    const to = others[Math.floor(market.next() * others.length)].id
    const g = GOODS[Math.floor(market.next() * GOODS.length)]
    const size: 1 | 2 = market.next() < 0.3 ? 2 : 1
    const dist = distance(s, port, to)
    const reward = Math.round(((TUNING.cargoBase + TUNING.cargoPerStep * dist) * g.mult * (size === 2 ? 1.8 : 1)) / 5) * 5
    out.push({ id: `c${s.turn}-${i}`, goods: g.goods, emoji: g.emoji, from: port, to, size, reward })
  }
  return out
}

function storeOffers(ctx: Ctx, p: Player): Offer[] {
  const { market } = ctx
  const cards = Object.values(CARDS).filter((c) => c.tier !== 'basic' && !p.cards.includes(c.id))
  const ups = (Object.keys(UPGRADE_INFO) as Upgrade[]).filter((u) => p.ship.upgrades[u] < TUNING.upgradeMax)
  const out: Offer[] = []
  const tierWeight = { basic: 0, common: 3, rare: 2, legendary: 1 }
  for (let i = 0; i < TUNING.storeOffers; i++) {
    const wantUpgrade = ups.length && (market.next() < 0.4 || !cards.length)
    if (wantUpgrade) {
      const u = ups.splice(Math.floor(market.next() * ups.length), 1)[0]
      out.push({ id: `o${ctx.s.turn}-${i}`, kind: 'upgrade', upgrade: u, price: upgradePrice(p, u)! })
    } else if (cards.length) {
      const c = pickWeighted(cards, (x) => tierWeight[x.tier], market)
      cards.splice(cards.indexOf(c), 1)
      out.push({ id: `o${ctx.s.turn}-${i}`, kind: 'card', cardId: c.id, price: c.cost })
    }
  }
  return out
}

function takeCargo(ctx: Ctx, p: Player, id: string) {
  const ph = ctx.s.phase
  if (ph.kind !== 'port') return
  const c = ph.cargo.find((x) => x.id === id)!
  ph.cargo = ph.cargo.filter((x) => x.id !== id)
  p.cargo.push(c)
  log(ctx, 'cargo', p.id, `${p.name} loads ${c.goods} for ${portById(ctx.s, c.to).name} (${c.reward}g).`, c.emoji)
}

function buy(ctx: Ctx, p: Player, id: string) {
  const ph = ctx.s.phase
  if (ph.kind !== 'port') return
  const o = ph.offers.find((x) => x.id === id)!
  ph.offers = ph.offers.filter((x) => x.id !== id)
  p.gold -= o.price
  if (o.kind === 'card') {
    p.cards.push(o.cardId)
    const c = CARDS[o.cardId]
    log(ctx, 'buy', p.id, `${p.name} buys ${c.name}.`, c.emoji, { amount: o.price })
  } else {
    p.ship.upgrades[o.upgrade]++
    if (o.upgrade === 'hold') p.ship.hold += TUNING.upgradeGain.hold
    if (o.upgrade === 'speed') p.ship.speed += TUNING.upgradeGain.speed
    if (o.upgrade === 'hull') {
      p.ship.hullMax += TUNING.upgradeGain.hull
      p.ship.hull += TUNING.upgradeGain.hull
    }
    const u = UPGRADE_INFO[o.upgrade]
    log(ctx, 'buy', p.id, `${p.name} fits ${u.name.toLowerCase()} (${u.text}).`, u.emoji, { amount: o.price })
  }
}

function repair(ctx: Ctx, p: Player) {
  const n = Math.min(p.ship.hullMax - p.ship.hull, Math.floor(p.gold / TUNING.repairPerHull))
  p.ship.hull += n
  p.gold -= n * TUNING.repairPerHull
  log(ctx, 'repair', p.id, `${p.name} repairs ${n} hull.`, '🔧', { amount: n * TUNING.repairPerHull })
}

function setCourse(ctx: Ctx, p: Player, to: string) {
  const ph = ctx.s.phase
  if (ph.kind !== 'port') return
  p.heading = to
  log(ctx, 'course', p.id, `${p.name} sets course for ${portById(ctx.s, to).name}.`, '🧭')
  ctx.s.phase = { kind: 'awaitRoll' }
}

function roll(ctx: Ctx, p: Player) {
  const { s } = ctx
  const r = rollDie(ctx.dice)
  s.lastRoll = r
  const steps = r + p.ship.speed * TUNING.speedStep
  if (p.at.kind === 'port') {
    const route = routeBetween(s, p.at.port, p.heading!)!
    p.at = { kind: 'sea', route: route.id, from: p.at.port, step: 0 }
  }
  if (p.at.kind !== 'sea') return
  const route = routeById(s, p.at.route)
  const to = otherEnd(route, p.at.from)
  log(ctx, 'roll', p.id, `${p.name} rolls ${r}${p.ship.speed ? ` +${p.ship.speed}` : ''}.`, '🎲', { amount: r })
  if (p.at.step + steps >= route.length) return arrive(ctx, p, to)
  const startA = p.at.from === route.a ? p.at.step : route.length - p.at.step
  p.at.step += steps
  const fromA = p.at.from === route.a ? p.at.step : route.length - p.at.step
  s.sailed = [startA, fromA]
  if (route.cells[fromA] === 'event') return seaEvent(ctx, p, route)
  afterMove(ctx, p)
}

function arrive(ctx: Ctx, p: Player, port: string) {
  const { s } = ctx
  p.at = { kind: 'port', port }
  p.heading = null
  log(ctx, 'arrive', p.id, `${p.name} docks at ${portById(s, port).name}.`, '⚓')
  for (const c of p.cargo.filter((x) => x.to === port)) {
    p.gold += c.reward
    p.stats.delivered++
    log(ctx, 'deliver', p.id, `${p.name} delivers ${c.goods}: +${c.reward}g.`, c.emoji, { amount: c.reward, big: c.reward >= 200 })
  }
  p.cargo = p.cargo.filter((x) => x.to !== port)
  enterPort(ctx, p, true)
}

function seaEvent(ctx: Ctx, p: Player, route: Route) {
  const e = pickWeighted(SEA_EVENTS, (x) => (route.rough ? x.rough : x.calm), ctx.events)
  const stake = route.rough ? 1.5 : 1
  if (e.kind === 'challenge') {
    ctx.s.phase = {
      kind: 'challenge',
      eventId: e.id,
      puzzle: e.puzzle!,
      difficulty: e.difficulty!,
      seed: deriveSeed(ctx.s.seed, `challenge:${ctx.s.events.length}`),
    }
    log(ctx, 'challenge', p.id, `${e.title}! ${e.text}`, e.emoji)
    return
  }
  if (e.gold) {
    const g = Math.round(e.gold * stake)
    p.gold += g
    log(ctx, 'prize', p.id, `${e.title}: +${g}g.`, e.emoji, { amount: g })
  }
  if (e.hull && e.hull > 0) {
    const h = Math.min(e.hull, p.ship.hullMax - p.ship.hull)
    p.ship.hull += h
    log(ctx, 'prize', p.id, `${e.title}: +${h} hull.`, e.emoji)
  }
  if (e.hull && e.hull < 0) {
    const h = Math.min(-Math.round(e.hull * stake), p.ship.hull - 1)
    p.ship.hull -= h
    log(ctx, 'hazard', p.id, `${e.title}: −${h} hull.`, e.emoji)
  }
  if (e.goldShare) {
    const g = Math.round(p.gold * e.goldShare)
    p.gold -= g
    log(ctx, 'hazard', p.id, `${e.title}: −${g}g.`, e.emoji, { amount: g })
  }
  afterMove(ctx, p)
}

export const seaEventById = (id: string): SeaEvent => SEA_EVENTS.find((e) => e.id === id)!

function resolveChallenge(ctx: Ctx, p: Player, q: Quality) {
  const ph = ctx.s.phase
  if (ph.kind !== 'challenge') return
  const e = seaEventById(ph.eventId)
  const route = stepFromA(ctx.s, p)?.route
  const stake = route?.rough ? 1.5 : 1
  p.stats.puzzles++
  if (q === 'crit') p.stats.crits++
  if (q === 'miss') {
    const h = Math.min(-Math.round(e.reward!.missHull * stake), p.ship.hull - 1)
    p.ship.hull -= h
    log(ctx, 'challenge', p.id, `${p.name} fails the ${e.title.toLowerCase()}${h ? `: −${h} hull` : ''}.`, '💢')
  } else {
    const g = Math.round(e.reward![q] * stake)
    p.gold += g
    log(ctx, 'challenge', p.id, `${p.name} ${q === 'crit' ? 'aces' : 'clears'} the ${e.title.toLowerCase()}: +${g}g!`, q === 'crit' ? '🌟' : '✅', {
      amount: g,
      big: q === 'crit',
    })
  }
  afterMove(ctx, p)
}

function afterMove(ctx: Ctx, p: Player) {
  const targets = raidTargets(ctx.s, p, ctx.s.sailed ?? undefined)
  ctx.s.sailed = null
  if (targets.length) ctx.s.phase = { kind: 'raidChoice', targets: targets.map((t) => t.id) }
  else endTurn(ctx)
}

// ─── Raids ─────────────────────────────────────────────────────────────────────
function startRaid(ctx: Ctx, p: Player, targetId: string) {
  const { s } = ctx
  s.raids++
  const t = playerById(s, targetId)
  log(ctx, 'raid', p.id, `${p.name} raids ${t.name}!`, '⚔️', { big: true })
  s.phase = { kind: 'duel', attackerId: p.id, defenderId: t.id, exchange: 1, usedA: [], usedD: [], burn: 0, history: [], raid: s.raids }
}

function duelPlay(ctx: Ctx, p: Player, cardId: string, quality: Quality) {
  const ph = ctx.s.phase
  if (ph.kind !== 'duel') return
  p.stats.puzzles++
  if (quality === 'crit') p.stats.crits++
  if (!ph.attack) ph.attack = { cardId, quality }
  else {
    ph.defend = { cardId, quality }
    resolveExchange(ctx)
  }
}

const QUALITY_TEXT: Record<Quality, string> = { crit: 'critical!', ok: 'solid', miss: 'fumbled' }

/** The numbers for one exchange (pure, used by the engine and bots). */
export function exchangeOutcome(
  attack: { cardId: string; quality: Quality },
  defend: { cardId: string; quality: Quality },
  burnIn: number,
  defenderGold: number,
): Omit<Exchange, 'attackCard' | 'defendCard' | 'attackQ' | 'defendQ'> {
  const A = CARDS[attack.cardId]
  const D = CARDS[defend.cardId]
  const qa = TUNING.qualityMult[attack.quality]
  const qd = TUNING.qualityMult[defend.quality]
  const dodged = !!D.dodge && defend.quality === 'crit'
  const block = D.dodge ? (defend.quality === 'ok' ? D.power : 0) : Math.round(D.power * qd)
  const hit = dodged ? 0 : Math.max(0, Math.round(A.power * qa) - block)
  const recoil = (D.reflect ? Math.round(D.reflect * qd) : 0) + (A.selfDamage ?? 0)
  return {
    damage: hit + burnIn,
    recoil,
    burn: A.burn && hit > 0 ? A.burn : 0,
    stolen: A.steal && hit > 0 ? Math.round(defenderGold * A.steal * qa) : 0,
    dodged,
  }
}

function resolveExchange(ctx: Ctx) {
  const { s } = ctx
  const ph = s.phase
  if (ph.kind !== 'duel' || !ph.attack || !ph.defend) return
  const a = playerById(s, ph.attackerId)
  const d = playerById(s, ph.defenderId)
  const out = exchangeOutcome(ph.attack, ph.defend, ph.burn, d.gold)
  const ex: Exchange = {
    attackCard: ph.attack.cardId,
    defendCard: ph.defend.cardId,
    attackQ: ph.attack.quality,
    defendQ: ph.defend.quality,
    ...out,
  }
  d.ship.hull = Math.max(0, d.ship.hull - ex.damage)
  a.ship.hull = Math.max(0, a.ship.hull - ex.recoil)
  d.gold -= ex.stolen
  a.gold += ex.stolen
  a.stats.plunder += ex.stolen
  ph.history.push(ex)
  if (!isBasic(ph.attack.cardId)) ph.usedA.push(ph.attack.cardId)
  if (!isBasic(ph.defend.cardId)) ph.usedD.push(ph.defend.cardId)

  const A = CARDS[ex.attackCard]
  const D = CARDS[ex.defendCard]
  const parts = [
    ex.dodged ? `${d.name} dodges!` : `${ex.damage} damage`,
    ex.recoil ? `${ex.recoil} back at ${a.name}` : '',
    ex.stolen ? `${ex.stolen}g grabbed` : '',
  ].filter(Boolean)
  log(
    ctx,
    'exchange',
    a.id,
    `${A.emoji} ${A.name} (${QUALITY_TEXT[ex.attackQ]}) vs ${D.emoji} ${D.name} (${QUALITY_TEXT[ex.defendQ]}): ${parts.join(', ')}.`,
    '⚔️',
    { amount: ex.damage },
  )

  if (d.ship.hull <= 0) return endRaid(ctx, 'sunk')
  if (a.ship.hull <= 0) return endRaid(ctx, 'attackerSunk')
  if (ph.exchange >= TUNING.exchanges) {
    const dealt = ph.history.reduce((n, x) => n + x.damage, 0)
    const taken = ph.history.reduce((n, x) => n + x.recoil, 0)
    return endRaid(ctx, dealt > taken ? 'plundered' : 'repelled')
  }
  ph.exchange++
  ph.attack = undefined
  ph.defend = undefined
  ph.burn = ex.burn
}

function surrender(ctx: Ctx) {
  endRaid(ctx, 'surrender')
}

/** Tow a sunk ship to the nearer end of its route (or keep it in port). */
function tow(s: GameState, p: Player) {
  const pos = stepFromA(s, p)
  if (pos) p.at = { kind: 'port', port: pos.step * 2 <= pos.route.length ? pos.route.a : pos.route.b }
  p.heading = null
  p.ship.hull = Math.max(1, Math.round(p.ship.hullMax * TUNING.towHull))
}

function endRaid(ctx: Ctx, outcome: 'sunk' | 'plundered' | 'repelled' | 'surrender' | 'attackerSunk') {
  const { s } = ctx
  const ph = s.phase
  if (ph.kind !== 'duel') return
  const a = playerById(s, ph.attackerId)
  const d = playerById(s, ph.defenderId)
  let gold = 0
  let cargo: Cargo | null = null
  if (outcome === 'sunk') {
    gold = Math.round(d.gold * TUNING.sinkPlunder)
    const best = [...d.cargo].sort((x, y) => y.reward - x.reward)[0]
    if (best) {
      d.cargo = d.cargo.filter((c) => c !== best)
      if (best.size <= holdFree(a)) {
        cargo = best
        a.cargo.push(best)
      } else gold += Math.round(best.reward / 2)
    }
    d.gold -= Math.min(d.gold, gold)
    a.gold += gold
    a.stats.raidsWon++
    a.stats.plunder += gold
    d.stats.raidsLost++
    tow(s, d)
    log(ctx, 'sunk', a.id, `${a.name} sinks ${d.name}'s ship! Plunder: ${gold}g${cargo ? ` and ${cargo.goods}` : ''}. ${d.name} is towed to ${portName(s, d)}.`, '🏴‍☠️', {
      amount: gold,
      big: true,
    })
  } else if (outcome === 'plundered') {
    const dealt = ph.history.reduce((n, x) => n + x.damage, 0)
    gold = Math.round(d.gold * Math.min(TUNING.lootCap, dealt * TUNING.lootPerDamage))
    if (dealt >= TUNING.seizeDamage) {
      const best = [...d.cargo].filter((c) => c.size <= holdFree(a)).sort((x, y) => y.reward - x.reward)[0]
      if (best) {
        cargo = best
        d.cargo = d.cargo.filter((c) => c !== best)
        a.cargo.push(best)
      }
    }
    d.gold -= gold
    a.gold += gold
    a.stats.raidsWon++
    a.stats.plunder += gold
    d.stats.raidsLost++
    log(ctx, 'plundered', a.id, `${a.name} out-guns ${d.name} and plunders ${gold}g${cargo ? ` and ${cargo.goods}` : ''}.`, '💰', {
      amount: gold,
      big: true,
    })
  } else if (outcome === 'attackerSunk') {
    gold = Math.round(a.gold * 0.15)
    a.gold -= gold
    d.gold += gold
    d.stats.raidsWon++
    a.stats.raidsLost++
    tow(s, a)
    log(ctx, 'sunk', d.id, `${d.name} fights off ${a.name} and sinks them! ${d.name} salvages ${gold}g.`, '🛡️', { amount: gold, big: true })
  } else if (outcome === 'surrender') {
    gold = Math.round(d.gold * TUNING.surrenderTribute)
    d.gold -= gold
    a.gold += gold
    a.stats.plunder += gold
    log(ctx, 'surrender', d.id, `${d.name} strikes their colours and pays ${a.name} ${gold}g.`, '🏳️', { amount: gold })
  } else {
    d.stats.raidsWon++
    log(ctx, 'repelled', d.id, `${d.name} holds out. The raid is over.`, '🛡️')
  }
  d.safeUntil = s.round + 2
  s.phase = { kind: 'duelOver', attackerId: a.id, defenderId: d.id, outcome, gold, cargo, history: ph.history }
}

const portName = (s: GameState, p: Player) => (p.at.kind === 'port' ? portById(s, p.at.port).name : 'port')

function endTurn(ctx: Ctx) {
  const { s } = ctx
  s.worthLog.push(s.players.map((p) => netWorth(s, p)))
  const rich = [...s.players].sort((a, b) => b.gold - a.gold)[0]
  if (s.settings.admiralGold !== null && rich.gold >= s.settings.admiralGold) {
    log(ctx, 'admiral', rich.id, `${rich.name} reaches ${s.settings.admiralGold}g and is named Admiral of the Fleet!`, '🎖️', { big: true })
    s.phase = { kind: 'gameOver', winnerId: rich.id, reason: 'admiral' }
    return
  }
  s.current = (s.current + 1) % s.players.length
  s.turn++
  if (s.current === 0) {
    s.round++
    if (s.round > s.settings.rounds) {
      const best = [...s.players].sort((a, b) => netWorth(s, b) - netWorth(s, a))[0]
      log(ctx, 'gameOver', best.id, `The voyage ends. ${best.name} has the richest fleet!`, '🏆', { big: true })
      s.phase = { kind: 'gameOver', winnerId: best.id, reason: 'rounds' }
      return
    }
    log(ctx, 'round', currentPlayer(s).id, `Round ${s.round} of ${s.settings.rounds}.`, '🔔')
  }
  startTurn(ctx)
}

export const phaseIs = <K extends Phase['kind']>(s: GameState, k: K): s is GameState & { phase: Extract<Phase, { kind: K }> } =>
  s.phase.kind === k
