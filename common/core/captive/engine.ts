import { createRng, deriveSeed, rollDie, shuffle } from '../rng'
import { makeTiles } from './board'
import { districtById, tokenLabel, TUNING } from './config'
import type { Action, GameEvent, GameState, MoveOption, NewPlayer, Phase, Player, RoundScore, Settings, Tile } from './types'

export const DEFAULT_SETTINGS: Settings = { rounds: TUNING.rounds, turnsEach: TUNING.turnsEach }

export function createGame(opts: { seed: number; players: NewPlayer[]; district?: string; settings?: Partial<Settings> }): GameState {
  const d = districtById(opts.district)
  if (opts.players.length < 2 || opts.players.length > TUNING.tokens - 1) throw new Error('Captive needs 2–5 players')
  const players: Player[] = opts.players.map((p, i) => ({
    id: `p${i}`,
    name: p.name,
    persona: p.persona,
    score: 0,
    fugitive: -1,
    caught: false,
    stats: { survived: 0, catches: 0, decoys: 0, ownGoals: 0 },
  }))
  const s: GameState = {
    version: 1,
    seed: opts.seed,
    settings: { ...DEFAULT_SETTINGS, turnsEach: d.turnsEach, ...opts.settings },
    district: d.id,
    size: d.size,
    bump: d.bump,
    tiles: makeTiles(opts.seed, d),
    starts: [...d.starts],
    tokens: [],
    players,
    current: 0,
    round: 1,
    turn: 0,
    phase: { kind: 'awaitRoll' },
    lastRoll: null,
    history: [],
    events: [],
    scoreLog: [],
    rng: { dice: deriveSeed(opts.seed, 'dice'), deal: deriveSeed(opts.seed, 'deal') },
  }
  deal(s)
  return s
}

/** A fresh round: tokens back to their starts, fugitives dealt in secret. */
function deal(s: GameState) {
  const rng = createRng(s.rng.deal)
  const order = shuffle(
    s.starts.map((_, i) => i),
    rng,
  )
  s.rng.deal = rng.state
  // Characters swap starting spots each night, so none is always the one nearest the Lamp.
  const spots = shuffle(s.starts, rng)
  s.rng.deal = rng.state
  s.tokens = spots.map((pos, id) => ({ id, pos, out: false }))
  s.players.forEach((p, i) => {
    p.fugitive = order[i]
    p.caught = false
  })
  s.history = []
  s.turn = 0
  s.current = (s.round - 1) % s.players.length
  s.phase = { kind: 'awaitRoll' }
  s.lastRoll = null
}

export const pathLength = (s: { tiles: Tile[] }) => s.tiles.length
export const currentPlayer = (s: GameState) => s.players[s.current]
export const playerById = (s: GameState, id: string) => s.players.find((p) => p.id === id)!
export const liveTokens = (s: GameState) => s.tokens.filter((t) => !t.out)
export const roundTurns = (s: GameState) => s.settings.turnsEach * s.players.length
export const turnsLeft = (s: GameState) => roundTurns(s) - s.turn

/** Who must act: the player on turn, or between rounds the first person at the table. */
export function actingPlayer(s: GameState): Player {
  if (s.phase.kind === 'roundOver' || s.phase.kind === 'gameOver') return s.players.find((p) => !p.persona) ?? currentPlayer(s)
  return currentPlayer(s)
}

/** Where a token from `pos` ends after `roll`, before any random fog drift (fog: both results). */
export function landing(tiles: Tile[], pos: number, roll: number): { land: number; results: number[]; tile: Tile['kind'] } {
  const L = tiles.length
  const land = pos + roll
  if (land >= L) return { land, results: [L], tile: 'street' }
  const t = tiles[land]
  if (t.kind === 'tram') return { land, results: [Math.min(L, land + t.jump)], tile: 'tram' }
  if (t.kind === 'hideout') return { land, results: [Math.max(0, land - t.jump)], tile: 'hideout' }
  if (t.kind === 'fog') return { land, results: [Math.min(L, land + t.jump), Math.max(0, land - t.jump)], tile: 'fog' }
  return { land, results: [land], tile: 'street' }
}

export function moveOptions(s: GameState, roll: number): MoveOption[] {
  const L = pathLength(s)
  return liveTokens(s).map((t) => {
    const { land, results, tile } = landing(s.tiles, t.pos, roll)
    const catchChance = results.filter((r) => r >= L).length / results.length
    const to = tile === 'fog' ? land : results[0]
    const bumps = to < L && tile !== 'fog' ? s.tokens.find((o) => !o.out && o.id !== t.id && o.pos === to)?.id : undefined
    return {
      token: t.id,
      land,
      to,
      tile,
      fog: tile === 'fog' ? [results[1], results[0]] : undefined,
      caught: catchChance === 1,
      catchChance,
      bumps,
    }
  })
}

/** Chance a token on `pos` is caught by the next move made with it (exact, over the six faces). */
export function catchOdds(tiles: Tile[], pos: number): number {
  if (pos >= tiles.length) return 1
  let n = 0
  for (let r = 1; r <= 6; r++) {
    const { results } = landing(tiles, pos, r)
    n += results.filter((x) => x >= tiles.length).length / results.length
  }
  return n / 6
}

/** How much danger a token on `pos` is in: caught by the next push, or by the one after (half weight). */
export function dangerAt(tiles: Tile[], pos: number): number {
  if (pos >= tiles.length) return 1
  let next = 0
  for (let r = 1; r <= 6; r++) {
    const { results } = landing(tiles, pos, r)
    for (const x of results) next += catchOdds(tiles, x) / results.length
  }
  return Math.min(1, catchOdds(tiles, pos) + 0.5 * (next / 6))
}

// ---------- the chronicle: "You push" vs "Tigra pushes" ----------
const isYou = (p: Player) => p.name === 'You'
const v = (p: Player, base: string, third = `${base}s`) => (isYou(p) ? base : third)
export const poss = (p: Player) => (isYou(p) ? 'your' : `${p.name}’s`)

function log(s: GameState, kind: GameEvent['kind'], text: string, extra: { playerId?: string; token?: number } = {}) {
  s.events.push({ kind, text, round: s.round, ...extra })
  if (s.events.length > 200) s.events.splice(0, s.events.length - 200)
}

export function illegal(s: GameState, a: Action): string | null {
  const ph = s.phase
  switch (a.type) {
    case 'roll':
      return ph.kind === 'awaitRoll' ? null : 'Not time to roll'
    case 'move':
      if (ph.kind !== 'choose') return 'Roll first'
      return ph.options.some((o) => o.token === a.token) ? null : 'That token is off the board'
    case 'next':
      return ph.kind === 'roundOver' ? null : 'The round is still on'
  }
}

export function applyAction(prev: GameState, a: Action): GameState {
  const why = illegal(prev, a)
  if (why) throw new Error(why)
  const s: GameState = structuredClone(prev)
  if (a.type === 'roll') {
    const rng = createRng(s.rng.dice)
    const roll = rollDie(rng)
    s.rng.dice = rng.state
    s.lastRoll = roll
    s.phase = { kind: 'choose', roll, options: moveOptions(s, roll) }
  } else if (a.type === 'move') move(s, a.token)
  else nextRound(s)
  return s
}

function move(s: GameState, id: number) {
  const ph = s.phase as Extract<Phase, { kind: 'choose' }>
  const p = currentPlayer(s)
  const L = pathLength(s)
  const t = s.tokens[id]
  const before = s.tokens.map((x) => (x.out ? -1 : x.pos))
  const { land, results, tile } = landing(s.tiles, t.pos, ph.roll)
  let to = results[0]
  if (tile === 'fog') {
    const rng = createRng(s.rng.dice)
    to = rng.next() < 0.5 ? results[0] : results[1]
    s.rng.dice = rng.state
  }
  const name = tokenLabel(id)
  log(s, 'move', `${p.name} ${v(p, 'push', 'pushes')} ${name} ${ph.roll} ${land >= L ? 'under the Lamp!' : `to square ${land}`}`, {
    playerId: p.id,
    token: id,
  })
  if (land < L && tile === 'tram') log(s, 'tram', `🚋 A tram carries ${name} ahead to ${to >= L ? 'the Lamp!' : `square ${to}`}`, { token: id })
  if (land < L && tile === 'hideout') log(s, 'hideout', `🏚️ ${name} slips into a hideout, back to square ${to}`, { token: id })
  if (land < L && tile === 'fog') log(s, 'fog', `🌫️ The fog drifts ${name} ${to > land ? 'ahead' : 'back'} to ${to >= L ? 'the Lamp!' : `square ${to}`}`, { token: id })
  t.pos = Math.min(to, L)
  const rec: GameState['history'][number] = { playerId: p.id, token: id, roll: ph.roll, before, to: t.pos }

  if (t.pos >= L) catchToken(s, p, id, rec)
  else {
    const hit = s.tokens.find((o) => !o.out && o.id !== id && o.pos === t.pos)
    if (hit) {
      hit.pos = Math.max(0, hit.pos - s.bump)
      rec.bumped = hit.id
      log(s, 'bump', `💥 ${name} bumps ${tokenLabel(hit.id)} back to square ${hit.pos}`, { token: hit.id })
    }
  }
  s.history.push(rec)
  s.turn++
  if (s.players.every((x) => x.caught) || s.turn >= roundTurns(s)) return endRound(s)
  s.current = (s.current + 1) % s.players.length
  s.phase = { kind: 'awaitRoll' }
}

function catchToken(s: GameState, mover: Player, id: number, rec: GameState['history'][number]) {
  const t = s.tokens[id]
  const owner = s.players.find((p) => p.fugitive === id) ?? null
  t.out = true
  t.ownerId = owner?.id ?? null
  rec.caught = true
  const name = tokenLabel(id)
  if (!owner) {
    mover.stats.decoys++
    log(s, 'decoy', `🔦 The Lamp finds ${name}: just a decoy. Nobody's fugitive.`, { playerId: mover.id, token: id })
    return
  }
  owner.caught = true
  if (owner.id === mover.id) {
    mover.stats.ownGoals++
    log(s, 'own', `🔦 ${name} was ${poss(owner)} own fugitive! ${owner.name} ${v(owner, 'turn')} hunter.`, { playerId: owner.id, token: id })
    return
  }
  mover.score += TUNING.points.catch
  mover.stats.catches++
  log(s, 'catch', `🔦 Caught! ${name} was ${poss(owner)} fugitive. ${mover.name} ${v(mover, 'score')} ${TUNING.points.catch}; ${owner.name} ${v(owner, 'turn')} hunter.`, {
    playerId: mover.id,
    token: id,
  })
}

function endRound(s: GameState) {
  const catches: Record<string, number> = {}
  for (const h of s.history) {
    if (!h.caught) continue
    const owner = s.players.find((p) => p.fugitive === h.token)
    if (owner && owner.id !== h.playerId) catches[h.playerId] = (catches[h.playerId] ?? 0) + TUNING.points.catch
  }
  const scores: RoundScore[] = s.players.map((p) => {
    const survive = p.caught ? 0 : TUNING.points.survive
    if (survive) {
      p.score += survive
      p.stats.survived++
    }
    return { playerId: p.id, survive, catches: catches[p.id] ?? 0 }
  })
  const survivors = s.players.filter((p) => !p.caught)
  log(
    s,
    'round',
    survivors.length
      ? `🌅 Dawn. ${survivors.map((p) => p.name).join(', ')} ${survivors.length === 1 && isYou(survivors[0]) ? 'slip' : survivors.length === 1 ? 'slips' : 'slip'} away (+${TUNING.points.survive}).`
      : '🌅 Dawn. Every fugitive was caught.',
  )
  s.scoreLog.push(s.players.map((p) => p.score))
  const owners: Record<number, string | null> = {}
  for (const t of s.tokens) owners[t.id] = s.players.find((p) => p.fugitive === t.id)?.id ?? null
  s.phase = { kind: 'roundOver', scores, owners }
}

function nextRound(s: GameState) {
  if (s.round >= s.settings.rounds) {
    const winner = ranking(s)[0]
    s.phase = { kind: 'gameOver', winnerId: winner.id }
    log(s, 'gameOver', `🏆 ${winner.name} ${v(winner, 'win')} with ${winner.score} points!`, { playerId: winner.id })
    return
  }
  s.round++
  deal(s)
}

/** Best first: points, then catches, then rounds survived. */
export const ranking = (s: GameState) =>
  [...s.players].sort((a, b) => b.score - a.score || b.stats.catches - a.stats.catches || b.stats.survived - a.stats.survived)

/** Every legal action (for tests and random play). */
export function legalActions(s: GameState): Action[] {
  const ph = s.phase
  if (ph.kind === 'awaitRoll') return [{ type: 'roll' }]
  if (ph.kind === 'choose') return ph.options.map((o) => ({ type: 'move', token: o.token }))
  if (ph.kind === 'roundOver') return [{ type: 'next' }]
  return []
}
