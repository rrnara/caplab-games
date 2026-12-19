// Computer players for Captive. A bot knows only the public board, the move history, and its own
// fugitive. It reads the table with deduce(), protects its fugitive, pushes the tokens it
// suspects belong to rivals (the leader first, if opportunistic), and, with guile, disguises
// which token it is protecting.
import { createRng, seedFromString } from '../rng'
import { PERSONAS, type Traits } from '../personas'
import { TUNING } from './config'
import { deduce, moveHarm, movePolicy } from './deduce'
import { currentPlayer } from './engine'
import type { Action, GameState, MoveOption, Player } from './types'

const DEFAULT_TRAITS: Traits = PERSONAS.lion.traits

export function chooseBotAction(s: GameState): Action {
  const ph = s.phase
  if (ph.kind === 'awaitRoll') return { type: 'roll' }
  if (ph.kind === 'roundOver') return { type: 'next' }
  if (ph.kind !== 'choose') throw new Error('Nothing to do')
  const me = currentPlayer(s)
  const scored = scoreOptions(s, me, ph.roll, ph.options)
  return { type: 'move', token: scored[0].token }
}

/** The bot's options, best first, with the value it gave each. */
export function scoreOptions(s: GameState, me: Player, roll: number, options: MoveOption[]) {
  const tr = me.persona ? PERSONAS[me.persona].traits : DEFAULT_TRAITS
  const rng = createRng(seedFromString(`${s.seed}:${s.round}:${s.turn}:${me.id}`))
  const hunch = deduce(s, me.id)
  const before = s.tokens.map((t) => (t.out ? -1 : t.pos))
  const others = s.players.filter((p) => p.id !== me.id)
  const leadScore = Math.max(...others.map((p) => p.score))
  // Opportunists aim at whoever is ahead.
  const weight = (pid: string) => {
    const p = s.players.find((x) => x.id === pid)!
    return 1 + (p.score === leadScore && p.score > 0 ? tr.opportunism * 0.8 : 0)
  }
  const { survive, catch: catchPts } = TUNING.points
  const mine = me.caught ? -1 : me.fugitive
  // How strongly a move would point at our own token, as an observer would read it.
  const live = before.map((p, i) => (p >= 0 ? i : -1)).filter((i) => i >= 0)
  const tell = (c: number) => {
    if (mine < 0) return 0
    const pol = live.map((t) => movePolicy(s.tiles, before, roll, t)[c])
    const mean = pol.reduce((a, b) => a + b, 0) / pol.length
    const ownP = pol[live.indexOf(mine)]
    return mean > 0 ? Math.log(Math.max(1e-6, ownP) / mean) : 0
  }

  // Bluffing is only worth it while moving our own fugitive costs almost nothing.
  const ownMove = mine >= 0 ? options.find((o) => o.token === mine) : undefined
  const cheapOwn = !!ownMove && ownMove.catchChance === 0 && moveHarm(s.tiles, before, mine, roll).harm < 0.05
  const out = options.map((o) => {
    const { harm, bumped, relief } = moveHarm(s.tiles, before, o.token, roll)
    let val = 0
    if (o.token === mine) {
      // Our own fugitive: losing the survival bonus, scaled by how careful we are.
      const fear = 1.4 - tr.riskTolerance * 0.8
      val -= survive * (o.catchChance + Math.max(0, harm) * 0.9) * fear
    } else {
      const h = hunch[o.token]
      const valueOwner = Object.entries(h.owner).reduce((a, [pid, pr]) => a + pr * weight(pid), 0)
      // Catching a rival now, and pressure that brings them closer.
      val += o.catchChance * catchPts * valueOwner
      val += Math.max(0, harm) * valueOwner * survive * (0.35 + tr.aggression * 0.5)
    }
    if (bumped >= 0) {
      if (bumped === mine) val += relief * survive * 1.2
      else val -= relief * Object.entries(hunch[bumped].owner).reduce((a, [pid, pr]) => a + pr * weight(pid), 0) * survive * 0.6
    }
    // Disguise: avoid moves that give away our token; foxes even push their own when it's safe.
    if (cheapOwn) val -= tr.guile * 0.6 * Math.max(0, tell(o.token))
    val += (rng.next() - 0.5) * (0.3 + tr.guile * 0.4)
    return { token: o.token, val }
  })
  return out.sort((a, b) => b.val - a.val)
}
