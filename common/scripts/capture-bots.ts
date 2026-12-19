// Balance check for Capture: bot-vs-bot win rates, how games end, and how often each mechanic shows up.
// npx tsx common/scripts/capture-bots.ts [games] [players]
import { applyAction, chooseBotAction, createGame, landScore, PERSONA_IDS, type PersonaId } from '../core/capture'

const games = Number(process.argv[2] ?? 300)
const players = Number(process.argv[3] ?? 3)
const realm = process.argv[4]
const wins: Record<string, number> = {}
const seats: Record<string, number> = {}
const seatWins: number[] = Array(players).fill(0)
const reasons: Record<string, number> = {}
const counts: Record<string, number> = {}
let turns = 0
let rounds = 0
let topLand = 0
let peak: number[] = []
let trapsDecided = 0
let trapped = 0

for (let g = 0; g < games; g++) {
  const ids = [...PERSONA_IDS].sort(() => Math.random() - 0.5).slice(0, players) as PersonaId[]
  let s = createGame({ players: ids.map((id) => ({ name: id, persona: id })), seed: g * 7919 + 13, realm })
  let guard = 0
  while (s.phase.kind !== 'gameOver') {
    s = applyAction(s, chooseBotAction(s))
    if (s.phase.kind === 'attackOver' && s.phase.result.trapped) {
      trapped++
      // Would the attack have gone the other way with a solid grade?
      const r = s.phase.result
      if (r.quality !== 'ok' && r.mode !== 'peril') trapsDecided++
    }
    if (++guard > 20000) throw new Error('stuck')
  }
  turns += s.turn
  rounds += s.round
  reasons[s.phase.reason] = (reasons[s.phase.reason] ?? 0) + 1
  topLand += Math.max(...s.players.map((p) => landScore(s, p.id)))
  peak.push(Math.max(...s.scoreLog.flat()))
  for (const p of s.players) seats[p.persona!] = (seats[p.persona!] ?? 0) + 1
  const winnerId = s.phase.winnerId
  const w = s.players.find((p) => p.id === winnerId)!
  wins[w.persona!] = (wins[w.persona!] ?? 0) + 1
  seatWins[s.players.indexOf(w)]++
  for (const e of s.events) counts[e.kind] = (counts[e.kind] ?? 0) + 1
}

peak = peak.sort((a, b) => a - b)
const pct = (n: number) => `${((n / games) * 100).toFixed(1)}%`
console.log(`${games} ${players}-bot campaigns · ${realm ?? 'heartland'} · avg ${(rounds / games).toFixed(1)} rounds, ${(turns / games).toFixed(0)} turns · winner land ${(topLand / games).toFixed(1)}`)
console.log(`Ended by: ${Object.entries(reasons).map(([k, v]) => `${k} ${pct(v)}`).join(' · ')}`)
console.log(`Peak land: median ${peak[Math.floor(games / 2)]} · p90 ${peak[Math.floor(games * 0.9)]}`)
console.log(`Seat wins: ${seatWins.map((w, i) => `p${i} ${pct(w)}`).join(' · ')}\n`)
console.log('persona   win%')
for (const id of [...PERSONA_IDS].filter((x) => seats[x]).sort((a, b) => (wins[b] ?? 0) / seats[b] - (wins[a] ?? 0) / seats[a]))
  console.log(`${id.padEnd(8)} ${(((wins[id] ?? 0) / seats[id]) * 100).toFixed(1).padStart(5)}%`)
const per = (k: string) => ((counts[k] ?? 0) / games).toFixed(1)
console.log(`\nPer game: claims ${per('claim')} · perils ${per('peril')} · raids ${per('raid')} · conquests ${per('conquer')} · fails ${per('fail')}`)
console.log(`  sieges ${per('siege')} · capitals taken ${per('kingdom')} · garrisons ${per('garrison')} · fortify ${per('fortify')} · buys ${per('buy')}`)
console.log(`  trapped attacks ${(trapped / games).toFixed(1)} · of which crit/miss ${trapped ? ((trapsDecided / trapped) * 100).toFixed(0) : 0}%`)
