// Balance check for Captain: bot-vs-bot win rates and how often each mechanic shows up.
// npx tsx common/scripts/captain-bots.ts [games] [mapId]
import { applyAction, chooseBotAction, createGame, MAPS, netWorth, PERSONA_IDS, type PersonaId } from '../core/captain'

const games = Number(process.argv[2] ?? 1000)
const onlyMap = process.argv[3]
const maps = onlyMap ? [onlyMap] : MAPS.map((m) => m.id)
const byMap: Record<string, { games: number; admiral: number; turns: number; raids: number; deliveries: number; worth: number; gold: number }> = {}
const wins: Record<string, number> = {}
const seats: Record<string, number> = {}
const worth: Record<string, number> = {}
const counts: Record<string, number> = {}
let admiral = 0
let turns = 0

for (let g = 0; g < games; g++) {
  const ids = [...PERSONA_IDS].sort(() => Math.random() - 0.5).slice(0, 3) as PersonaId[]
  const mapId = maps[g % maps.length]
  let s = createGame({ players: ids.map((id) => ({ name: id, persona: id })), seed: g * 7919 + 13, mapId })
  while (s.phase.kind !== 'gameOver') s = applyAction(s, chooseBotAction(s))
  const m = (byMap[mapId] ??= { games: 0, admiral: 0, turns: 0, raids: 0, deliveries: 0, worth: 0, gold: 0 })
  m.games++
  m.turns += s.turn
  if (s.phase.reason === 'admiral') m.admiral++
  m.raids += s.events.filter((e) => e.kind === 'raid').length
  m.deliveries += s.events.filter((e) => e.kind === 'deliver').length
  m.worth += Math.max(...s.players.map((p) => netWorth(s, p)))
  m.gold += s.players.reduce((n, p) => n + netWorth(s, p), 0) / s.players.length
  if (s.phase.reason === 'admiral') admiral++
  turns += s.turn
  for (const p of s.players) {
    seats[p.persona!] = (seats[p.persona!] ?? 0) + 1
    worth[p.persona!] = (worth[p.persona!] ?? 0) + netWorth(s, p)
  }
  const w = s.players.find((p) => p.id === (s.phase.kind === 'gameOver' ? s.phase.winnerId : ''))!
  wins[w.persona!] = (wins[w.persona!] ?? 0) + 1
  for (const e of s.events) counts[e.kind] = (counts[e.kind] ?? 0) + 1
}

console.log(`${games} three-bot voyages · Admiral ended ${((admiral / games) * 100).toFixed(1)}% · avg ${(turns / games).toFixed(0)} turns\n`)
console.log('persona   win%   avgWorth')
for (const id of [...PERSONA_IDS].sort((a, b) => (wins[b] ?? 0) / seats[b] - (wins[a] ?? 0) / seats[a]))
  console.log(`${id.padEnd(8)} ${(((wins[id] ?? 0) / seats[id]) * 100).toFixed(1).padStart(5)}%   ${Math.round(worth[id] / seats[id]).toString().padStart(6)}`)
const per = (k: string) => ((counts[k] ?? 0) / games).toFixed(2)
console.log(`\nPer game: deliveries ${per('deliver')} · buys ${per('buy')} · repairs ${per('repair')}`)
console.log(`  raids ${per('raid')} · exchanges ${per('exchange')} · sunk ${per('sunk')} · plundered ${per('plundered')} · repelled ${per('repelled')} · surrender ${per('surrender')}`)
console.log(`  prizes ${per('prize')} · hazards ${per('hazard')} · challenges ${per('challenge')}`)

console.log('\nmap            admiral%  turns  raids  deliveries  winnerWorth  avgWorth')
for (const [id, m] of Object.entries(byMap))
  console.log(
    `${id.padEnd(14)} ${((m.admiral / m.games) * 100).toFixed(1).padStart(7)}%  ${(m.turns / m.games).toFixed(0).padStart(5)}  ${(m.raids / m.games).toFixed(2).padStart(5)}  ${(m.deliveries / m.games).toFixed(1).padStart(10)}  ${Math.round(m.worth / m.games).toString().padStart(11)}  ${Math.round(m.gold / m.games).toString().padStart(8)}`,
  )
