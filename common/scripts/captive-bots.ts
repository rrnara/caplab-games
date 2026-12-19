// Balance check for Captive: bot-vs-bot win rates, how rounds end, and how readable the table is.
// npx tsx common/scripts/captive-bots.ts [games] [players]
import { applyAction, chooseBotAction, createGame, deduce, PERSONA_IDS, type PersonaId } from '../core/captive'

const games = Number(process.argv[2] ?? 200)
const players = Number(process.argv[3] ?? 4)
const district = process.argv[4]
const wins: Record<string, number> = {}
const seats: Record<string, number> = {}
const seatWins: number[] = Array(players).fill(0)
let rounds = 0
let roundTurns = 0
let allCaught = 0
let caught = 0
let decoys = 0
let ownGoals = 0
let surviveShare = 0
let pointsTotal = 0
let readSum = 0
let readN = 0
let hunterCatches = 0
let catchesTotal = 0
let margin = 0
const surv: Record<string, number> = {}
const cat: Record<string, number> = {}

for (let g = 0; g < games; g++) {
  const ids = [...PERSONA_IDS].sort(() => Math.random() - 0.5).slice(0, players) as PersonaId[]
  let s = createGame({ players: ids.map((id) => ({ name: id, persona: id })), seed: g * 7919 + 13, district })
  let guard = 0
  while (s.phase.kind !== 'gameOver') {
    if (s.phase.kind === 'choose') {
      const mover = s.players[s.current]
      const prev = s
      s = applyAction(s, chooseBotAction(s))
      const rec = s.history[s.history.length - 1] ?? prev.history[prev.history.length - 1]
      if (rec?.caught && s.tokens[rec.token].ownerId && s.tokens[rec.token].ownerId !== mover.id) {
        catchesTotal++
        if (mover.caught && prev.players.find((p) => p.id === mover.id)!.caught) hunterCatches++
      }
    } else if (s.phase.kind === 'roundOver') {
      rounds++
      roundTurns += s.turn
      if (s.players.every((p) => p.caught)) allCaught++
      caught += s.players.filter((p) => p.caught).length
      // How well a bystander reads the table at dawn: chance put on the true owner of each hidden fugitive.
      const h = deduce(s, null)
      for (const p of s.players)
        if (!p.caught) {
          readSum += h[p.fugitive].owner[p.id] ?? 0
          readN++
        }
      for (const sc of s.phase.scores) surviveShare += sc.survive
      s = applyAction(s, chooseBotAction(s))
    } else s = applyAction(s, chooseBotAction(s))
    if (++guard > 5000) throw new Error('stuck')
  }
  for (const p of s.players) {
    seats[p.persona!] = (seats[p.persona!] ?? 0) + 1
    surv[p.persona!] = (surv[p.persona!] ?? 0) + p.stats.survived
    cat[p.persona!] = (cat[p.persona!] ?? 0) + p.stats.catches
    decoys += p.stats.decoys
    ownGoals += p.stats.ownGoals
    pointsTotal += p.score
  }
  const sorted = [...s.players].sort((a, b) => b.score - a.score)
  margin += sorted[0].score - sorted[1].score
  const w = s.players.find((p) => p.id === s.phase.kind && false) ?? s.players.find((p) => s.phase.kind === 'gameOver' && p.id === s.phase.winnerId)!
  wins[w.persona!] = (wins[w.persona!] ?? 0) + 1
  seatWins[s.players.indexOf(w)]++
}

const pct = (n: number, d: number) => `${((100 * n) / d).toFixed(0)}%`
console.log(`${games} games · ${players} players · ${district ?? 'oldtown'}`)
console.log(`round: ${(roundTurns / rounds / players).toFixed(1)} turns each · all caught ${pct(allCaught, rounds)} · fugitives caught ${(caught / rounds).toFixed(2)}/${players} · decoys ${(decoys / rounds).toFixed(2)} · own goals ${(ownGoals / rounds).toFixed(2)}`)
console.log(`points from surviving ${pct(surviveShare, pointsTotal)} · hunter catches ${pct(hunterCatches, catchesTotal)} · winning margin ${(margin / games).toFixed(1)}`)
console.log(`bystander's read on surviving fugitives: ${(readSum / readN).toFixed(2)} (random ≈ ${(1 / 6).toFixed(2)})`)
console.log('seat wins', seatWins.map((n) => pct(n, games)).join(' '))
console.log(
  'persona wins',
  Object.keys(seats)
    .map((k) => `${k} ${pct(wins[k] ?? 0, seats[k])}`)
    .join(' · '),
)
console.log(
  'survive/round · catches/game',
  Object.keys(seats)
    .map((k) => `${k} ${pct(surv[k], seats[k] * 5)} ${(cat[k] / seats[k]).toFixed(1)}`)
    .join(' · '),
)
