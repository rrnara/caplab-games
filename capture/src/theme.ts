import { PERSONAS, PLAYER_COLORS, type GameState, type Player, type Terrain } from 'src/common/core/capture'

export const colors = {
  bg: '#1A1410',
  panel: '#2A2119',
  panelHi: '#3A2D21',
  border: '#54412E',
  text: '#F7EFE3',
  muted: '#B8A58C',
  gold: '#FFD25A',
  good: '#5FD38D',
  bad: '#FF5C6A',
  warn: '#FFB547',
  calm: '#8FC7E8',
}

/** Hex fill per terrain (unowned). */
export const TERRAIN_COLOR: Record<Terrain, string> = {
  plain: '#3F5F33',
  farm: '#8C7536',
  mine: '#56535A',
  peril: '#6A2F2A',
  tower: '#4F5A73',
  kingdom: '#6E5530',
}

export const playerColors = PLAYER_COLORS

export const colorOf = (game: GameState, playerId: string) => playerColors[Math.max(0, game.players.findIndex((p) => p.id === playerId))]

export const gold = (n: number) => `${Math.round(n).toLocaleString('en-US')}g`

/** "🦉 Owl" for computer players, plain name for people. */
export const displayName = (p: Player) => (p.persona ? `${PERSONAS[p.persona].emoji} ${p.name}` : p.name)
