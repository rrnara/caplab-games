// How each persona fares in Capital. Run from the repo root:
//   npx tsx common/scripts/capital-bots.ts [games=3000] [boardId]
import { applyAction, BOARDS, chooseBotAction, createGame, netWorth, PERSONA_IDS, type PersonaId } from '../core/capital'
import { createRng, shuffle } from '../core/rng'

const games = Number(process.argv[2] ?? 3000)
const boards = process.argv[3] ? [process.argv[3]] : BOARDS.map((b) => b.id)
const byBoard: Record<string, { games: number; zillionaire: number; bankrupt: number; turns: number; winWorth: number }> = {}
const stats = Object.fromEntries(
  PERSONA_IDS.map((id) => [id, { games: 0, wins: 0, worth: 0, bankrupt: 0, companies: 0 }]),
) as Record<PersonaId, { games: number; wins: number; worth: number; bankrupt: number; companies: number }>
let zillionaire = 0
const eventCounts: Record<string, number> = {}

const pickRng = createRng(7)
for (let seed = 0; seed < games; seed++) {
  const lineup = shuffle(PERSONA_IDS, pickRng).slice(0, 3)
  const board = boards[seed % boards.length]
  let s = createGame({ players: lineup.map((persona) => ({ name: persona, persona })), seed, board })
  for (let i = 0; i < 20000 && s.phase.kind !== 'gameOver'; i++) s = applyAction(s, chooseBotAction(s))
  if (s.phase.kind !== 'gameOver') throw new Error(`game stuck: board ${board} seed ${seed}`)
  const b = (byBoard[board] ??= { games: 0, zillionaire: 0, bankrupt: 0, turns: 0, winWorth: 0 })
  b.games++
  b.turns += s.turn
  if (s.phase.reason === 'zillionaire') b.zillionaire++
  b.bankrupt += s.players.filter((p) => p.status === 'bankrupt').length
  b.winWorth += Math.max(...s.players.map((p) => netWorth(s, p)))
  if (s.phase.reason === 'zillionaire') zillionaire++
  for (const e of s.events) eventCounts[e.kind] = (eventCounts[e.kind] ?? 0) + 1
  for (const p of s.players) {
    const st = stats[p.persona!]
    st.games++
    st.worth += netWorth(s, p)
    st.companies += p.holdings.length
    if (p.status === 'bankrupt') st.bankrupt++
    if (s.phase.winnerId === p.id) st.wins++
  }
}

console.log(`${games} three-bot games · Zillionaire ended ${((zillionaire / games) * 100).toFixed(1)}% of games\n`)
console.log('persona   win%   avgWorth  bankrupt  companies')
for (const [id, st] of Object.entries(stats).sort((a, b) => b[1].wins / b[1].games - a[1].wins / a[1].games)) {
  console.log(
    `${id.padEnd(8)} ${((st.wins / st.games) * 100).toFixed(1).padStart(5)}%  ${String(Math.round(st.worth / st.games)).padStart(8)}  ${((st.bankrupt / st.games) * 100).toFixed(1).padStart(7)}%  ${(st.companies / st.games).toFixed(1).padStart(9)}`,
  )
}
console.log('\n(33.3% win rate = average in a 3-player game)')

const per = (k: string) => ((eventCounts[k] ?? 0) / games).toFixed(2)
console.log('\nInteractions per game:')
console.log(`  funding rounds offered ${per('stakeOffer')} · stakes bought ${per('stakeBought')} (×2 events) · dividends ${per('stakePayout')}`)
console.log(`  buyout bids ${per('bid')} · accepted ${per('bidAccepted')} (×2 events) · rejected ${per('bidRejected')}`)
console.log(`  tip-offs ${per('tipoff')} · rewards ${per('reward')}`)
console.log(`  contracts drawn ${per('contract')} · paid out ${per('contractPaid')}`)
console.log(`  headlines ${per('headline')} · loans ${per('borrow')} · insured ${per('insure')} · claims ${per('insured')}`)
console.log(`  lawsuits ${per('lawsuit')} · settled ${per('settled')} · insured at purchase/later ${per('insure')}`)
console.log(`  IPOs ${per('ipo')}`)
console.log(`  hostile takeovers ${per('hostile')} · seized ${(Number(per('takeover')) / 2).toFixed(2)} · stakes grabbed ${(Number(per('shareGrab')) / 2).toFixed(2)} · defended ${per('defended')} · backfired ${(Number(per('backfire')) / 2).toFixed(2)}`)
console.log(`  negotiations ${per('negotiated')} (×2 when a deal is struck) · founders walked ${per('walkedAway')}`)
console.log(`  companies sold ${per('sell')} · stakes sold ${per('stakeCashout')} · big value swings ${per('valueMove')}`)

console.log('\nboard     zillionaire%  turns  bankrupt/game  winnerWorth')
for (const [id, b] of Object.entries(byBoard))
  console.log(
    `${id.padEnd(9)} ${((b.zillionaire / b.games) * 100).toFixed(1).padStart(11)}%  ${(b.turns / b.games).toFixed(0).padStart(5)}  ${(b.bankrupt / b.games).toFixed(2).padStart(13)}  ${Math.round(b.winWorth / b.games).toString().padStart(11)}`,
  )
