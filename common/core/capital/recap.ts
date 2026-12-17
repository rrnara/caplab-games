// End-of-game recap: the stories behind the final numbers.
import { findOwner, holdingValue, ownerShare } from './engine'
import type { GameState } from './types'

export interface Investment {
  companyId: string
  /** What it cost to get in. */
  cost: number
  /** What it was worth at the end, or fetched when you got out. */
  result: number
  /** Still held at the end. */
  held: boolean
  stake: boolean
}

export interface Recap {
  investments: Investment[]
  best: Investment | null
  worst: Investment | null
  /** Your company's single biggest lap move, as a fraction. */
  biggestSwing: { companyId: string; change: number } | null
  timesReported: number
  rewards: number
  dividends: number
  contractCash: number
  finesPaid: number
  /** Net money from lawsuits, as plaintiff or defendant. */
  lawsuits: number
  /** Cash raised from IPOs. */
  ipoCash: number
}

const ret = (i: Investment) => (i.result - i.cost) / i.cost

export function recapFor(s: GameState, playerId: string): Recap {
  const open = new Map<string, Investment>()
  const done: Investment[] = []
  let timesReported = 0
  let rewards = 0
  let dividends = 0
  let contractCash = 0
  let finesPaid = 0
  let lawsuits = 0
  let ipoCash = 0
  let biggestSwing: Recap['biggestSwing'] = null

  for (const [i, e] of s.events.entries()) {
    const mine = e.playerId === playerId
    const id = e.companyId
    const amt = e.amount ?? 0
    if (e.kind === 'crime' && mine && s.events[i - 1]?.kind === 'tipoff') timesReported++
    if (!mine) continue
    if (e.kind === 'reward') rewards += amt
    if (e.kind === 'stakePayout') dividends += amt
    if (e.kind === 'contractPaid') contractCash += amt
    if (e.kind === 'crimePaid' || e.kind === 'crimeCaught') finesPaid -= amt
    if (e.kind === 'ipo') ipoCash += amt
    if (e.kind === 'settled' || e.kind === 'suitWon' || e.kind === 'suitLost') lawsuits += amt
    if (!id) continue
    if (e.kind === 'buy' || (e.kind === 'bidAccepted' && amt < 0) || (e.kind === 'stakeBought' && amt < 0)) {
      open.set(id, { companyId: id, cost: -amt, result: 0, held: true, stake: e.kind === 'stakeBought' })
    }
    const exit = (result: number) => {
      const inv = open.get(id)
      if (!inv) return
      open.delete(id)
      done.push({ ...inv, result, held: false })
    }
    if (e.kind === 'sell' || e.kind === 'stakeCashout' || (e.kind === 'bidAccepted' && amt > 0)) exit(amt)
    if (e.kind === 'forfeit' || e.kind === 'stakeLost') exit(0)
  }

  for (const inv of open.values()) {
    const o = findOwner(s, inv.companyId)
    if (!o) continue
    if (o.owner.id === playerId) inv.result = Math.round(holdingValue(s, o.holding) * ownerShare(o.holding))
    else {
      const st = o.holding.stakes.find((x) => x.playerId === playerId)
      inv.result = st ? Math.round(holdingValue(s, o.holding) * st.pct) : 0
    }
    done.push(inv)
  }

  const me = s.players.find((p) => p.id === playerId)
  for (const h of me?.holdings ?? []) {
    for (let k = 1; k < h.history.length; k++) {
      const change = h.history[k] / h.history[k - 1] - 1
      if (!biggestSwing || Math.abs(change) > Math.abs(biggestSwing.change)) biggestSwing = { companyId: h.companyId, change }
    }
  }

  const ranked = done.filter((i) => i.cost > 0).sort((a, b) => ret(b) - ret(a))
  return {
    investments: done,
    best: ranked[0] ?? null,
    worst: ranked.length > 1 ? ranked.at(-1)! : null,
    biggestSwing,
    timesReported,
    rewards,
    dividends,
    contractCash,
    finesPaid,
    lawsuits,
    ipoCash,
  }
}

export const returnOf = ret
