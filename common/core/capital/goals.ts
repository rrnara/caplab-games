// Daily Challenge side goals: one per day, picked from the date's seed.
import { netWorth, stakesOf } from './engine'
import type { GameState, Player } from './types'

export interface Goal {
  id: string
  emoji: string
  text: string
  check: (s: GameState, p: Player) => boolean
}

const mine = (s: GameState, p: Player, kind: string) => s.events.filter((e) => e.playerId === p.id && e.kind === kind)

export const GOALS: Goal[] = [
  { id: 'win', emoji: '🏆', text: 'Finish with the top net worth', check: (s, p) => s.phase.kind === 'gameOver' && s.phase.winnerId === p.id },
  { id: 'clean', emoji: '😇', text: 'Never pay a fine', check: (s, p) => !mine(s, p, 'crimePaid').length && !mine(s, p, 'crimeCaught').length },
  {
    id: 'set',
    emoji: '🧩',
    text: 'Own 3 companies in one sector',
    check: (s, p) => {
      const counts: Record<string, number> = {}
      for (const h of p.holdings) counts[s.companies[h.companyId].sector] = (counts[s.companies[h.companyId].sector] ?? 0) + 1
      return Object.values(counts).some((n) => n >= 3)
    },
  },
  { id: 'whistle', emoji: '🕵️', text: 'Collect a whistleblower reward', check: (s, p) => mine(s, p, 'reward').length > 0 },
  { id: 'investor', emoji: '🤝', text: "End with stakes in 2 rivals' companies", check: (s, p) => stakesOf(s, p).length >= 2 },
  {
    id: 'takeover',
    emoji: '🏛️',
    text: "Take over a rival's company",
    check: (s, p) => mine(s, p, 'bidAccepted').some((e) => (e.amount ?? 0) < 0),
  },
  { id: 'contracts', emoji: '📜', text: 'Cash in 3 contracts', check: (s, p) => mine(s, p, 'contractPaid').length >= 3 },
  { id: 'rich', emoji: '💰', text: 'Finish with $6,000 net worth', check: (s, p) => netWorth(s, p) >= 6000 },
  {
    id: 'debtFree',
    emoji: '🏦',
    text: 'Borrow from the bank, and finish debt-free',
    check: (s, p) => mine(s, p, 'borrow').length > 0 && p.debt === 0,
  },
]

export const goalForSeed = (seed: number): Goal => GOALS[seed % GOALS.length]
export const goalById = (id: string) => GOALS.find((g) => g.id === id) ?? null
