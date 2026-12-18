import { PERSONAS, PLAYER_COLORS, type GameState, type Player } from 'src/common/core/captain'

export const colors = {
  bg: '#071A2C',
  panel: '#0E2A40',
  panelHi: '#143650',
  border: '#1F4A6B',
  text: '#F1F7FF',
  muted: '#8FB0C9',
  gold: '#FFD25A',
  good: '#3DDC97',
  bad: '#FF5C7A',
  warn: '#FFB547',
  sea: '#0B3A5B',
  seaDeep: '#062740',
  sand: '#E9D3A0',
  rough: '#FF8A5B',
  calm: '#6FC3E8',
}

export const playerColors = PLAYER_COLORS

export const colorOf = (game: GameState, playerId: string) =>
  playerColors[Math.max(0, game.players.findIndex((p) => p.id === playerId))]

export const gold = (n: number) => `${Math.round(n).toLocaleString('en-US')}g`

/** "🦉 Owl" for computer players, plain name for people. */
export const displayName = (p: Player) => (p.persona ? `${PERSONAS[p.persona].emoji} ${p.name}` : p.name)
