// Capital's look for the shared puzzles: the same five puzzles as Captain, played on Wall Street.
import type { PuzzleSkin } from 'src/common/ui/puzzles/skin'
import { colors, money } from 'src/theme'

export const CAPITAL_SKIN: PuzzleSkin = {
  colors,
  cost: money,
  names: {
    fuse: { name: 'Wire the Deal', emoji: '🔌', how: 'Tap tiles to turn them. Connect the cash to the company.' },
    reef: { name: 'Merger Maze', emoji: '🧭', how: 'Swipe to move. The briefcase slides until it hits a roadblock. Reach the handshake.' },
    flags: { name: 'Ticker Tape', emoji: '📟', how: 'Watch the tickers flash by, then tap them in the same order.' },
    gunner: { name: 'Time the Market', emoji: '📈', how: 'Tap BUY as the price line crosses the target zone. Three trades.' },
    pairs: { name: 'Due Diligence', emoji: '📂', how: 'Turn over two files at a time. Match every pair.' },
  },
  fuse: { start: '💵', end: '🏢', done: '🤝', rope: '#7C8CFF', lit: '#3DDC97', board: colors.panel, tile: '#1C2040', tileBorder: colors.border },
  reef: { mover: '💼', block: '🚧', goal: '🤝', water: '#1A1F3D', blockCell: '#12152B', line: '#2A2F55' },
  flags: { style: 'ticker', watch: '📟 Watch the ticker…' },
  gunner: {
    target: '💰',
    fire: 'BUY!',
    sky: '#13172E',
    ground: '#1B2A4A',
    sight: '#3DDC97',
    band: '#FFD25A44',
    hit: '💹',
    miss: '📉',
    slow: '💡 Calm market: the price line is slowed for this trade.',
  },
  pairs: {
    symbols: ['📊', '📈', '📉', '💼', '🏦', '💳', '🧾', '📑', '🔑', '🖋️', '💹', '🏛️'],
    back: '📂',
    backColor: '#22264A',
    frontColor: '#F4F5FF',
  },
}
