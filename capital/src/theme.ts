import { findOwner, PERSONAS, type GameState, type Player, type SquareKind } from 'src/common/core/capital'

export const colors = {
  bg: '#0E1020',
  panel: '#181B33',
  panelHi: '#22264A',
  border: '#2E3360',
  text: '#F4F5FF',
  muted: '#9097C0',
  gold: '#FFD25A',
  good: '#3DDC97',
  bad: '#FF5C7A',
  warn: '#FFB547',
}

export const squareStyle: Record<SquareKind, { color: string; emoji: string; label: string }> = {
  start: { color: '#FFD25A', emoji: '🏁', label: 'Start' },
  startup: { color: '#7C8CFF', emoji: '🚀', label: 'Startup' },
  income: { color: '#3DDC97', emoji: '💵', label: 'Income' },
  tax: { color: '#FFB547', emoji: '🧾', label: 'Tax' },
  crime: { color: '#FF5C7A', emoji: '🚨', label: 'Crime' },
  exchange: { color: '#C99BFF', emoji: '🏛️', label: 'Exchange' },
}

export const playerColors = ['#FFD25A', '#4FD1FF', '#FF7AD9', '#9BFF6A']

export const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`

export const signedMoney = (n: number) => `${n >= 0 ? '+' : '-'}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`

/** "🦉 Owl" for computer players, plain name for people. */
export const displayName = (p: Player) => (p.persona ? `${PERSONAS[p.persona].emoji} ${p.name}` : p.name)

export const colorOf = (game: GameState, playerId: string) =>
  playerColors[Math.max(0, game.players.findIndex((p) => p.id === playerId))]

/** The controlling player's color, or null for a company nobody owns. */
export function ownerColor(game: GameState, companyId: string): string | null {
  const o = findOwner(game, companyId)
  return o ? colorOf(game, o.owner.id) : null
}

export const pct = (x: number) => `${Math.round(x * 100)}%`

/** Board color themes. Each keeps the five square kinds easy to tell apart. */
export const BOARD_THEMES: Record<string, { name: string; colors: Record<SquareKind, string> }> = {
  classic: { name: 'Classic', colors: { start: '#FFD25A', startup: '#7C8CFF', income: '#3DDC97', tax: '#FFB547', crime: '#FF5C7A', exchange: '#C99BFF' } },
  neon: { name: 'Neon', colors: { start: '#F9F871', startup: '#00C2FF', income: '#00F5A0', tax: '#FF9F1C', crime: '#FF2E88', exchange: '#B967FF' } },
  emerald: { name: 'Emerald', colors: { start: '#E9D758', startup: '#2E86AB', income: '#1B998B', tax: '#F49D37', crime: '#C73E1D', exchange: '#8E7DBE' } },
  sunset: { name: 'Sunset', colors: { start: '#FFE66D', startup: '#6A67CE', income: '#5BC0BE', tax: '#FF9B54', crime: '#CE4257', exchange: '#E07BE0' } },
  ice: { name: 'Ice', colors: { start: '#FFFFFF', startup: '#5DA9E9', income: '#7FE7CC', tax: '#F7C59F', crime: '#EF6F6C', exchange: '#B8B8FF' } },
  gold: { name: 'Gold', colors: { start: '#FFF1A8', startup: '#C9A227', income: '#E6C35C', tax: '#B07D2B', crime: '#8C3B2E', exchange: '#F2D492' } },
}
