// Capture rules engine. Pure: applyAction(state, action) returns a new state and never mutates its
// input. All randomness comes from seeded streams stored in the state. Hidden information (which
// Shield and trap guard a square) lives in the state, so a view must only show a player their own
// garrisons and what they've scouted: see garrisonView.
import { scaleGoal, type GameGoal, type GoalTargets } from '../goal'
import { createRng, deriveSeed, pickWeighted, rollDie, type Rng } from '../rng'
import type { PersonaId } from '../personas'
import { PUZZLE_KINDS } from '../puzzles'
import { hexCoords, HEX_DIRS, makeBoard } from './board'
import { BASIC_WEAPON, CARDS, DEFAULT_SETTINGS, DIFFICULTY, PERILS, realmById, STARTER_SHIELDS, STARTER_WEAPONS, TERRAIN_INFO, TUNING } from './config'
import type {
  Action,
  AttackMode,
  CardDef,
  AttackResult,
  Cell,
  EventKind,
  GameEvent,
  GameState,
  Intel,
  Offer,
  Phase,
  Player,
  PuzzleKind,
  PuzzleRecord,
  Quality,
  Settings,
  Trap,
} from './types'

export interface PlayerSetup {
  name: string
  persona?: PersonaId
}

/** Land targets per goal length, relative to the standard one (see scaleGoal; tuned with capture-bots). */
const GOAL_TARGETS: GoalTargets = {
  classic: { short: 0.82, standard: 1, long: 1.1, epic: 1.13 },
  race: { short: 0.69, standard: 0.85, long: 0.92, epic: 0.97 },
}

function withGoal(base: Settings, goal?: GameGoal): Settings {
  if (!goal) return base
  const { length, target } = scaleGoal(goal, { length: base.rounds, target: base.landTarget }, GOAL_TARGETS, 1)
  return { ...base, rounds: length, landTarget: target, kingdomWin: goal.mode !== 'rounds', goal }
}

const forPlayers = (st: Settings, n: number): Settings =>
  st.landTarget === null ? st : { ...st, landTarget: Math.round(st.landTarget * TUNING.landByPlayers[n]) }

/** Standard settings for a realm: its land target scaled for how rich its land is. */
const realmSettings = (realm?: string): Settings => {
  const r = realmById(realm)
  return { ...DEFAULT_SETTINGS, realm: r.id, landTarget: DEFAULT_SETTINGS.landTarget === null ? null : Math.round(DEFAULT_SETTINGS.landTarget * r.landMult) }
}

/** Settings under a goal (for describing the choice before a game starts). */
export const settingsForGoal = (goal: GameGoal, players = 3, realm?: string) => forPlayers(withGoal(realmSettings(realm), goal), players)

const emptyHistory = (): Record<PuzzleKind, PuzzleRecord> =>
  Object.fromEntries(PUZZLE_KINDS.map((k) => [k, { crit: 0, ok: 0, miss: 0 }])) as Record<PuzzleKind, PuzzleRecord>

export function createGame(opts: { players: PlayerSetup[]; seed: number; realm?: string; settings?: Partial<Settings>; goal?: GameGoal }): GameState {
  const n = opts.players.length
  if (n < 2 || n > 4) throw new Error('Capture needs 2–4 rulers')
  const ids = opts.players.map((_, i) => `p${i}`)
  const radius = TUNING.radius[n]
  const cells = makeBoard(deriveSeed(opts.seed, 'board'), radius, ids, realmById(opts.realm))
  for (const c of cells) if (c.terrain === 'kingdom') c.fort = TUNING.fortStart
  const s: GameState = {
    version: 1,
    seed: opts.seed >>> 0,
    settings: forPlayers(withGoal({ ...realmSettings(opts.realm), ...opts.settings }, opts.goal), n),
    radius,
    cells,
    players: opts.players.map(
      (p, i): Player => ({
        id: ids[i],
        name: p.name,
        persona: p.persona,
        gold: TUNING.startGold + i * TUNING.seatGold[n],
        at: cells.findIndex((c) => c.kingdomOf === ids[i]),
        weapons: [...STARTER_WEAPONS],
        shields: [...STARTER_SHIELDS],
        intel: {},
        history: emptyHistory(),
        stats: { claimed: 0, conquered: 0, raids: 0, perils: 0, kingdoms: 0, plunder: 0, crits: 0, puzzles: 0 },
      }),
    ),
    current: 0,
    round: 1,
    turn: 1,
    phase: { kind: 'awaitRoll' },
    lastRoll: null,
    events: [],
    nextGarrison: 1,
    gained: false,
    rng: { dice: deriveSeed(opts.seed, 'dice'), market: deriveSeed(opts.seed, 'market') },
    scoreLog: [],
  }
  s.scoreLog.push(s.players.map((p) => landScore(s, p.id)))
  const ctx = context(s)
  startTurn(ctx)
  return finish(ctx)
}

// ─── Lookups ───────────────────────────────────────────────────────────────────
export const currentPlayer = (s: GameState) => s.players[s.current]
/**
 * Who has to decide now: the player whose turn it is, except that a person whose garrison a
 * computer ruler attacks defends it live, and then reads the result.
 */
export function actingPlayer(s: GameState): Player {
  const ph = s.phase
  if (ph.kind === 'defend') return playerById(s, s.cells[ph.pending.cell].owner!)
  if (ph.kind === 'attackOver' && ph.result.defendQ && ph.result.defenderId) {
    const d = playerById(s, ph.result.defenderId)
    if (!d.persona && currentPlayer(s).persona) return d
  }
  return currentPlayer(s)
}
export const playerById = (s: GameState, id: string) => s.players.find((p) => p.id === id)!

const tables = new Map<number, number[][]>()
/** Neighbour indexes for every cell of a board of this radius. */
export function neighbourTable(radius: number): number[][] {
  let t = tables.get(radius)
  if (!t) {
    const coords = hexCoords(radius)
    const at = new Map(coords.map(([q, r], i) => [`${q},${r}`, i]))
    t = coords.map(([q, r]) => HEX_DIRS.map(([dq, dr]) => at.get(`${q + dq},${r + dr}`)).filter((x): x is number => x !== undefined))
    tables.set(radius, t)
  }
  return t
}

/** The player's own capital, wherever it stands (owned by them or not). */
export const capitalOf = (s: GameState, playerId: string) => s.cells.findIndex((c) => c.kingdomOf === playerId)
export const holdsCapital = (s: GameState, playerId: string) => s.cells[capitalOf(s, playerId)].owner === playerId
export const kingdomsHeld = (s: GameState, playerId: string) => s.cells.filter((c) => c.terrain === 'kingdom' && c.owner === playerId).length
export const landScore = (s: GameState, playerId: string) => s.cells.reduce((n, c) => n + (c.owner === playerId ? TUNING.landScore[c.terrain] : 0), 0)
export const squaresOwned = (s: GameState, playerId: string) => s.cells.filter((c) => c.owner === playerId).length
export const incomeOf = (s: GameState, playerId: string) => s.cells.reduce((n, c) => n + (c.owner === playerId ? TUNING.income[c.terrain] : 0), 0)

export const cellName = (c: Cell) => (c.terrain === 'peril' ? PERILS[c.peril!].name : TERRAIN_INFO[c.terrain].name)
export const cellEmoji = (c: Cell) => (c.terrain === 'peril' ? PERILS[c.peril!].emoji : TERRAIN_INFO[c.terrain].emoji)

/** Shield cards a player owns, placed or not: public, since every purchase is made in the open. */
export function shieldsOwned(s: GameState, p: Player): string[] {
  const placed = s.cells.filter((c) => c.owner === p.id && c.garrison).map((c) => c.garrison!.shield)
  return [...p.shields, ...placed].sort((a, b) => CARDS[b].power - CARDS[a].power)
}

/** Watchtowers add to every roll. */
export const rollBonus = (s: GameState, playerId: string) =>
  Math.min(TUNING.towerMax, s.cells.filter((c) => c.terrain === 'tower' && c.owner === playerId).length * TUNING.towerStep)

/** Weapons a player can attack with (the basic weapon always). */
export const weaponsOf = (p: Player) => [...p.weapons, BASIC_WEAPON]

/**
 * What a viewer may know about a square's garrison: the owner sees everything; others see a
 * face-down card unless it's been revealed by an attack or they've scouted it.
 */
export function garrisonView(c: Cell, viewerId: string | null): { present: boolean; shield: string | null; trap: Trap | null | undefined } {
  const g = c.garrison
  if (!g) return { present: false, shield: null, trap: null }
  if (g.revealed || c.owner === viewerId) return { present: true, shield: g.shield, trap: g.trap }
  return { present: true, shield: null, trap: undefined }
}

/** garrisonView plus a viewer's scouting reports. */
export function knownGarrison(s: GameState, c: Cell, viewer: Player | null) {
  const v = garrisonView(c, viewer?.id ?? null)
  const intel: Intel | undefined = c.garrison && viewer ? viewer.intel[c.garrison.id] : undefined
  return intel ? { present: true, shield: intel.shield, trap: intel.trap, scouted: true } : { ...v, scouted: false }
}

/** Neighbouring squares with the same owner lend support: +1 each, up to TUNING.maxSupport. */
export function supportOf(s: GameState, cell: number): number {
  const c = s.cells[cell]
  if (!c.owner) return 0
  const n = neighbourTable(s.radius)[cell].filter((j) => s.cells[j].owner === c.owner).length
  return Math.min(TUNING.maxSupport, n)
}

/** Defense everyone can see: the terrain plus support from neighbours (no garrison). */
export function baseDefenseOf(s: GameState, cell: number): number {
  const c = s.cells[cell]
  return c.terrain === 'peril' ? PERILS[c.peril!].defense : TUNING.baseDefense[c.terrain] + supportOf(s, cell)
}

/** True defense of a square (engine and owner only: it includes the hidden Shield). */
export function defenseOf(s: GameState, cell: number): number {
  const c = s.cells[cell]
  return baseDefenseOf(s, cell) + (c.garrison && c.terrain !== 'peril' ? CARDS[c.garrison.shield].power : 0)
}

/** In a siege a capital's garrison soaks up part of each hit: half its Shield, rounded down. */
export const siegeGuard = (shieldPower: number) => Math.floor(shieldPower * TUNING.siegeShield)

/** Damage a weapon must reach: a share of the defense for a raid, all of it otherwise. */
export const needFor = (defense: number, mode: AttackMode) => (mode === 'raid' ? Math.ceil(defense * TUNING.raidShare) : defense)

export function attackDamage(cardId: string, q: Quality, mode: AttackMode): number {
  const c = CARDS[cardId]
  return Math.round(c.power * TUNING.qualityMult[q]) + (mode === 'siege' ? (c.siege ?? 0) : 0)
}

/**
 * Steps it costs to march on from a square: 1 through your own land and open country, 2 through
 * rivals' land (hostile ground), and no way through a peril or a capital's walls.
 */
function stepCost(c: Cell, p: Player): number {
  if (c.owner === p.id) return 1
  if (c.terrain === 'peril' || c.terrain === 'kingdom') return Infinity
  return c.owner === null ? 1 : TUNING.hostileStep
}

/** Squares the army can stop on with this roll (see stepCost for what slows or blocks the march). */
export function reachable(s: GameState, p: Player, roll: number): number[] {
  const nb = neighbourTable(s.radius)
  const dist = new Map<number, number>([[p.at, 0]])
  const done = new Set<number>()
  for (;;) {
    let u = -1
    for (const [k, d] of dist) if (!done.has(k) && (u < 0 || d < dist.get(u)!)) u = k
    if (u < 0) break
    done.add(u)
    const leave = dist.get(u)! + (u === p.at ? 1 : stepCost(s.cells[u], p))
    if (leave > roll) continue
    for (const v of nb[u]) if (!dist.has(v) || leave < dist.get(v)!) dist.set(v, leave)
  }
  const out = [...dist.keys()].filter((k) => k !== p.at)
  // Camped outside a rival capital: keep up the siege.
  const here = s.cells[p.at]
  if (here.terrain === 'kingdom' && here.owner !== p.id && here.fort) out.push(p.at)
  return out.sort((a, b) => a - b)
}

/** What can be done on a square once there. */
export function landOptions(s: GameState, p: Player, cell: number): AttackMode[] {
  const c = s.cells[cell]
  if (c.terrain === 'peril') return ['peril']
  if (c.owner && c.owner !== p.id) return c.terrain === 'kingdom' && c.fort ? ['siege'] : ['raid', 'conquer']
  return []
}

/** The puzzle an attack faces: a Peril's own, the defender's trap, or the weapon's. */
export function attackPuzzle(s: GameState, cell: number, cardId: string, mode: AttackMode): { trap: Trap; trapped: boolean } {
  const c = s.cells[cell]
  if (mode === 'peril') {
    const P = PERILS[c.peril!]
    return { trap: { kind: P.puzzle, difficulty: P.difficulty }, trapped: false }
  }
  if (c.garrison?.trap) return { trap: c.garrison.trap, trapped: true }
  const w = CARDS[cardId]
  return { trap: { kind: w.puzzle!, difficulty: DIFFICULTY[w.tier] }, trapped: false }
}

export const attackSeed = (s: GameState, cell: number) => deriveSeed(s.seed, `attack:${s.turn}:${cell}`)
export const defendSeed = (s: GameState, cell: number) => deriveSeed(s.seed, `defend:${s.turn}:${cell}`)

/** The puzzle a defender plays to hold the line: their Shield's own, at its tier's difficulty. */
export function defendPuzzle(s: GameState, cell: number): Trap {
  const S = CARDS[s.cells[cell].garrison!.shield]
  return { kind: S.puzzle!, difficulty: DIFFICULTY[S.tier] }
}

/** Does this attack wait for its owner to defend live? (A computer ruler attacking a person's garrison.) */
export function defendsLive(s: GameState, attacker: Player, cell: number, mode: AttackMode): boolean {
  const c = s.cells[cell]
  if (!TUNING.liveDefense || mode === 'peril' || !c.garrison || !c.owner || !attacker.persona) return false
  return !playerById(s, c.owner).persona
}

// ─── Odds (from what the viewer can see) ───────────────────────────────────────
/** A player's grade rates at a puzzle (or across all), from their record with a gentle prior. */
/** A player's record at one puzzle (zeros for a puzzle added after their game began). */
export const recordOf = (p: Player, kind: PuzzleKind): PuzzleRecord => p.history[kind] ?? { crit: 0, ok: 0, miss: 0 }

export function gradeRates(p: Player, kind?: PuzzleKind): Record<Quality, number> {
  const recs = kind ? [recordOf(p, kind)] : Object.values(p.history)
  const n = { crit: 1.2, ok: 2, miss: 0.8 }
  for (const r of recs) {
    n.crit += r.crit
    n.ok += r.ok
    n.miss += r.miss
  }
  const t = n.crit + n.ok + n.miss
  return { crit: n.crit / t, ok: n.ok / t, miss: n.miss / t }
}

/** Shields that might be hiding in a garrison, as the viewer sees it. */
function shieldCandidates(s: GameState, c: Cell, viewer: Player): number[] {
  const g = knownGarrison(s, c, viewer)
  if (!g.present) return [0]
  if (g.shield) return [CARDS[g.shield].power]
  const owned = shieldsOwned(s, playerById(s, c.owner!))
  return owned.length ? owned.map((id) => CARDS[id].power) : [3]
}

/**
 * Chance an attack succeeds, as the attacker can judge it: their own grade rates, the visible
 * defense, and every shield the owner might have hidden there (equally likely). Sieges: the
 * chance of doing any damage at all.
 */
export function attackChance(s: GameState, viewer: Player, cell: number, mode: AttackMode, cardId: string): number {
  if (sureWin(s, cell, mode, cardId)) return 1
  const c = s.cells[cell]
  const g = knownGarrison(s, c, viewer)
  const kind = mode === 'peril' ? PERILS[c.peril!].puzzle : g.present && g.trap === undefined ? undefined : (g.trap?.kind ?? CARDS[cardId].puzzle)
  const rates = gradeRates(viewer, kind)
  const shields = shieldCandidates(s, c, viewer)
  let p = 0
  for (const sh of shields)
    for (const q of ['crit', 'ok', 'miss'] as Quality[]) {
      const dmg = attackDamage(cardId, q, mode)
      const ok = mode === 'siege' ? dmg > siegeGuard(sh) : dmg >= needFor(baseDefenseOf(s, cell) + (mode === 'peril' ? 0 : sh), mode)
      if (ok) p += rates[q] / shields.length
    }
  return p
}

/** Expected wall damage of a siege hit, as the attacker can judge it. */
export function siegeExpect(s: GameState, viewer: Player, cell: number, cardId: string): number {
  const c = s.cells[cell]
  const g = knownGarrison(s, c, viewer)
  const rates = gradeRates(viewer, g.present && g.trap === undefined ? undefined : (g.trap?.kind ?? CARDS[cardId].puzzle))
  const shields = shieldCandidates(s, c, viewer)
  let e = 0
  for (const sh of shields) for (const q of ['crit', 'ok', 'miss'] as Quality[]) e += (rates[q] / shields.length) * Math.max(0, attackDamage(cardId, q, 'siege') - siegeGuard(sh))
  return e
}

/** The viewer's best shot at a square: the chance for conquer or a peril, expected damage for a siege. */
export function bestShot(s: GameState, viewer: Player, cell: number): { mode: AttackMode; cardId: string; chance: number; damage?: number } | null {
  const modes = landOptions(s, viewer, cell)
  if (!modes.length) return null
  let best: { mode: AttackMode; cardId: string; chance: number; damage?: number } | null = null
  for (const mode of modes.filter((m) => m !== 'raid'))
    for (const cardId of weaponsOf(viewer)) {
      if (mode === 'siege') {
        const damage = siegeExpect(s, viewer, cell, cardId)
        if (!best || (best.damage ?? 0) < damage) best = { mode, cardId, chance: attackChance(s, viewer, cell, mode, cardId), damage }
      } else {
        const chance = attackChance(s, viewer, cell, mode, cardId)
        if (!best || chance > best.chance) best = { mode, cardId, chance }
      }
    }
  return best
}

/** The trap kind the likeliest attackers have done worst at, with the record that suggests it. */
export function suggestTrap(s: GameState, p: Player): { kind: PuzzleKind; rival: Player | null } {
  let best: { kind: PuzzleKind; score: number; rival: Player | null } = { kind: 'flags', score: -Infinity, rival: null }
  for (const kind of PUZZLE_KINDS) {
    let score = 0
    let worst: { r: Player; v: number } | null = null
    for (const r of s.players) {
      if (r.id === p.id) continue
      const h = recordOf(r, kind)
      const n = h.crit + h.ok + h.miss
      const v = n ? (h.miss - h.crit * 0.8) / n : 0
      score += v
      if (n && (!worst || v > worst.v)) worst = { r, v }
    }
    if (score > best.score) best = { kind, score, rival: worst && worst.v > 0 ? worst.r : null }
  }
  return { kind: best.kind, rival: best.rival }
}

/** An unguarded square that even a fumble would take: no puzzle needed. Uses public facts only. */
export function sureWin(s: GameState, cell: number, mode: AttackMode, cardId: string): boolean {
  const c = s.cells[cell]
  if ((mode !== 'raid' && mode !== 'conquer') || c.garrison) return false
  return attackDamage(cardId, 'miss', mode) >= needFor(defenseOf(s, cell), mode)
}

export const trapCost = (t: Trap | null) => (t ? TUNING.trapCost[t.difficulty] : 0)
export const hintsAffordable = (p: Player) => Math.min(TUNING.maxHints, Math.floor(Math.max(0, p.gold) / TUNING.hintCost))

/** Raid loot from a square (before the weapon's loot bonus and the owner's purse cap). */
export const raidLoot = (c: Cell) => Math.max(TUNING.raidMin, TUNING.raidTurns * TUNING.income[c.terrain])

// ─── Legality ──────────────────────────────────────────────────────────────────
/** Why an action is illegal now, or null if it's fine. */
export function illegal(s: GameState, a: Action): string | null {
  const ph = s.phase
  const p = actingPlayer(s)
  const hints = a.type === 'attack' || a.type === 'defend' ? (a.hints ?? 0) : 0
  if (!Number.isInteger(hints) || hints < 0 || hints > hintsAffordable(p)) return 'bad hints'
  switch (a.type) {
    case 'roll':
      return ph.kind === 'awaitRoll' ? null : 'not rolling'
    case 'move':
      return ph.kind === 'move' && ph.targets.includes(a.cell) ? null : 'not a target'
    case 'attack': {
      if (ph.kind !== 'land' || !ph.options.includes(a.mode)) return 'no attack here'
      if (!weaponsOf(p).includes(a.cardId)) return 'no such weapon'
      if (a.quality === undefined) return sureWin(s, ph.cell, a.mode, a.cardId) ? (hints ? 'no puzzle to hint' : null) : 'needs a puzzle'
      return ['crit', 'ok', 'miss'].includes(a.quality) ? null : 'bad quality'
    }
    case 'defend':
      return ph.kind === 'defend' && ['crit', 'ok', 'miss'].includes(a.quality) ? null : 'nothing to defend'
    case 'leave':
      return ph.kind === 'land' ? null : 'nowhere to leave'
    case 'ack':
      return ph.kind === 'attackOver' ? null : 'nothing to ack'
    case 'endTurn':
      return ph.kind === 'market' ? null : 'not in market'
    case 'buy': {
      if (ph.kind !== 'market') return 'not in market'
      const o = ph.offers.find((x) => x.id === a.offerId)
      return o && canBuy(s, p, o) ? null : 'cannot buy'
    }
    case 'garrison': {
      if (ph.kind !== 'market') return 'not in market'
      const c = s.cells[a.cell]
      if (!c || c.owner !== p.id || c.terrain === 'peril') return 'not your square'
      const reset = c.garrison?.shield === a.shield
      if (!reset && !p.shields.includes(a.shield)) return 'no such shield'
      if (a.trap && (!PUZZLE_KINDS.includes(a.trap.kind) || ![1, 2, 3].includes(a.trap.difficulty))) return 'bad trap'
      if (reset && !a.trap && !c.garrison?.trap) return 'nothing changes'
      return p.gold >= trapCost(a.trap) ? null : 'cannot afford the trap'
    }
    case 'fortify': {
      if (ph.kind !== 'market') return 'not in market'
      const c = s.cells[capitalOf(s, p.id)]
      return c.owner === p.id && (c.fort ?? 0) < TUNING.fortMax && p.gold >= TUNING.fortifyCost ? null : 'cannot fortify'
    }
    case 'scout': {
      if (ph.kind !== 'market') return 'not in market'
      const c = s.cells[a.cell]
      if (!c?.garrison || !c.owner || c.owner === p.id || c.garrison.revealed || p.intel[c.garrison.id]) return 'nothing to scout'
      return p.gold >= TUNING.scoutCost ? null : 'cannot afford'
    }
  }
}

function canBuy(s: GameState, p: Player, o: Offer): boolean {
  if (p.gold < o.price) return false
  const c = CARDS[o.cardId]
  if (c.kind === 'weapon') return !p.weapons.includes(c.id) && p.weapons.length < TUNING.maxWeapons
  return shieldsOwned(s, p).length < TUNING.maxShields
}

/** A representative set of legal actions (every garrison choice would be thousands; this lists a sample). */
export function legalActions(s: GameState): Action[] {
  const ph = s.phase
  const p = actingPlayer(s)
  const Q: Quality[] = ['crit', 'ok', 'miss']
  switch (ph.kind) {
    case 'awaitRoll':
      return [{ type: 'roll' }]
    case 'move':
      return ph.targets.map((cell) => ({ type: 'move', cell }))
    case 'land': {
      const out: Action[] = [{ type: 'leave' }]
      for (const mode of ph.options)
        for (const cardId of weaponsOf(p)) {
          if (sureWin(s, ph.cell, mode, cardId)) out.push({ type: 'attack', mode, cardId })
          else for (const quality of Q) out.push({ type: 'attack', mode, cardId, quality })
        }
      return out
    }
    case 'defend':
      return Q.map((quality): Action => ({ type: 'defend', quality }))
    case 'attackOver':
      return [{ type: 'ack' }]
    case 'market': {
      const out: Action[] = [{ type: 'endTurn' }]
      for (const o of ph.offers) if (canBuy(s, p, o)) out.push({ type: 'buy', offerId: o.id })
      const mine = s.cells.map((c, i) => ({ c, i })).filter(({ c }) => c.owner === p.id && c.terrain !== 'peril')
      for (const { i } of mine)
        for (const shield of new Set(p.shields))
          for (const trap of [null, { kind: 'flags', difficulty: 1 }, { kind: 'pairs', difficulty: 3 }] as (Trap | null)[]) {
            const a: Action = { type: 'garrison', cell: i, shield, trap }
            if (!illegal(s, a)) out.push(a)
          }
      if (!illegal(s, { type: 'fortify' })) out.push({ type: 'fortify' })
      s.cells.forEach((_, i) => {
        if (!illegal(s, { type: 'scout', cell: i })) out.push({ type: 'scout', cell: i })
      })
      return out
    }
    case 'gameOver':
      return []
  }
}

// ─── Apply ─────────────────────────────────────────────────────────────────────
interface Ctx {
  s: GameState
  dice: Rng
  market: Rng
}

const context = (s: GameState): Ctx => ({ s, dice: createRng(s.rng.dice), market: createRng(s.rng.market) })

function finish(ctx: Ctx): GameState {
  ctx.s.rng = { dice: ctx.dice.state, market: ctx.market.state }
  return ctx.s
}

export function applyAction(state: GameState, action: Action): GameState {
  const why = illegal(state, action)
  if (why) throw new Error(`Illegal action ${JSON.stringify(action)} in ${state.phase.kind}: ${why}`)
  const s: GameState = JSON.parse(JSON.stringify(state))
  const ctx = context(s)
  const p = actingPlayer(s)
  if ((action.type === 'attack' || action.type === 'defend') && action.hints) {
    p.gold -= action.hints * TUNING.hintCost
    log(ctx, 'hint', p.id, `${p.name} ${v(p, 'buys')} ${action.hints === 1 ? 'a hint' : `${action.hints} hints`}.`, '💡', { amount: action.hints * TUNING.hintCost })
  }
  switch (action.type) {
    case 'roll':
      roll(ctx, p)
      break
    case 'move':
      move(ctx, p, action.cell)
      break
    case 'attack':
      attack(ctx, p, action.mode, action.cardId, action.quality ?? null)
      break
    case 'defend': {
      const ph = s.phase
      if (ph.kind !== 'defend') break
      p.stats.puzzles++
      if (action.quality === 'crit') p.stats.crits++
      const a = currentPlayer(s)
      const { cell, mode, cardId, quality } = ph.pending
      resolveAttack(ctx, a, cell, mode, cardId, quality, action.quality)
      break
    }
    case 'leave':
      log(ctx, 'move', p.id, `${p.name} ${v(p, 'holds')} back.`, '🚶')
      enterMarket(ctx, p)
      break
    case 'ack':
      enterMarket(ctx, currentPlayer(s))
      break
    case 'buy':
      buy(ctx, p, action.offerId)
      break
    case 'garrison':
      garrison(ctx, p, action.cell, action.shield, action.trap)
      break
    case 'fortify':
      fortify(ctx, p)
      break
    case 'scout':
      scout(ctx, p, action.cell)
      break
    case 'endTurn':
      endTurn(ctx)
      break
  }
  return finish(ctx)
}

// ─── Chronicle grammar: the person playing is called "You" ─────────────────────
const isYou = (p: { name: string }) => p.name === 'You'
/** "Tigra’s" / "your" ("Your" at the start of a sentence). */
const poss = (p: { name: string }, start = false) => (isYou(p) ? (start ? 'Your' : 'your') : `${p.name}’s`)
/** "claims" / "claim", "is" / "are". */
const v = (p: { name: string }, verb: string) =>
  !isYou(p) ? verb : verb === 'is' ? 'are' : /(ch|sh|ss)es$/.test(verb) ? verb.slice(0, -2) : verb.slice(0, -1)
const their = (p: { name: string }) => (isYou(p) ? 'your' : 'their')

function log(ctx: Ctx, kind: EventKind, playerId: string, text: string, emoji: string, extra: Partial<GameEvent> = {}) {
  ctx.s.events.push({ kind, playerId, text, emoji, turn: ctx.s.turn, ...extra })
}

// ─── Turn flow ─────────────────────────────────────────────────────────────────
function startTurn(ctx: Ctx) {
  const { s } = ctx
  const p = currentPlayer(s)
  const cap = s.cells[capitalOf(s, p.id)]
  if (cap.owner === p.id && cap.fort !== undefined) {
    if (!cap.hit && cap.fort < TUNING.fortMax) {
      const before = cap.fort
      cap.fort = Math.min(TUNING.fortMax, cap.fort + TUNING.fortRepair)
      if (before < TUNING.fortStart) log(ctx, 'repair', p.id, `${poss(p, true)} masons repair the walls: fortification ${cap.fort}.`, '🧱')
    }
    cap.hit = false
  }
  s.gained = false
  const income = incomeOf(s, p.id)
  if (income) {
    p.gold += income
    log(ctx, 'income', p.id, `${p.name} ${v(p, 'collects')} ${income}g from ${their(p)} lands.`, '💰', { amount: income })
  }
  s.phase = { kind: 'awaitRoll' }
}

function roll(ctx: Ctx, p: Player) {
  const r = rollDie(ctx.dice)
  const bonus = rollBonus(ctx.s, p.id)
  ctx.s.lastRoll = r
  log(ctx, 'roll', p.id, `${p.name} ${v(p, 'rolls')} ${r}${bonus ? ` +${bonus}` : ''}.`, '🎲', { amount: r })
  ctx.s.phase = { kind: 'move', roll: r + bonus, targets: reachable(ctx.s, p, r + bonus) }
}

function move(ctx: Ctx, p: Player, cell: number) {
  const { s } = ctx
  const c = s.cells[cell]
  p.at = cell
  if (c.owner === null && c.terrain !== 'peril') {
    c.owner = p.id
    p.stats.claimed++
    s.gained = true
    // Open plains next to a claim come with it: the opening grab goes quickly.
    const plains = neighbourTable(s.radius)[cell].filter((j) => s.cells[j].owner === null && s.cells[j].terrain === 'plain')
    for (const j of plains) s.cells[j].owner = p.id
    log(ctx, 'claim', p.id, `${p.name} ${v(p, 'claims')} a ${cellName(c)}${plains.length ? ` and ${plains.length === 1 ? 'a plain' : `${plains.length} plains`} beside it` : ''}.`, cellEmoji(c))
    if (checkWin(ctx, p)) return
    return enterMarket(ctx, p)
  }
  const options = landOptions(s, p, cell)
  if (!options.length) return enterMarket(ctx, p)
  const owner = c.owner ? playerById(s, c.owner) : null
  log(ctx, 'move', p.id, owner ? `${p.name} ${v(p, 'marches')} on ${poss(owner)} ${cellName(c)}.` : `${p.name} ${v(p, 'reaches')} the ${cellName(c)}.`, owner ? '🚩' : cellEmoji(c))
  s.phase = { kind: 'land', cell, options }
}

function attack(ctx: Ctx, p: Player, mode: AttackMode, cardId: string, quality: Quality | null) {
  const { s } = ctx
  const ph = s.phase
  if (ph.kind !== 'land') return
  const cell = ph.cell
  const { trap } = attackPuzzle(s, cell, cardId, mode)
  if (quality) {
    p.stats.puzzles++
    if (quality === 'crit') p.stats.crits++
    ;(p.history[trap.kind] ??= { crit: 0, ok: 0, miss: 0 })[quality]++
  }
  if (quality && defendsLive(s, p, cell, mode)) {
    const owner = playerById(s, s.cells[cell].owner!)
    log(ctx, 'defend', p.id, `${p.name} ${v(p, 'attacks')} ${poss(owner)} ${cellName(s.cells[cell])} with ${CARDS[cardId].emoji} ${CARDS[cardId].name}! ${owner.name} ${v(owner, 'rallies')} the garrison…`, '⚔️', { big: true })
    s.phase = { kind: 'defend', pending: { cell, mode, cardId, quality } }
    return
  }
  resolveAttack(ctx, p, cell, mode, cardId, quality, null)
}

function resolveAttack(ctx: Ctx, p: Player, cell: number, mode: AttackMode, cardId: string, quality: Quality | null, defendQ: Quality | null) {
  const { s } = ctx
  const c = s.cells[cell]
  const W = CARDS[cardId]
  const owner = c.owner ? playerById(s, c.owner) : null
  const { trap, trapped } = attackPuzzle(s, cell, cardId, mode)
  const g = c.garrison
  // A live defense scales the Shield by how well its owner held the line.
  const shieldPower = g ? Math.round(CARDS[g.shield].power * (defendQ ? TUNING.qualityMult[defendQ] : 1)) : 0
  const wallGuard = siegeGuard(shieldPower)
  const defense = mode === 'siege' ? wallGuard : baseDefenseOf(s, cell) + (mode === 'peril' ? 0 : shieldPower)
  const need = needFor(defense, mode)
  const damage = quality ? attackDamage(cardId, quality, mode) : need
  const result: AttackResult = {
    attackerId: p.id,
    defenderId: owner?.id ?? null,
    cell,
    mode,
    cardId,
    quality,
    puzzle: quality ? trap : null,
    trapped: !!quality && trapped,
    damage,
    defense: need,
    success: false,
    gold: 0,
    shield: g?.shield,
    cardLost: false,
    spikes: 0,
    ...(defendQ ? { defendQ } : {}),
  }
  const how = `${W.emoji} ${W.name}`

  if (mode === 'peril') {
    const P = PERILS[c.peril!]
    result.success = damage >= need
    if (result.success) {
      c.owner = p.id
      c.terrain = 'plain'
      delete c.peril
      p.gold += P.plunder
      p.stats.perils++
      p.stats.plunder += P.plunder
      result.gold = P.plunder
      s.gained = true
      const prize = P.card ? prizeCard(ctx, p, P.card) : null
      if (prize) result.prize = prize
      log(ctx, 'peril', p.id, `${p.name} ${v(p, 'beats')} the ${P.name} with ${how} and ${v(p, 'takes')} ${P.plunder}g${prize ? ` and ${CARDS[prize].emoji} ${CARDS[prize].name}` : ''}!`, P.emoji, {
        amount: P.plunder,
        big: true,
      })
    } else log(ctx, 'fail', p.id, `${p.name} ${v(p, 'is')} driven back from the ${P.name} (${damage} of ${need}).`, '💢')
  } else if (mode === 'raid' && owner) {
    result.success = damage >= need
    if (result.success) {
      const loot = Math.min(owner.gold, Math.round(raidLoot(c) * (W.loot ?? 1)))
      owner.gold -= loot
      p.gold += loot
      p.stats.raids++
      p.stats.plunder += loot
      result.gold = loot
      log(ctx, 'raid', p.id, `${p.name} ${v(p, 'raids')} ${poss(owner)} ${cellName(c)} with ${how}: ${loot}g carried off.`, '🏴', { amount: loot, big: true })
    } else log(ctx, 'fail', p.id, `${poss(owner, true)} ${cellName(c)} holds against ${poss(p)} raid (${damage} of ${need}).`, '🛡️')
  } else if (mode === 'conquer' && owner) {
    result.success = damage >= need
    if (result.success) {
      const plunder = Math.min(owner.gold, TUNING.conquerPlunder * TUNING.landScore[c.terrain])
      owner.gold -= plunder
      p.gold += plunder
      p.stats.conquered++
      p.stats.plunder += plunder
      result.gold = plunder
      c.owner = p.id
      c.garrison = null
      s.gained = true
      if (c.terrain === 'kingdom') {
        if (c.kingdomOf === p.id) c.fort = TUNING.fortRetake
        else p.stats.kingdoms++
      }
      log(ctx, 'conquer', p.id, `${p.name} ${v(p, 'conquers')} ${poss(owner)} ${cellName(c)} with ${how}${plunder ? ` (+${plunder}g)` : ''}!`, '⚔️', {
        amount: plunder,
        big: true,
      })
    } else {
      result.cardLost = cardId !== BASIC_WEAPON
      if (result.cardLost) p.weapons = p.weapons.filter((w) => w !== cardId)
      log(ctx, 'fail', p.id, `${poss(p, true)} assault on ${poss(owner)} ${cellName(c)} fails (${damage} of ${need})${result.cardLost ? `: the ${W.name} is lost` : ''}.`, '💀')
    }
  } else if (mode === 'siege' && owner) {
    const hitFor = Math.max(0, damage - wallGuard)
    c.fort = Math.max(0, (c.fort ?? 0) - hitFor)
    c.hit = true
    result.damage = hitFor
    result.defense = wallGuard
    result.success = hitFor > 0
    result.fortLeft = c.fort
    if (c.fort === 0) {
      const plunder = Math.round(owner.gold * TUNING.kingdomPlunder)
      owner.gold -= plunder
      p.gold += plunder + TUNING.kingdomBounty
      p.stats.kingdoms++
      p.stats.plunder += plunder + TUNING.kingdomBounty
      result.gold = plunder
      result.bounty = TUNING.kingdomBounty
      s.gained = true
      c.owner = p.id
      c.garrison = null
      delete c.fort
      delete c.hit
      log(ctx, 'kingdom', p.id, `${p.name} ${v(p, 'breaches')} the walls and ${v(p, 'captures')} ${poss(owner)} capital! (+${plunder}g and a ${TUNING.kingdomBounty}g bounty)`, '👑', { amount: plunder, big: true })
    } else if (hitFor) log(ctx, 'siege', p.id, `${p.name} ${v(p, 'batters')} ${poss(owner)} capital with ${how}: −${hitFor}, ${c.fort} fortification left.`, '🏰', { amount: hitFor, big: true })
    else log(ctx, 'fail', p.id, `${poss(p, true)} ${W.name} can’t get past ${poss(owner)} garrison.`, '🛡️')
  }

  if (defendQ && owner) {
    const held = defendQ === 'crit' ? 'brilliantly' : defendQ === 'ok' ? 'steadily' : 'shakily'
    log(ctx, 'defend', owner.id, `${owner.name} ${v(owner, 'holds')} the line ${held}: the garrison counts ${shieldPower}${result.success ? ', not enough' : ''}.`, result.success ? '💢' : '🛡️')
  }
  // A failed attack on a spiked garrison pays its owner.
  if (!result.success && g && c.garrison === g && CARDS[g.shield].spikes && owner) {
    const pay = Math.min(p.gold, CARDS[g.shield].spikes!)
    p.gold -= pay
    owner.gold += pay
    result.spikes = pay
    if (pay) log(ctx, 'fail', owner.id, `${p.name} ${v(p, 'falls')} into ${poss(owner)} spiked pit and ${v(p, 'pays')} ${pay}g.`, '🪤', { amount: pay })
  }
  // Whatever happened, the garrison has been seen.
  if (g && c.garrison === g) g.revealed = true

  s.phase = { kind: 'attackOver', result }
  s.lastAttack = result
  checkWin(ctx, p)
}

function enterMarket(ctx: Ctx, p: Player) {
  ctx.s.phase = { kind: 'market', offers: marketOffers(ctx, p) }
}

function marketOffers(ctx: Ctx, p: Player): Offer[] {
  if (!ctx.s.gained) return []
  const pool = Object.values(CARDS).filter((c) => c.tier !== 'basic' && !p.weapons.includes(c.id))
  const weight = { basic: 0, common: 3, rare: 2, legendary: 1 }
  const out: Offer[] = []
  for (let i = 0; i < TUNING.marketOffers && pool.length; i++) {
    const c = pickWeighted(pool, (x) => weight[x.tier], ctx.market)
    pool.splice(pool.indexOf(c), 1)
    out.push({ id: `o${ctx.s.turn}-${i}`, cardId: c.id, price: c.cost })
  }
  return out
}

function buy(ctx: Ctx, p: Player, offerId: string) {
  const ph = ctx.s.phase
  if (ph.kind !== 'market') return
  const o = ph.offers.find((x) => x.id === offerId)!
  ph.offers = ph.offers.filter((x) => x.id !== offerId)
  const c = CARDS[o.cardId]
  p.gold -= o.price
  if (c.kind === 'weapon') p.weapons.push(c.id)
  else p.shields.push(c.id)
  log(ctx, 'buy', p.id, `${p.name} ${v(p, 'buys')} ${c.emoji} ${c.name}.`, '🛒', { amount: o.price })
}

/** A random card of a tier for a peril's prize (gold instead if there's no room). */
function prizeCard(ctx: Ctx, p: Player, tier: CardDef['tier']): string | null {
  const pool = Object.values(CARDS).filter(
    (c) => c.tier === tier && (c.kind === 'weapon' ? !p.weapons.includes(c.id) && p.weapons.length < TUNING.maxWeapons : shieldsOwned(ctx.s, p).length < TUNING.maxShields),
  )
  if (!pool.length) {
    p.gold += 80
    return null
  }
  const c = pool[Math.floor(ctx.market.next() * pool.length)]
  if (c.kind === 'weapon') p.weapons.push(c.id)
  else p.shields.push(c.id)
  return c.id
}

function garrison(ctx: Ctx, p: Player, cell: number, shield: string, trap: Trap | null) {
  const c = ctx.s.cells[cell]
  const old = c.garrison
  if (old && old.shield !== shield) p.shields.push(old.shield)
  if (!old || old.shield !== shield) p.shields.splice(p.shields.indexOf(shield), 1)
  p.gold -= trapCost(trap)
  c.garrison = { id: ctx.s.nextGarrison++, shield, trap, revealed: false }
  log(ctx, 'garrison', p.id, `${p.name} ${v(p, old ? 'changes' : 'garrisons')}${old ? ' the garrison on' : ''} ${their(p)} ${cellName(c)}${trap ? ` and ${v(p, 'sets')} a trap` : ''}.`, '🛡️', {
    amount: trapCost(trap) || undefined,
  })
}

function fortify(ctx: Ctx, p: Player) {
  const c = ctx.s.cells[capitalOf(ctx.s, p.id)]
  c.fort = Math.min(TUNING.fortMax, (c.fort ?? 0) + TUNING.fortifyGain)
  p.gold -= TUNING.fortifyCost
  log(ctx, 'fortify', p.id, `${p.name} ${v(p, 'strengthens')} ${their(p)} capital: fortification ${c.fort}.`, '🏰', { amount: TUNING.fortifyCost })
}

function scout(ctx: Ctx, p: Player, cell: number) {
  const c = ctx.s.cells[cell]
  const g = c.garrison!
  p.gold -= TUNING.scoutCost
  p.intel[g.id] = { shield: g.shield, trap: g.trap }
  log(ctx, 'scout', p.id, `${p.name} ${v(p, 'sends')} scouts to ${poss(playerById(ctx.s, c.owner!))} ${cellName(c)}.`, '🔍', { amount: TUNING.scoutCost })
}

/** Ends the game if this player has just won outright. */
function checkWin(ctx: Ctx, p: Player): boolean {
  const { s } = ctx
  if (s.settings.kingdomWin && kingdomsHeld(s, p.id) >= 2) {
    log(ctx, 'gameOver', p.id, `${p.name} ${v(p, 'holds')} two capitals and ${v(p, 'rules')} the land!`, '👑', { big: true })
    s.phase = { kind: 'gameOver', winnerId: p.id, reason: 'kingdoms' }
    return true
  }
  if (s.settings.landTarget !== null && landScore(s, p.id) >= s.settings.landTarget) {
    log(ctx, 'gameOver', p.id, `${poss(p, true)} realm reaches ${s.settings.landTarget} land and ${isYou(p) ? 'you are' : 'they are'} crowned!`, '👑', { big: true })
    s.phase = { kind: 'gameOver', winnerId: p.id, reason: 'land' }
    return true
  }
  return false
}

/**
 * Score at the round cap: land averaged over the final round (after each ruler's last turn), so
 * moving last isn't an edge. Before the end it's simply land held now.
 */
export function finalScore(s: GameState, playerId: string): number {
  const i = s.players.findIndex((p) => p.id === playerId)
  const n = s.players.length
  if (s.phase.kind !== 'gameOver' || s.phase.reason !== 'rounds' || s.scoreLog.length < n) return landScore(s, playerId)
  const last = s.scoreLog.slice(-n)
  return Math.round((last.reduce((t, row) => t + row[i], 0) / n) * 10) / 10
}

/** Ranking: score, then gold. */
export const ranking = (s: GameState) => [...s.players].sort((a, b) => finalScore(s, b.id) - finalScore(s, a.id) || b.gold - a.gold)

function endTurn(ctx: Ctx) {
  const { s } = ctx
  s.scoreLog.push(s.players.map((p) => landScore(s, p.id)))
  delete s.lastAttack
  s.current = (s.current + 1) % s.players.length
  s.turn++
  if (s.current === 0) {
    s.round++
    if (s.round > s.settings.rounds) {
      s.phase = { kind: 'gameOver', winnerId: null, reason: 'rounds' }
      const best = ranking(s)[0]
      s.phase.winnerId = best.id
      log(ctx, 'gameOver', best.id, `The campaign ends. ${best.name} ${v(best, 'holds')} the most land!`, '🏆', { big: true })
      return
    }
    moveDragon(ctx)
    log(ctx, 'round', currentPlayer(s).id, `Round ${s.round}${s.settings.goal?.mode === 'race' ? '' : ` of ${s.settings.rounds}`}.`, '🔔')
  }
  startTurn(ctx)
}

/** Each new round the dragon prowls to a neighbouring open square, scorching it as it goes. */
function moveDragon(ctx: Ctx) {
  const { s } = ctx
  const at = s.cells.findIndex((c) => c.peril === 'dragon')
  if (at < 0) return
  const options = neighbourTable(s.radius)[at].filter((j) => {
    const c = s.cells[j]
    return c.owner === null && (c.terrain === 'plain' || c.terrain === 'farm')
  })
  if (!options.length) return
  const to = options[Math.floor(ctx.dice.next() * options.length)]
  const from = s.cells[at]
  from.terrain = 'plain'
  delete from.peril
  s.cells[to].terrain = 'peril'
  s.cells[to].peril = 'dragon'
  log(ctx, 'dragon', currentPlayer(s).id, 'The dragon prowls to a new lair.', '🐉')
}

export const phaseIs = <K extends Phase['kind']>(s: GameState, k: K): s is GameState & { phase: Extract<Phase, { kind: K }> } => s.phase.kind === k
