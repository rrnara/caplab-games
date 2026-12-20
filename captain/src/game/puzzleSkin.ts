// Captain's look for the shared puzzles: fuses, reefs, signal flags, cannons and spyglasses.
import { PUZZLE_NAMES } from 'src/common/core/captain'
import { SPOT_PALETTE, type PuzzleSkin } from 'src/common/ui/puzzles/skin'
import { colors, gold } from 'src/theme'

export const CAPTAIN_SKIN: PuzzleSkin = {
  colors,
  cost: gold,
  names: PUZZLE_NAMES,
  fuse: { start: '✨', end: '🛢️', done: '💥', rope: '#B99B6B', lit: '#FFB547', board: colors.sea, tile: '#0F3350', tileBorder: '#1F4A6B' },
  reef: { mover: '⛵', block: '🪨', goal: '🚩', water: '#0F4C75', blockCell: '#0A3654', line: '#1B5F8C' },
  flags: { style: 'flags', watch: '🔭 Watch the lookout…' },
  gunner: {
    target: '⛵',
    fire: 'FIRE!',
    sky: '#0C3150',
    ground: '#11507F',
    sight: '#FF4D4D',
    band: '#FFB54755',
    hit: '💥',
    miss: '💦',
    slow: '💡 Steady aim: the sight is slowed for this shot.',
  },
  pairs: {
    symbols: ['⚓', '🐚', '🦀', '🐙', '🐠', '🧭', '🦜', '🐬', '🗝️', '💎', '🪙', '🏝️'],
    back: '🔭',
    backColor: '#164A73',
    frontColor: '#F4E6C4',
  },
  spot: {
    symbols: ['🌶️', '🧵', '🍵', '☕', '🍫', '🦪', '🏮', '🍍', '🧂', '🗺️', '💎', '🪙'],
    colors: SPOT_PALETTE,
    find: 'Find this crate',
  },
  count: { noun: 'crates' },
}
