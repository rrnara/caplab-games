// The nine bot personas shared by every Cap game (see shared_game_architecture.md §5).
// One trait vector per persona; each game interprets the traits through its own mechanics.

export interface Traits {
  /** Eagerness to attack / expand vs. sit still and build. */
  aggression: number
  /** Willingness to gamble vs. always taking the safe option. */
  riskTolerance: number
  /** Priority on income and long-term compounding. */
  economicFocus: number
  /** Investment in safety: cash reserves, shields, garrisons. */
  defensiveness: number
  /** Bluffing / unpredictability; willingness to scout first. */
  guile: number
  /** How sharply it reacts to a visibly weakened target. */
  opportunism: number
}

export type PersonaId = 'lion' | 'tiger' | 'eagle' | 'bear' | 'fox' | 'wolf' | 'owl' | 'falcon' | 'turtle'

export interface Persona {
  id: PersonaId
  name: string
  emoji: string
  blurb: string
  traits: Traits
}

const t = (
  aggression: number,
  riskTolerance: number,
  economicFocus: number,
  defensiveness: number,
  guile: number,
  opportunism: number,
): Traits => ({ aggression, riskTolerance, economicFocus, defensiveness, guile, opportunism })

export const PERSONAS: Record<PersonaId, Persona> = {
  lion: { id: 'lion', name: 'Lion', emoji: '🦁', blurb: 'Balanced all-rounder. The fair fight.', traits: t(0.55, 0.5, 0.55, 0.5, 0.5, 0.6) },
  tiger: { id: 'tiger', name: 'Tiger', emoji: '🐯', blurb: 'Pounces on anything that looks weak.', traits: t(0.9, 0.7, 0.4, 0.2, 0.3, 0.9) },
  eagle: { id: 'eagle', name: 'Eagle', emoji: '🦅', blurb: 'Patient. Only strikes on a sure thing.', traits: t(0.6, 0.3, 0.55, 0.4, 0.9, 0.6) },
  bear: { id: 'bear', name: 'Bear', emoji: '🐻', blurb: 'Hoards cash. Hard to crack, slow to move.', traits: t(0.2, 0.3, 0.4, 0.9, 0.3, 0.3) },
  fox: { id: 'fox', name: 'Fox', emoji: '🦊', blurb: 'Unpredictable and hard to read.', traits: t(0.5, 0.6, 0.5, 0.4, 0.95, 0.6) },
  wolf: { id: 'wolf', name: 'Wolf', emoji: '🐺', blurb: 'Waits for a rival to stumble, then strikes.', traits: t(0.7, 0.5, 0.45, 0.4, 0.5, 0.95) },
  owl: { id: 'owl', name: 'Owl', emoji: '🦉', blurb: 'Slow start, compounding finish.', traits: t(0.2, 0.3, 0.95, 0.6, 0.4, 0.4) },
  falcon: { id: 'falcon', name: 'Falcon', emoji: '🐦', blurb: 'Rushes early. Can burn out.', traits: t(0.9, 0.9, 0.6, 0.1, 0.3, 0.5) },
  turtle: { id: 'turtle', name: 'Turtle', emoji: '🐢', blurb: 'Never takes a risk. Deadly late.', traits: t(0.1, 0.05, 0.5, 1.0, 0.2, 0.2) },
}

export const PERSONA_IDS = Object.keys(PERSONAS) as PersonaId[]
