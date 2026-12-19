import { createGame, PERSONA_IDS, REALMS, realmById, seedFromString, type GameState, type PersonaId } from 'src/common/core/capture'
import { loadPrefs, saveGame, todayKey, type SavedGame } from './storage'

export type StartKind = { kind: 'quick' } | { kind: 'daily' } | { kind: 'custom'; humans: string[]; rivals: number }

const RIVAL_NAMES: Record<PersonaId, string> = {
  lion: 'King Leo',
  tiger: 'Tigra',
  eagle: 'Aquila',
  bear: 'Old Bruin',
  fox: 'Lady Vix',
  wolf: 'Lobo',
  owl: 'Sage Hoot',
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
  const seed = start.kind === 'daily' ? seedFromString(`capture:${date}`) : (Math.random() * 2 ** 32) >>> 0
  const prefs = await loadPrefs()
  const humans = start.kind === 'custom' ? start.humans : ['You']
  // Daily: always two rivals and the standard rules, so everyone's campaign compares.
  const rivalCount = start.kind === 'custom' ? start.rivals : start.kind === 'daily' ? 2 : prefs.rivals
  const rivals = pickRivals(seed, rivalCount)
  // Daily: the realm rotates with the date. Otherwise the player's pick, or a random one.
  const pref = prefs.realm ?? 'random'
  const realm = start.kind === 'daily' || pref === 'random' ? REALMS[(seed >>> 3) % REALMS.length].id : realmById(pref).id
  const game = createGame({
    seed,
    realm,
    goal: start.kind === 'daily' ? undefined : prefs.goal,
    players: [...humans.map((name) => ({ name })), ...rivals.map((id) => ({ name: RIVAL_NAMES[id], persona: id }))],
  })
  const saved: SavedGame = { game, dailyDate: start.kind === 'daily' ? date : undefined }
  await saveGame(saved)
  return saved
}

export const humans = (game: GameState) => game.players.filter((p) => !p.persona)

export const realmOf = (game: GameState) => realmById(game.settings.realm)
