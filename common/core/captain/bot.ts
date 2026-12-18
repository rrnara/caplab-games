// Computer captains: utility scoring shaped by persona traits. Deterministic per decision.
import { PERSONAS, type Traits } from '../personas'
import { createRng, deriveSeed, type Rng } from '../rng'
import { CARDS, TUNING } from './config'
import {
  actingPlayer,
  cardDifficulty,
  distance,
  holdFree,
  nextHop,
  playable,
  playerById,
  repairCost,
  routesFrom,
  otherEnd,
} from './engine'
import { botQuality } from './puzzles'
import type { Action, CardDef, GameState, Offer, Player, Quality } from './types'

const traitsOf = (p: Player): Traits => PERSONAS[p.persona ?? 'lion'].traits

/** Puzzle skill: careful, crafty captains solve better; reckless ones fumble more. */
export const puzzleSkill = (t: Traits) => Math.min(1, Math.max(0, 0.5 + 0.3 * (t.defensiveness - t.riskTolerance) + 0.3 * (t.guile - 0.5)))

/** Average quality multiplier at a difficulty for a given skill (for planning). */
function expectedMult(difficulty: 1 | 2 | 3, skill: number) {
  const odds: Record<number, [number, number]> = { 1: [0.4, 0.5], 2: [0.28, 0.5], 3: [0.18, 0.47] }
  const [c, o] = odds[difficulty]
  const shift = (skill - 0.5) * 0.3
  const pc = c + shift
  const pm = Math.max(0.03, 1 - c - o - shift)
  return pc * TUNING.qualityMult.crit + (1 - pc - pm) * TUNING.qualityMult.ok + pm * TUNING.qualityMult.miss
}

export function chooseBotAction(s: GameState): Action {
  const p = actingPlayer(s)
  const t = traitsOf(p)
  const ph = s.phase
  const rng = createRng(deriveSeed(s.seed, `bot:${s.events.length}:${ph.kind}:${p.id}:${ph.kind === 'duel' && ph.attack ? 1 : 0}`))
  switch (ph.kind) {
    case 'port':
      return choosePort(s, p, t, rng)
    case 'awaitRoll':
      return { type: 'roll' }
    case 'raidChoice':
      return chooseRaid(s, p, t, ph.targets, rng)
    case 'challenge': {
      if (rng.next() > 0.35 + 0.6 * t.riskTolerance + 0.2 * t.economicFocus) return { type: 'skip' }
      return { type: 'challenge', quality: botQuality(rng, ph.difficulty, puzzleSkill(t)) }
    }
    case 'duel':
      return chooseDuel(s, p, t, rng)
    case 'duelOver':
      return { type: 'ack' }
    case 'gameOver':
      throw new Error('game over')
  }
}

// ─── Port ──────────────────────────────────────────────────────────────────────
function choosePort(s: GameState, p: Player, t: Traits, rng: Rng): Action {
  const ph = s.phase
  if (ph.kind !== 'port' || p.at.kind !== 'port') throw new Error('not in port')
  const here = p.at.port
  const late = s.round >= s.settings.rounds - 2

  // Patch up first if the hull is getting thin.
  const want = 0.45 + 0.45 * t.defensiveness
  if (p.ship.hull < p.ship.hullMax * want && repairCost(p) > 0 && p.gold >= TUNING.repairPerHull * 2 && !late)
    return { type: 'repair' }

  // Cargo: favour rich loads headed the same way as what's already aboard.
  const anchor = p.cargo[0]?.to
  let bestCargo: { id: string; score: number } | null = null
  for (const c of ph.cargo) {
    if (c.size > holdFree(p)) continue
    const detour = anchor ? distance(s, anchor, c.to) : 0
    const roundsLeft = s.settings.rounds - s.round
    const trip = distance(s, here, c.to)
    if (trip / 4 > roundsLeft * 1.1) continue
    const score = c.reward - detour * (6 - 3 * t.economicFocus)
    if (score > 35 && (!bestCargo || score > bestCargo.score)) bestCargo = { id: c.id, score }
  }
  if (bestCargo) return { type: 'takeCargo', cargoId: bestCargo.id }

  // Shopping, mostly early: assets count for half their price at the end.
  if (!late) {
    const reserve = 60 + 160 * t.defensiveness + (p.ship.hull < p.ship.hullMax ? repairCost(p) : 0)
    let best: { offer: Offer; u: number } | null = null
    for (const o of ph.offers) {
      if (p.gold - o.price < reserve) continue
      if (!canAfford(p, o)) continue
      const u = offerUtility(o, t, s) + (rng.next() - 0.5) * 0.1
      if (u > 0.35 && (!best || u > best.u)) best = { offer: o, u }
    }
    if (best) return { type: 'buy', offerId: best.offer.id }
  }

  if (ph.rolled) return { type: 'endTurn' }

  // Course: toward the richest delivery; with an empty hold, somewhere new.
  const target = [...p.cargo].sort((a, b) => b.reward - a.reward)[0]?.to
  const hop = target ? nextHop(s, here, target) : null
  if (hop) return { type: 'setCourse', to: hop }
  const options = routesFrom(s, here).map((r) => otherEnd(r, here))
  return { type: 'setCourse', to: options[Math.floor(rng.next() * options.length)] }
}

function canAfford(p: Player, o: Offer) {
  if (o.kind === 'upgrade') return p.ship.upgrades[o.upgrade] < TUNING.upgradeMax
  const c = CARDS[o.cardId]
  if (p.cards.includes(c.id)) return false
  const n = p.cards.filter((x) => CARDS[x].kind === c.kind).length
  return n < (c.kind === 'weapon' ? TUNING.maxWeapons : TUNING.maxShields)
}

function offerUtility(o: Offer, t: Traits, s: GameState): number {
  const early = 1 - s.round / s.settings.rounds
  if (o.kind === 'upgrade') {
    const base = o.upgrade === 'hold' ? 0.9 * (0.5 + t.economicFocus) : o.upgrade === 'speed' ? 0.8 * (0.5 + t.economicFocus) : 0.8 * (0.4 + t.defensiveness)
    return base * (0.4 + early)
  }
  const c = CARDS[o.cardId]
  const value = c.kind === 'weapon' ? weaponValue(c, 0.5) * (0.3 + t.aggression) : shieldValue(c, 0.5) * (0.3 + t.defensiveness)
  return ((value * 22) / o.price) * (0.4 + early)
}

// ─── Raids ─────────────────────────────────────────────────────────────────────
function weaponValue(c: CardDef, skill: number, targetGold = 300) {
  const m = expectedMult(cardDifficulty(c), skill)
  return c.power * m + (c.burn ?? 0) * 0.7 + (c.steal ? (targetGold * c.steal) / 15 : 0) - (c.selfDamage ?? 0) * 0.6
}

function shieldValue(c: CardDef, skill: number) {
  if (c.dodge) {
    const m = expectedMult(cardDifficulty(c), skill)
    // Rough: crit share dodges ~5, ok blocks power.
    return (m - 0.5) * 8 + 1
  }
  return c.power * expectedMult(cardDifficulty(c), skill) + (c.reflect ?? 0) * 0.8
}

function chooseRaid(s: GameState, p: Player, t: Traits, targets: string[], rng: Rng): Action {
  if (p.ship.hull <= 4 + 4 * t.defensiveness) return { type: 'noRaid' }
  const skill = puzzleSkill(t)
  const myWeapons = playable(p, 'weapon', [])
    .map((id) => weaponValue(CARDS[id], skill))
    .sort((a, b) => b - a)
  let best: { id: string; ev: number } | null = null
  for (const id of targets) {
    const o = playerById(s, id)
    const shields = playable(o, 'shield', []).map((x) => shieldValue(CARDS[x], 0.5))
    const avgShield = shields.reduce((a, b) => a + b, 0) / shields.length
    let dmg = 0
    for (let i = 0; i < TUNING.exchanges; i++) dmg += Math.max(0.5, (myWeapons[i] ?? myWeapons.at(-1)!) - avgShield)
    const sinkChance = Math.min(0.95, Math.max(0, (dmg - o.ship.hull * 0.6) / (o.ship.hull * 0.8)))
    const cargo = [...o.cargo].sort((a, b) => b.reward - a.reward)[0]?.reward ?? 0
    const loot = o.gold * Math.min(TUNING.lootCap, dmg * TUNING.lootPerDamage) + (dmg >= TUNING.seizeDamage ? cargo * 0.6 : 0)
    const prize = sinkChance * (o.gold * TUNING.sinkPlunder + cargo * 0.8) + (1 - sinkChance) * loot
    const weakness = 1 - o.ship.hull / o.ship.hullMax
    const ev = prize * (0.4 + t.aggression + t.opportunism * weakness) - (5 + 8 * (1 - t.riskTolerance)) * 3
    if (!best || ev > best.ev) best = { id, ev }
  }
  if (best && best.ev + (rng.next() - 0.5) * 30 * t.guile > 5) return { type: 'raid', targetId: best.id }
  return { type: 'noRaid' }
}

function chooseDuel(s: GameState, p: Player, t: Traits, rng: Rng): Action {
  const ph = s.phase
  if (ph.kind !== 'duel') throw new Error('no duel')
  const skill = puzzleSkill(t)
  const attacking = !ph.attack
  if (!attacking) {
    // Strike colours rather than sink, if careful and badly hurt.
    const a = playerById(s, ph.attackerId)
    const threat = Math.max(...playable(a, 'weapon', ph.usedA).map((id) => CARDS[id].power)) + ph.burn
    if (ph.exchange > 1 && p.ship.hull <= threat && rng.next() < 0.3 + 0.6 * t.defensiveness - 0.3 * t.riskTolerance)
      return { type: 'surrender' }
  }
  const target = playerById(s, attacking ? ph.defenderId : ph.attackerId)
  const options = playable(p, attacking ? 'weapon' : 'shield', attacking ? ph.usedA : ph.usedD)
  // Save the best card for later sometimes (guile), otherwise lead with it.
  const scored = options
    .map((id) => {
      const c = CARDS[id]
      const v = attacking ? weaponValue(c, skill, target.gold) : shieldValue(c, skill)
      return { id, v: v + (rng.next() - 0.5) * 1.5 * t.guile }
    })
    .sort((a, b) => b.v - a.v)
  const pick = scored[0].id
  const quality: Quality = botQuality(rng, cardDifficulty(CARDS[pick]), skill)
  return { type: 'duelPlay', cardId: pick, quality }
}
