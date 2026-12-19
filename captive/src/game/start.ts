import { createGame, DISTRICTS, districtById, PERSONA_IDS, seedFromString, type GameState, type PersonaId } from 'src/common/core/captive'
import { loadPrefs, saveGame, todayKey, type SavedGame } from './storage'

export type StartKind = { kind: 'quick' } | { kind: 'daily' } | { kind: 'custom'; humans: string[] }

/** Captive is tuned for four at the table: computer players fill the empty seats. */
export const TABLE = 4

const RIVAL_NAMES: Record<PersonaId, string> = {
  lion: 'Leo',
  tiger: 'Tigra',
  eagle: 'Aquila',
  bear: 'Bruin',
  fox: 'Vix',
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
  const seed = start.kind === 'daily' ? seedFromString(`captive:${date}`) : (Math.random() * 2 ** 32) >>> 0
  const prefs = await loadPrefs()
  const humans = start.kind === 'custom' ? start.humans : ['You']
  const rivals = pickRivals(seed, TABLE - humans.length)
  // Daily: the district rotates with the date. Otherwise the player's pick, or a random one.
  const pref = prefs.district ?? 'random'
  const district = start.kind === 'daily' || pref === 'random' ? DISTRICTS[(seed >>> 3) % DISTRICTS.length].id : districtById(pref).id
  const game = createGame({
    seed,
    district,
    settings: start.kind === 'daily' ? undefined : { rounds: prefs.rounds },
    players: [...humans.map((name) => ({ name })), ...rivals.map((id) => ({ name: RIVAL_NAMES[id], persona: id }))],
  })
  const saved: SavedGame = { game, dailyDate: start.kind === 'daily' ? date : undefined }
  await saveGame(saved)
  return saved
}

export const humans = (game: GameState) => game.players.filter((p) => !p.persona)

export const districtOf = (game: GameState) => districtById(game.district)
