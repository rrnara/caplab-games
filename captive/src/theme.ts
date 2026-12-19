import { PERSONAS, PLAYER_COLORS, TOKENS, type GameState, type Player } from 'src/common/core/captive'

export const colors = {
  bg: '#11131C',
  panel: '#1B1F2E',
  panelHi: '#272C40',
  border: '#363C57',
  text: '#F2EFE6',
  muted: '#9AA0B8',
  gold: '#FFD166',
  good: '#5FD38D',
  bad: '#FF5C6A',
  warn: '#FFB547',
  calm: '#8FC7E8',
  street: '#232838',
}

export const playerColors = PLAYER_COLORS
export const tokenColor = (id: number) => TOKENS[id].color
export const colorOf = (game: GameState, playerId: string) => playerColors[Math.max(0, game.players.findIndex((p) => p.id === playerId))]

/** "🦉 Sage Hoot" for computer players, plain name for people. */
export const displayName = (p: Player) => (p.persona ? `${PERSONAS[p.persona].emoji} ${p.name}` : p.name)
