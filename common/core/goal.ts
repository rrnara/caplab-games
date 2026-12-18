// How a game is won and how long it runs, chosen before starting. Shared by Captain and Capital;
// each game applies it to its own settings (rounds/laps and the early-win target).

/** classic: a round limit and an early-win target. race: first to the target. rounds: richest after N rounds. */
export type GoalMode = 'classic' | 'race' | 'rounds'
export type GoalLength = 'short' | 'standard' | 'long' | 'epic'

export interface GameGoal {
  mode: GoalMode
  length: GoalLength
}

export const DEFAULT_GOAL: GameGoal = { mode: 'classic', length: 'standard' }

export const GOAL_MODES: GoalMode[] = ['classic', 'race', 'rounds']
export const GOAL_LENGTHS: GoalLength[] = ['short', 'standard', 'long', 'epic']

/** How much longer (more rounds) or richer (target above the start) than standard. */
export const LENGTH_MULT: Record<GoalLength, number> = { short: 0.6, standard: 1, long: 1.5, epic: 2.2 }

/** In a race the round limit is only a safety net, this many times the usual length. */
export const RACE_SAFETY = 3

export const GOAL_LABEL: Record<GoalMode, { emoji: string; name: string }> = {
  classic: { emoji: '🏁', name: 'Classic' },
  race: { emoji: '💰', name: 'Race' },
  rounds: { emoji: '⏱️', name: 'Fixed length' },
}
export const LENGTH_LABEL: Record<GoalLength, string> = { short: 'Short', standard: 'Standard', long: 'Long', epic: 'Epic' }

/**
 * Each game's targets per length, as multiples of its standard early-win target (the map's or
 * board's own). Wealth grows faster than linearly, so these come from bot simulations
 * (common/scripts/goal-bots.ts): classic ≈ the leader's 90th-percentile peak at that length (a
 * rare early win), race ≈ the median peak (a race lasts about as long as that length).
 */
export interface GoalTargets {
  classic: Record<GoalLength, number>
  race: Record<GoalLength, number>
}

/** Scale a game's length and early-win target for a goal. A null target means no early win. */
export function scaleGoal(goal: GameGoal, base: { length: number; target: number | null }, targets: GoalTargets, round: number): { length: number; target: number | null } {
  const length = Math.max(2, Math.round(base.length * LENGTH_MULT[goal.length]))
  const scaled = (m: number) => (base.target === null ? null : Math.round((base.target * m) / round) * round)
  switch (goal.mode) {
    case 'classic':
      return { length, target: scaled(targets.classic[goal.length]) }
    case 'race':
      return { length: length * RACE_SAFETY, target: scaled(targets.race[goal.length]) }
    case 'rounds':
      return { length, target: null }
  }
}

/** The length players (and bots) should plan for: a race's round limit is only a safety net. */
export const plannedLength = (length: number, goal?: GameGoal) => (goal?.mode === 'race' ? Math.round(length / RACE_SAFETY) : length)
