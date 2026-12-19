// Reading the table: who is protecting which token, judged only from public moves.
// Model: a player moving a token is assumed to push others' tokens toward the Lamp and keep
// their own fugitive safe. Each move's chance under every "their fugitive is token t"
// hypothesis is a softmax over that player's options; the joint posterior over all ways the
// fugitives could be dealt is then exact (at most 360 deals).
import { dangerAt, landing } from './engine'
import { TOKENS } from './config'
import type { GameState, MoveRecord, Tile } from './types'

/** How sharply players are assumed to follow their interest (higher = more telling). */
const BETA = 3
const SELF = 3
const OTHERS = 1

/** Danger added to a token by moving it with this roll (fog: the average), and who it bumps. */
export function moveHarm(tiles: Tile[], before: number[], token: number, roll: number, bump = 3) {
  const L = tiles.length
  const pos = before[token]
  const { results, tile } = landing(tiles, pos, roll)
  const after = results.reduce((a, r) => a + (r >= L ? 1 : dangerAt(tiles, r)), 0) / results.length
  const to = results[0]
  const bumped = tile !== 'fog' && to < L ? before.findIndex((p, i) => i !== token && p === to) : -1
  return { harm: after - dangerAt(tiles, pos), bumped, relief: bumped >= 0 ? dangerAt(tiles, before[bumped]) - dangerAt(tiles, Math.max(0, before[bumped] - bump)) : 0 }
}

/** P(choosing each live token | the mover's fugitive is `own`), over the tokens live in `before`. */
export function movePolicy(tiles: Tile[], before: number[], roll: number, own: number): number[] {
  const u = before.map((p, c) => {
    if (p < 0) return -Infinity
    const { harm, bumped, relief } = moveHarm(tiles, before, c, roll)
    return (c === own ? -SELF * harm : OTHERS * harm) + (bumped === own ? SELF * relief : 0)
  })
  const m = Math.max(...u)
  const e = u.map((x) => (x === -Infinity ? 0 : Math.exp(BETA * (x - m))))
  const z = e.reduce((a, b) => a + b, 0)
  return e.map((x) => x / z)
}

export interface Hunch {
  /** Chance each player owns this token. */
  owner: Record<string, number>
  decoy: number
  /** Known for sure (caught, or the viewer's own). */
  known: boolean
}

/** Per-move likelihood of each token being the mover's fugitive. */
function likelihoods(s: GameState, rec: MoveRecord): number[] {
  return rec.before.map((p, t) => (p < 0 ? 0 : movePolicy(s.tiles, rec.before, rec.roll, t)[rec.token]))
}

/** What `viewerId` (or a bystander, with null) can infer about every token this round. */
export function deduce(s: GameState, viewerId: string | null): Hunch[] {
  const n = s.tokens.length
  const viewer = viewerId ? s.players.find((p) => p.id === viewerId) : undefined
  const fixed = new Map<string, number>()
  for (const t of s.tokens) if (t.out && t.ownerId) fixed.set(t.ownerId, t.id)
  if (viewer) fixed.set(viewer.id, viewer.fugitive)
  const taken = new Set(fixed.values())
  const unknown = s.players.filter((p) => !fixed.has(p.id))
  const candidates = s.tokens.filter((t) => !t.out && !taken.has(t.id)).map((t) => t.id)

  // W[p][t]: product of p's move likelihoods if t were p's fugitive (only moves made while still hidden).
  const W = unknown.map(() => Array(n).fill(1) as number[])
  s.history.forEach((rec) => {
    const k = unknown.findIndex((p) => p.id === rec.playerId)
    if (k < 0) return
    const lik = likelihoods(s, rec)
    for (let t = 0; t < n; t++) W[k][t] *= lik[t]
    // Rescale so long rounds can't underflow (the posterior is unchanged).
    const top = Math.max(...W[k])
    if (top > 0) for (let t = 0; t < n; t++) W[k][t] /= top
  })

  const own = Array.from({ length: n }, () => unknown.map(() => 0))
  let total = 0
  const pickFrom = (k: number, used: Set<number>, weight: number, chosen: number[]) => {
    if (k === unknown.length) {
      total += weight
      chosen.forEach((t, j) => (own[t][j] += weight))
      return
    }
    for (const t of candidates) {
      if (used.has(t)) continue
      used.add(t)
      chosen.push(t)
      pickFrom(k + 1, used, weight * W[k][t], chosen)
      chosen.pop()
      used.delete(t)
    }
  }
  pickFrom(0, new Set(), 1, [])

  return s.tokens.map((t) => {
    const owner: Record<string, number> = {}
    for (const [pid, tid] of fixed) if (tid === t.id) return { owner: { [pid]: 1 }, decoy: 0, known: true }
    if (t.out) return { owner: {}, decoy: 1, known: true }
    let sum = 0
    unknown.forEach((p, j) => {
      const x = total > 0 ? own[t.id][j] / total : 0
      owner[p.id] = x
      sum += x
    })
    return { owner, decoy: Math.max(0, 1 - sum), known: false }
  })
}

export interface Reason {
  playerId: string
  /** Positive: makes it more likely this token is theirs. */
  weight: number
  text: string
}

/**
 * Why the hunch about `token` leans the way it does: the moves that moved it most, in words.
 * Each move's weight is how much likelier it was if `token` were the mover's fugitive than
 * if one of the other live tokens were (log ratio, as deduce() uses it).
 */
export function explainHunch(s: GameState, viewerId: string | null, token: number, limit = 5): { facts: string[]; reasons: Reason[] } {
  const facts: string[] = []
  const viewer = viewerId ? s.players.find((p) => p.id === viewerId) : undefined
  const name = (id: string) => s.players.find((p) => p.id === id)!.name
  const tName = (id: number) => `${TOKENS[id].emoji} ${TOKENS[id].name}`
  for (const p of s.players) {
    if (p.id === viewerId) continue
    const out = s.tokens.find((t) => t.out && t.ownerId === p.id)
    if (out) facts.push(`Not ${name(p.id)}’s: theirs was the ${tName(out.id)}, caught tonight.`)
  }
  if (viewer && viewer.fugitive !== token) facts.push('Not yours: you’re hiding the ' + tName(viewer.fugitive) + '.')
  facts.push(`Two of the six are decoys: whatever no one seems to be protecting.`)

  const hidden = (pid: string) => !s.tokens.some((t) => t.out && t.ownerId === pid) && pid !== viewerId
  const reasons: Reason[] = []
  // Moves that didn't touch this token, summed per player into one line.
  const indirect = new Map<string, { weight: number; n: number }>()
  for (const rec of s.history) {
    if (!hidden(rec.playerId) || rec.before[token] < 0) continue
    const lik = likelihoods(s, rec)
    const others = lik.filter((_, i) => i !== token && rec.before[i] >= 0 && (!viewer || i !== viewer.fugitive))
    if (!others.length) continue
    const mean = others.reduce((a, b) => a + b, 0) / others.length
    const weight = Math.log(Math.max(1e-9, lik[token]) / Math.max(1e-9, mean))
    if (Math.abs(weight) < 0.1) continue
    const who = name(rec.playerId)
    const own = moveHarm(s.tiles, rec.before, token, rec.roll)
    const steps = s.tiles.length - rec.before[token]
    let text: string | null = null
    if (rec.token === token) {
      if (rec.caught) text = `${who} pushed it under the Lamp.`
      else if (own.harm > 0.04) text = `${who} pushed it ${rec.roll} toward the Lamp (from ${steps} steps away). People rarely do that to their own.`
      else if (own.harm < -0.02) text = `${who} moved it somewhere safer.`
      else text = `${who} moved it while it was still safe: cheap cover, or a bluff.`
    } else if (rec.bumped === token) text = `${who} bumped it back to safety with the ${tName(rec.token)}.`
    else if (own.harm > 0.04) text = `${who} could have pushed it toward the Lamp with a ${rec.roll}, but pushed the ${tName(rec.token)} instead.`
    if (text) reasons.push({ playerId: rec.playerId, weight, text })
    else {
      const e = indirect.get(rec.playerId) ?? { weight: 0, n: 0 }
      e.weight += weight
      e.n++
      indirect.set(rec.playerId, e)
    }
  }
  // Same sentence twice: one line, weights added.
  const merged = new Map<string, Reason & { n: number }>()
  for (const r of reasons) {
    const m = merged.get(r.text)
    if (m) {
      m.weight += r.weight
      m.n++
    } else merged.set(r.text, { ...r, n: 1 })
  }
  reasons.length = 0
  for (const m of merged.values()) reasons.push({ playerId: m.playerId, weight: m.weight, text: m.n > 1 ? `${m.text} (×${m.n})` : m.text })
  for (const [pid, e] of indirect) {
    if (Math.abs(e.weight) < 0.25) continue
    reasons.push({
      playerId: pid,
      weight: e.weight,
      text:
        e.weight > 0
          ? `${name(pid)} pushed other tokens toward the Lamp instead of this one (${e.n === 1 ? 'once' : `${e.n} times`}).`
          : `${name(pid)}’s other moves (${e.n}) fit better with a different token being theirs.`,
    })
  }
  if (!reasons.length && s.history.length) facts.unshift('Far from the Lamp, a push says very little: the telling moves come as tokens get close.')
  reasons.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
  return { facts, reasons: reasons.slice(0, limit) }
}
