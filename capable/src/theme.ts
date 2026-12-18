import type { Capability } from 'src/common/core/capable'

export const colors = {
  bg: '#120E24',
  panel: '#1D1838',
  panelHi: '#2A2350',
  border: '#3A3268',
  text: '#F5F3FF',
  muted: '#A59EC9',
  gold: '#FFD25A',
  good: '#3DDC97',
  bad: '#FF5C7A',
  warn: '#FFB547',
}

/** Each Capability's colour and emoji, used on the radar, buttons and badges. */
export const CAP_STYLE: Record<Capability, { name: string; emoji: string; color: string; blurb: string }> = {
  numbers: { name: 'Numbers', emoji: '🔢', color: '#FFB547', blurb: 'Arithmetic and estimation' },
  words: { name: 'Words', emoji: '🔤', color: '#FF7AD9', blurb: 'Vocabulary and wordplay' },
  knowledge: { name: 'Knowledge', emoji: '📚', color: '#4FD1FF', blurb: 'Facts and recall' },
  logic: { name: 'Logic', emoji: '🧩', color: '#9BFF6A', blurb: 'Deduction and rules' },
  vision: { name: 'Vision', emoji: '👁️', color: '#C99BFF', blurb: 'Shapes and timing' },
  memory: { name: 'Memory', emoji: '🧠', color: '#FF8A5B', blurb: 'Short-term recall' },
}
