// Monte Carlo balance check for Capital. Run from the repo root:
//   npx tsx common/scripts/capital-sim.ts [games=5000]
import { applyAction, createGame, currentPlayer, holdingValue, legalActions, netWorth } from '../core/capital'
import type { Action, GameState } from '../core/capital'

type Policy = (s: GameState, actions: Action[]) => Action

const find = (actions: Action[], type: Action['type']) => actions.find((a) => a.type === type)

/** Sell the least valuable holding first. */
const sellCheapest: Policy = (s, actions) => {
  const p = currentPlayer(s)
  const cheapest = [...p.holdings].sort((a, b) => holdingValue(s, a) - holdingValue(s, b))[0]
  return actions.find((a) => a.type === 'sell' && a.companyId === cheapest.companyId)!
}

const policies: Record<string, Policy> = {
  neverBuy: (s, a) =>
    s.phase.kind === 'liquidate' ? sellCheapest(s, a) : (find(a, 'decline') ?? find(a, 'crimePay') ?? a[0]),

  alwaysBuy: (s, a) =>
    s.phase.kind === 'liquidate' ? sellCheapest(s, a) : (find(a, 'buy') ?? find(a, 'crimeGamble') ?? a[0]),

  sensible: (s, a) => {
    const p = currentPlayer(s)
    switch (s.phase.kind) {
      case 'buyDecision': {
        const c = s.companies[s.phase.companyId]
        return p.cash - c.price >= 300 ? (find(a, 'buy') ?? a[0]) : find(a, 'decline')!
      }
      case 'crimeDecision': {
        const ph = s.phase
        const expectedGamble = (1 - ph.escapeChance) * ph.failFine
        if (p.cash < ph.fine) return find(a, 'crimeForfeit')!
        return expectedGamble < ph.fine ? find(a, 'crimeGamble')! : find(a, 'crimePay')!
      }
      case 'liquidate':
        return sellCheapest(s, a)
      default:
        return a[0]
    }
  },
}

function pct(sorted: number[], q: number) {
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
}

const games = Number(process.argv[2] ?? 5000)
const run = (policy: Policy, seed: number, zillionaireNetWorth?: number | null) => {
  let s = createGame({ players: ['Sim'], seed, settings: zillionaireNetWorth === undefined ? {} : { zillionaireNetWorth } })
  while (s.phase.kind !== 'gameOver') s = applyAction(s, policy(s, legalActions(s)))
  return s
}

console.log(`Capital sim — ${games} single-player games per policy`)
console.log(`Net worth columns: Zillionaire disabled. zill%: games won early at the default threshold.\n`)
console.log('policy      mean   p10   p50   p90   p95   bankrupt  avgCompanies  zill%')

for (const [name, policy] of Object.entries(policies)) {
  const worths: number[] = []
  let bankrupt = 0
  let companies = 0
  let zillionaire = 0
  for (let seed = 0; seed < games; seed++) {
    const s = run(policy, seed, null)
    const p = s.players[0]
    if (p.status === 'bankrupt') bankrupt++
    companies += p.holdings.length
    worths.push(netWorth(s, p))
    const z = run(policy, seed)
    if (z.phase.kind === 'gameOver' && z.phase.reason === 'zillionaire') zillionaire++
  }
  worths.sort((a, b) => a - b)
  const mean = Math.round(worths.reduce((x, y) => x + y, 0) / games)
  console.log(
    [
      name.padEnd(10),
      String(mean).padStart(5),
      ...[0.1, 0.5, 0.9, 0.95].map((q) => String(pct(worths, q)).padStart(5)),
      `${((bankrupt / games) * 100).toFixed(1)}%`.padStart(9),
      (companies / games).toFixed(1).padStart(13),
      `${((zillionaire / games) * 100).toFixed(1)}%`.padStart(6),
    ].join(' '),
  )
}

