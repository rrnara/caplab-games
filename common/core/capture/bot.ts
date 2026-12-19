// Computer rulers: utility scoring shaped by persona traits. Bots play by the same information
// rules as people: they never read a rival's hidden Shield or trap, only what's public (what that
// rival has bought, what attacks have revealed) and their own scouting reports.
import { plannedLength } from '../goal'
import { PERSONAS, type Traits } from '../personas'
import { botOdds, botQuality, PUZZLE_KINDS, puzzleSkill } from '../puzzles'
import { createRng, deriveSeed, type Rng } from '../rng'
import { BASIC_WEAPON, CARDS, DIFFICULTY, PERILS, TUNING } from './config'
import {
  actingPlayer,
  attackDamage,
  attackPuzzle,
  baseDefenseOf,
  capitalOf,
  defendPuzzle,
  suggestTrap,
  illegal,
  kingdomsHeld,
  neighbourTable,
  knownGarrison,
  landOptions,
  needFor,
  playerById,
  raidLoot,
  shieldsOwned,
  sureWin,
  weaponsOf,
} from './engine'
import type { Action, AttackMode, Cell, Difficulty, GameState, Player, PuzzleKind, Quality, Trap } from './types'

const traitsOf = (p: Player): Traits => PERSONAS[p.persona ?? 'lion'].traits
const QS: Quality[] = ['crit', 'ok', 'miss']

/** Rounds still worth planning for. */
function roundsLeft(s: GameState) {
  const total = s.settings.goal?.mode === 'race' ? Math.max(plannedLength(s.settings.rounds, s.settings.goal), s.round + 4) : s.settings.rounds
  return Math.max(1, total - s.round + 1)
}

/** Gold-equivalent worth of owning a square for the rest of the game. */
function squareValue(s: GameState, c: Cell, t: Traits) {
  const terrain = c.terrain === 'peril' ? 'plain' : c.terrain
  const income = TUNING.income[terrain] * Math.min(roundsLeft(s), 12) * (0.6 + 0.6 * t.economicFocus)
  const tower = terrain === 'tower' ? 70 : 0
  return income + TUNING.landScore[terrain] * 22 + tower
}

/** What this bot believes defends a square (public facts plus its own scouting). */
function believedDefense(s: GameState, c: Cell, me: Player): { shield: number; trap: Trap | null | 'unknown' } {
  const g = knownGarrison(s, c, me)
  if (!g.present) return { shield: 0, trap: null }
  if (g.shield) return { shield: CARDS[g.shield].power, trap: g.trap ?? null }
  // Face-down: guess the average of what the owner owns.
  const owner = playerById(s, c.owner!)
  const owned = shieldsOwned(s, owner)
  const avg = owned.length ? owned.reduce((n, id) => n + CARDS[id].power, 0) / owned.length : 3
  return { shield: avg, trap: 'unknown' }
}

/** Chance of each grade at a puzzle, for this bot. */
function oddsFor(s: GameState, me: Player, cell: number, mode: AttackMode, cardId: string, trap: Trap | null | 'unknown') {
  const skill = puzzleSkill(traitsOf(me))
  if (mode === 'peril') return botOdds(PERILS[s.cells[cell].peril!].difficulty, skill)
  if (trap === 'unknown') return botOdds(2, skill)
  if (trap) return botOdds(trap.difficulty, skill)
  return botOdds(DIFFICULTY[CARDS[cardId].tier], skill)
}

interface Plan {
  mode: AttackMode
  cardId: string
  ev: number
}

/** Best attack on a square, by expected gold-equivalent. */
function bestAttack(s: GameState, me: Player, cell: number, t: Traits): Plan | null {
  const c = s.cells[cell]
  const modes = landOptions(s, me, cell)
  const belief = believedDefense(s, c, me)
  let best: Plan | null = null
  for (const mode of modes)
    for (const cardId of weaponsOf(me)) {
      const W = CARDS[cardId]
      const odds = oddsFor(s, me, cell, mode, cardId, belief.trap)
      const defense = mode === 'siege' ? Math.floor(belief.shield * TUNING.siegeShield) : baseDefenseOf(s, cell) + belief.shield
      const need = needFor(defense, mode)
      let ev = 0
      if (sureWin(s, cell, mode, cardId)) ev = gain(s, me, c, mode, cardId, t, need)
      else
        for (const q of QS) {
          const dmg = attackDamage(cardId, q, mode)
          const win = mode === 'siege' ? dmg - defense : dmg - need
          const p = odds[q]
          if (mode === 'siege') ev += p * gain(s, me, c, mode, cardId, t, Math.max(0, win))
          else if (win >= 0) ev += p * gain(s, me, c, mode, cardId, t, 0)
          else ev -= p * loss(me, c, mode, cardId)
        }
      // Prefer cheaper weapons for the same result: a lost card costs something.
      ev -= W.cost * 0.02
      if (!best || ev > best.ev) best = { mode, cardId, ev }
    }
  return best
}

function gain(s: GameState, me: Player, c: Cell, mode: AttackMode, cardId: string, t: Traits, siegeHit: number) {
  const W = CARDS[cardId]
  if (mode === 'peril') return PERILS[c.peril!].plunder + squareValue(s, c, t) * 0.5
  const owner = c.owner ? playerById(s, c.owner) : null
  const lead = owner ? Math.max(0, leaderBias(s, owner)) : 0
  if (mode === 'raid') return Math.min(owner?.gold ?? 0, raidLoot(c) * (W.loot ?? 1)) * (0.5 + t.aggression)
  if (mode === 'conquer') {
    const capital = c.terrain === 'kingdom' ? 500 : 0
    return (squareValue(s, c, t) * 1.4 + capital) * (0.5 + t.aggression) * (1 + lead)
  }
  // Siege: progress toward a capital, worth more the closer it is to falling.
  const fort = c.fort ?? TUNING.fortStart
  if (siegeHit <= 0) return 0
  // Taking a second capital wins outright, so a capital is worth a great deal.
  const prize = s.settings.kingdomWin && kingdomsHeld(s, me.id) >= 1 ? 1600 : 700
  if (siegeHit >= fort) return prize * (0.6 + t.opportunism)
  const weak = 1 - fort / TUNING.fortMax
  return (siegeHit / fort) * prize * 0.45 * (0.4 + t.aggression + t.opportunism * weak)
}

function loss(me: Player, c: Cell, mode: AttackMode, cardId: string) {
  const W = CARDS[cardId]
  const spikes = c.garrison && c.garrison.revealed ? (CARDS[c.garrison.shield].spikes ?? 0) : 10
  if (mode === 'conquer' && cardId !== BASIC_WEAPON) return W.cost * 0.6 + spikes
  return spikes + 5
}

/** How far a rival is ahead of the field (0 when level), to gang up on the leader. */
function leaderBias(s: GameState, p: Player) {
  const scores = s.players.map((x) => s.cells.filter((c) => c.owner === x.id).length)
  const mine = s.cells.filter((c) => c.owner === p.id).length
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length
  return avg ? (mine - avg) / avg : 0
}

export function chooseBotAction(s: GameState): Action {
  const p = actingPlayer(s)
  const t = traitsOf(p)
  const ph = s.phase
  const rng = createRng(deriveSeed(s.seed, `bot:${s.events.length}:${ph.kind}:${p.id}`))
  switch (ph.kind) {
    case 'awaitRoll':
      return { type: 'roll' }
    case 'move':
      return chooseMove(s, p, t, ph.targets, rng)
    case 'land': {
      const plan = bestAttack(s, p, ph.cell, t)
      if (!plan || plan.ev <= 0) return { type: 'leave' }
      if (sureWin(s, ph.cell, plan.mode, plan.cardId)) return { type: 'attack', mode: plan.mode, cardId: plan.cardId }
      const { trap } = attackPuzzle(s, ph.cell, plan.cardId, plan.mode)
      return { type: 'attack', mode: plan.mode, cardId: plan.cardId, quality: botQuality(rng, trap.difficulty, puzzleSkill(t)) }
    }
    case 'defend': {
      // Only people defend live; a bot here just plays the odds.
      const d = defendPuzzle(s, ph.pending.cell)
      return { type: 'defend', quality: botQuality(rng, d.difficulty, puzzleSkill(t)) }
    }
    case 'attackOver':
      return { type: 'ack' }
    case 'market':
      return chooseMarket(s, p, t, rng)
    case 'gameOver':
      throw new Error('game over')
  }
}

function chooseMove(s: GameState, p: Player, t: Traits, targets: number[], rng: Rng): Action {
  let best = { cell: targets[0], score: -Infinity }
  const home = s.cells[capitalOf(s, p.id)]
  for (const cell of targets) {
    const c = s.cells[cell]
    let score = 0
    if (c.owner === null && c.terrain !== 'peril') score = squareValue(s, c, t)
    else if (c.owner === p.id) score = -5
    else {
      const plan = bestAttack(s, p, cell, t)
      score = plan ? plan.ev * (0.7 + 0.5 * t.riskTolerance) : 0
    }
    // A foothold next to a rival capital sets up a siege next turn.
    for (const j of neighbourTable(s.radius)[cell]) {
      const k = s.cells[j]
      if (k.terrain === 'kingdom' && k.owner !== p.id && k.fort) score += 90 * (0.3 + t.aggression) * (2 - k.fort / TUNING.fortMax)
    }
    // Stay near home if cautious: a short walk back to defend is worth a little.
    const far = Math.abs(c.q - home.q) + Math.abs(c.r - home.r)
    score -= far * 2 * t.defensiveness
    score += (rng.next() - 0.5) * 20 * t.guile
    if (score > best.score) best = { cell, score }
  }
  return { type: 'move', cell: best.cell }
}

/** Squares worth guarding, best first. */
function guardOrder(s: GameState, p: Player, t: Traits) {
  return s.cells
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.owner === p.id && c.terrain !== 'peril')
    .map(({ c, i }) => ({ i, c, v: c.terrain === 'kingdom' ? 1000 : squareValue(s, c, t) }))
    .sort((a, b) => b.v - a.v)
}

/** The trap kind rivals have done worst at (the same suggestion people see), now and then varied. */
function trapKindFor(s: GameState, p: Player, rng: Rng): PuzzleKind {
  if (rng.next() < 0.15 * traitsOf(p).guile) return PUZZLE_KINDS[Math.floor(rng.next() * PUZZLE_KINDS.length)]
  return suggestTrap(s, p).kind
}

function chooseMarket(s: GameState, p: Player, t: Traits, rng: Rng): Action {
  const ph = s.phase
  if (ph.kind !== 'market') throw new Error('not in market')
  const reserve = 30 + 80 * t.defensiveness

  // 1. Place spare shields on the most valuable unguarded squares (the capital first).
  const order = guardOrder(s, p, t)
  const spare = [...p.shields].sort((a, b) => CARDS[b].power - CARDS[a].power)
  if (spare.length) {
    const target = order.find(({ c }) => !c.garrison) ?? order.find(({ c }) => c.garrison && CARDS[c.garrison.shield].power < CARDS[spare[0]].power)
    if (target) {
      const important = target.c.terrain === 'kingdom' || target.c.terrain === 'mine'
      const diff: Difficulty = important && p.gold - reserve >= 50 && rng.next() < 0.4 + 0.5 * t.guile ? 3 : important && p.gold - reserve >= 25 ? 2 : 1
      const a: Action = { type: 'garrison', cell: target.i, shield: spare[0], trap: { kind: trapKindFor(s, p, rng), difficulty: diff } }
      if (!illegal(s, a)) return a
    }
  }

  // 2. Re-hide a garrison whose trap has been sprung (on a valuable square).
  const sprung = order.find(({ c }) => c.garrison?.revealed && (c.terrain === 'kingdom' || c.terrain === 'mine'))
  if (sprung && p.gold - reserve >= 25 && rng.next() < 0.3 + 0.6 * t.guile) {
    const a: Action = { type: 'garrison', cell: sprung.i, shield: sprung.c.garrison!.shield, trap: { kind: trapKindFor(s, p, rng), difficulty: 2 } }
    if (!illegal(s, a)) return a
  }

  // 3. Shore up the capital when it's under threat or low.
  const cap = s.cells[capitalOf(s, p.id)]
  if (cap.owner === p.id && (cap.fort ?? 0) < TUNING.fortStart + 10 * t.defensiveness && p.gold - TUNING.fortifyCost >= reserve * 0.5) {
    if (!illegal(s, { type: 'fortify' }) && (cap.hit || (cap.fort ?? 0) < TUNING.fortStart || rng.next() < 0.3 * t.defensiveness)) return { type: 'fortify' }
  }

  // 4. Shop: weapons for the aggressive, shields for the careful.
  let best: { id: string; u: number } | null = null
  for (const o of ph.offers) {
    if (p.gold - o.price < reserve) continue
    if (illegal(s, { type: 'buy', offerId: o.id })) continue
    const c = CARDS[o.cardId]
    const owned = c.kind === 'weapon' ? weaponsOf(p).length : shieldsOwned(s, p).length
    const want = c.kind === 'weapon' ? c.power + (c.siege ?? 0) * (0.3 + t.aggression) : c.power * (0.6 + t.defensiveness)
    const u = (want * 30) / o.price / (1 + owned * 0.3) + (rng.next() - 0.5) * 0.15
    if (u > 0.6 && (!best || u > best.u)) best = { id: o.id, u }
  }
  if (best) return { type: 'buy', offerId: best.id }
  return { type: 'endTurn' }
}
