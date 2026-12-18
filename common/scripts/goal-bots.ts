// How long each goal (mode × length) plays with three bots, in both games.
// Usage: npx tsx common/scripts/goal-bots.ts [games per cell]
import * as captain from '../core/captain'
import * as capital from '../core/capital'
import { GOAL_LENGTHS, GOAL_MODES, type GameGoal } from '../core/goal'
import { PERSONA_IDS } from '../core/personas'

const games = Number(process.argv[2] ?? 150)
const lineup = (g: number) => [0, 1, 2].map((i) => PERSONA_IDS[(g * 3 + i * 4) % PERSONA_IDS.length])

function runCaptain(goal: GameGoal) {
  let early = 0, rounds = 0, turns = 0
  for (let g = 0; g < games; g++) {
    let s = captain.createGame({ players: lineup(g).map((id) => ({ name: id, persona: id })), seed: g * 7919 + 13, mapId: captain.MAPS[g % captain.MAPS.length].id, goal })
    while (s.phase.kind !== 'gameOver') s = captain.applyAction(s, captain.chooseBotAction(s))
    if (s.phase.reason === 'admiral') early++
    rounds += Math.min(s.round, s.settings.rounds)
    turns += s.turn
  }
  const s0 = captain.createGame({ players: lineup(0).map((id) => ({ name: id, persona: id })), seed: 1, goal })
  return `limit ${String(s0.settings.rounds).padStart(3)} rounds · target ${String(s0.settings.admiralGold ?? '—').padStart(5)} · target hit ${((early / games) * 100).toFixed(0).padStart(3)}% · avg ${(rounds / games).toFixed(1)} rounds`
}

function runCapital(goal: GameGoal) {
  let early = 0, laps = 0, turns = 0
  for (let g = 0; g < games; g++) {
    let s = capital.createGame({ players: lineup(g).map((persona) => ({ name: persona, persona })), seed: g * 7919 + 13, board: capital.BOARDS[g % capital.BOARDS.length].id, goal })
    let steps = 0
    while (s.phase.kind !== 'gameOver') {
      s = capital.applyAction(s, capital.chooseBotAction(s))
      if (++steps > 60000) throw new Error('stalled')
    }
    if (s.phase.reason === 'zillionaire') early++
    laps += Math.max(...s.players.map((p) => p.laps))
    turns += s.turn
  }
  const s0 = capital.createGame({ players: lineup(0).map((persona) => ({ name: persona, persona })), seed: 1, goal })
  return `limit ${String(s0.settings.lapCap).padStart(3)} laps · target ${String(s0.settings.zillionaireNetWorth ?? '—').padStart(6)} · target hit ${((early / games) * 100).toFixed(0).padStart(3)}% · avg ${(laps / games).toFixed(1)} laps`
}

for (const [name, run] of [['Captain', runCaptain], ['Capital', runCapital]] as const) {
  console.log(`\n${name} (${games} games per goal, classic map/board numbers)`)
  for (const mode of GOAL_MODES) for (const length of GOAL_LENGTHS) console.log(`  ${mode.padEnd(8)} ${length.padEnd(9)} ${run({ mode, length })}`)
}
