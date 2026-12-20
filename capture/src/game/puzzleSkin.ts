// Capture's look for the shared puzzles: sappers, mountain passes, heraldry, archery and the armory.
import { PUZZLE_NAMES } from 'src/common/core/capture'
import { SPOT_PALETTE, type PuzzleSkin } from 'src/common/ui/puzzles/skin'
import { colors, gold } from 'src/theme'

export const CAPTURE_SKIN: PuzzleSkin = {
  colors,
  cost: gold,
  names: PUZZLE_NAMES,
  fuse: { start: '🔥', end: '🧱', done: '💥', rope: '#3A3A3A', lit: '#FFB547', board: '#4A3A28', tile: '#5C4930', tileBorder: '#76603F' },
  reef: { mover: '🐎', block: '🪨', goal: '🚩', water: '#4E6B3A', blockCell: '#3A4F2B', line: '#5E7D47' },
  flags: { style: 'flags', watch: '🛡️ Watch the banners…' },
  gunner: {
    target: '🐺',
    fire: 'LOOSE!',
    sky: '#3B4F63',
    ground: '#4E6B3A',
    sight: '#FF4D4D',
    band: '#FFB54755',
    hit: '🎯',
    miss: '🍃',
    slow: '💡 Steady hand: the sight is slowed for this arrow.',
  },
  pairs: {
    symbols: ['⚔️', '🛡️', '🏹', '🪓', '🗡️', '🔱', '🪖', '🐎', '👑', '🏰', '🗝️', '📜'],
    back: '🗝️',
    backColor: '#5C4930',
    frontColor: '#F4E6C4',
  },
  spot: {
    symbols: ['⚔️', '🛡️', '🏹', '🪓', '🗡️', '🔱', '🪖', '🐎', '👑', '🏰', '🗝️', '📜'],
    colors: SPOT_PALETTE,
    find: 'Find this banner',
  },
  count: { noun: 'banners' },
}
