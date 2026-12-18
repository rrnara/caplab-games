import { actingPlayer, BOARDS, boardById, createGame, dailySeed, goalForSeed, PERSONA_IDS, type GameState, type PersonaId, type PlayerSetup } from 'src/common/core/capital'
import { createRng, shuffle } from 'src/common/core/rng'
import { loadPrefs, saveGame, todayKey, type SavedGame } from './storage'

/** Every game has at least this many players; computer rivals fill the empty seats. */
export const MIN_PLAYERS = 3

export type StartKind =
  | { kind: 'solo' }
  | { kind: 'daily' }
  | { kind: 'passAndPlay'; names: string[] }
  | { kind: 'ladder'; rung: number }

/** Beat each pair of rivals to unlock the next pair (and a board theme). Weakest first. */
export const LADDER: { name: string; rivals: [PersonaId, PersonaId]; theme: string }[] = [
  { name: 'The Cautious', rivals: ['turtle', 'bear'], theme: 'neon' },
  { name: 'The Patient', rivals: ['owl', 'eagle'], theme: 'emerald' },
  { name: 'The Hunters', rivals: ['wolf', 'lion'], theme: 'sunset' },
  { name: 'The Tricksters', rivals: ['fox', 'tiger'], theme: 'ice' },
  { name: 'The Sharks', rivals: ['falcon', 'tiger'], theme: 'gold' },
]

const named = (persona: PersonaId) => ({ name: persona[0].toUpperCase() + persona.slice(1), persona })

function withRivals(humans: string[], seed: number): PlayerSetup[] {
  const needed = Math.max(0, MIN_PLAYERS - humans.length)
  const rivals: PersonaId[] = shuffle(PERSONA_IDS, createRng(seed ^ 0x9e3779b9)).slice(0, needed)
  return [...humans, ...rivals.map(named)]
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 32)

/** Daily: the board rotates with the date. Otherwise the player's pick, or a random one. */
async function boardFor(seed: number, daily: boolean): Promise<string> {
  const pref = (await loadPrefs()).boardLayout
  return daily || pref === 'random' ? BOARDS[(seed >>> 3) % BOARDS.length].id : boardById(pref).id
}

/** The player's goal for ordinary games. Daily and the rival ladder keep the standard rules. */
const chosenGoal = async () => (await loadPrefs()).gameGoal

export const boardOf = (game: GameState) => boardById(game.settings.boardId)

export async function startGame(start: StartKind): Promise<SavedGame> {
  let saved: SavedGame
  switch (start.kind) {
    case 'solo': {
      const seed = randomSeed()
      saved = { game: createGame({ players: withRivals(['You'], seed), seed, board: await boardFor(seed, false), goal: await chosenGoal() }), dailyDate: null }
      break
    }
    case 'daily': {
      // Same board, dice and rivals for everyone on this date.
      const date = new Date()
      const seed = dailySeed(date)
      saved = {
        game: createGame({ players: withRivals(['You'], seed), mode: 'daily', seed, board: await boardFor(seed, true) }),
        dailyDate: todayKey(date),
        goalId: goalForSeed(seed).id,
      }
      break
    }
    case 'ladder': {
      const seed = randomSeed()
      const rung = LADDER[start.rung]
      saved = { game: createGame({ players: ['You', ...rung.rivals.map(named)], seed, board: await boardFor(seed, false) }), dailyDate: null, ladderRung: start.rung }
      break
    }
    case 'passAndPlay': {
      const seed = randomSeed()
      saved = { game: createGame({ players: withRivals(start.names, seed), seed, board: await boardFor(seed, false), goal: await chosenGoal() }), dailyDate: null }
      break
    }
  }
  await saveGame(saved)
  return saved
}

export const humans = (game: GameState) => game.players.filter((p) => !p.persona)

/** "Play again" keeps the same kind of game and the same people (rivals are re-drawn, except on Daily). */
export function replayKind(game: GameState, saved?: { ladderRung?: number }): StartKind {
  if (saved?.ladderRung !== undefined) return { kind: 'ladder', rung: saved.ladderRung }
  const people = humans(game)
  if (people.length > 1) return { kind: 'passAndPlay', names: people.map((p) => p.name) }
  return game.mode === 'daily' ? { kind: 'daily' } : { kind: 'solo' }
}

/** Whose portfolio and stats to show: whoever is deciding if human, else the first human. */
export function viewer(game: GameState) {
  const actor = actingPlayer(game)
  return actor.persona ? (humans(game)[0] ?? actor) : actor
}
