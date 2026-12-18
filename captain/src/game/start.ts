import { createGame, MAPS, mapById, PERSONA_IDS, seedFromString, type GameState, type PersonaId } from 'src/common/core/captain'
import { loadPrefs, saveGame, todayKey, type SavedGame } from './storage'

export type StartKind = { kind: 'quick' } | { kind: 'daily' } | { kind: 'custom'; humans: string[]; rivals: number }

const RIVAL_NAMES: Record<PersonaId, string> = {
  lion: 'Leo',
  tiger: 'Tigra',
  eagle: 'Aquila',
  bear: 'Bruin',
  fox: 'Vixen',
  wolf: 'Lobo',
  owl: 'Hoot',
  falcon: 'Kestrel',
  turtle: 'Shelly',
}

function pickRivals(seed: number, n: number): PersonaId[] {
  const ids = [...PERSONA_IDS]
  let a = seed >>> 0
  for (let i = ids.length - 1; i > 0; i--) {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0
    const j = a % (i + 1)
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids.slice(0, n)
}

export async function startGame(start: StartKind): Promise<SavedGame> {
  const date = todayKey()
  const seed = start.kind === 'daily' ? seedFromString(`captain:${date}`) : (Math.random() * 2 ** 32) >>> 0
  const humans = start.kind === 'custom' ? start.humans : ['You']
  const rivalCount = start.kind === 'custom' ? start.rivals : 2
  const rivals = pickRivals(seed, rivalCount)
  // Daily: the chart rotates with the date. Otherwise the player's pick (or a random one).
  const prefs = await loadPrefs()
  const pref = prefs.map
  const mapId = start.kind === 'daily' || pref === 'random' ? MAPS[(seed >>> 3) % MAPS.length].id : mapById(pref).id
  const game = createGame({
    seed,
    mapId,
    // Daily keeps the standard rules so everyone's scores compare.
    goal: start.kind === 'daily' ? undefined : prefs.goal,
    players: [...humans.map((name) => ({ name })), ...rivals.map((id) => ({ name: RIVAL_NAMES[id], persona: id }))],
  })
  const saved: SavedGame = { game, dailyDate: start.kind === 'daily' ? date : undefined }
  await saveGame(saved)
  return saved
}

export const humans = (game: GameState) => game.players.filter((p) => !p.persona)

export const mapOf = (game: GameState) => mapById(game.mapId)
