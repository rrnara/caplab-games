// What each puzzle is called in Capable, and the look of the five shared ones.
import type { CapKind } from 'src/common/core/capable'
import { SPOT_PALETTE, type PuzzleSkin } from 'src/common/ui/puzzles/skin'
import { colors } from 'src/theme'

export const PUZZLE_INFO: Record<CapKind, { name: string; emoji: string; how: string }> = {
  target: { name: 'Hit the Target', emoji: '🎯', how: 'Combine numbers (tap one, an operator, then another) to make the target.' },
  estimate: { name: 'Gut Check', emoji: '🫧', how: 'Dots flash for a moment. How many were there?' },
  jumble: { name: 'Jumble Rush', emoji: '🔀', how: 'Tap the letters in order to unscramble the word.' },
  oddword: { name: 'One Odd Word', emoji: '🙃', how: 'All but one share a category. Tap the odd one out.' },
  quiz: { name: 'Speed Round', emoji: '⚡', how: 'Quick-fire questions. Tap the right answer.' },
  order: { name: 'Put It in Order', emoji: '📶', how: 'Tap the items in the order asked.' },
  sequence: { name: "What's Next", emoji: '🔮', how: 'Find the rule and pick the number that comes next.' },
  lights: { name: 'Switch It Off', emoji: '💡', how: 'Tapping a light flips it and its neighbours. Turn them all off.' },
  turn: { name: 'Match the Turn', emoji: '🔄', how: 'Which shape is the one on top, only turned? The others are flipped.' },
  grid: { name: 'Grid Recall', emoji: '🔳', how: 'Remember the lit squares, then tap them all.' },
  fuse: { name: 'Connect the Path', emoji: '🔌', how: 'Tap tiles to turn them. Join the start to the end.' },
  reef: { name: 'Slide Home', emoji: '🧊', how: 'Swipe to slide. The block only stops when it hits something.' },
  flags: { name: 'Echo', emoji: '🔁', how: 'Watch the colours, then tap them back in the same order.' },
  gunner: { name: 'Perfect Timing', emoji: '⏱️', how: 'Tap STOP as the marker crosses the zone. Three tries.' },
  pairs: { name: 'Twin Tiles', emoji: '🃏', how: 'Turn over two tiles at a time. Match every pair.' },
  spot: { name: 'Spot It', emoji: '👁️', how: 'Find the one tile with this emoji on this colour. Three rounds, a few seconds each.' },
  mirror: { name: 'Mirror Rangoli', emoji: '🪞', how: 'The pattern is symmetric. Pick a colour and fill each blank so both sides match.' },
  flaw: { name: 'Find the Flaw', emoji: '🔍', how: 'Every slice of the rangoli matches but one. Tap the odd slice. Three rounds.' },
  kolam: { name: 'One-Line Kolam', emoji: '➰', how: 'Trace every line in one stroke: drag or tap dot to dot. No line twice.' },
  petals: { name: 'Petal Colours', emoji: '🌸', how: 'Colour every petal so no two touching petals match. There is only one way.' },
  count: { name: 'Quick Count', emoji: '🔢', how: 'How many of this emoji, or this colour, are on the board? Pick the right number. Three rounds.' },
}

export const CAPABLE_SKIN: PuzzleSkin = {
  colors,
  cost: () => 'free',
  names: { fuse: PUZZLE_INFO.fuse, reef: PUZZLE_INFO.reef, flags: PUZZLE_INFO.flags, gunner: PUZZLE_INFO.gunner, pairs: PUZZLE_INFO.pairs, spot: PUZZLE_INFO.spot, count: PUZZLE_INFO.count },
  fuse: { start: '🟢', end: '🏁', done: '✨', rope: '#7C6CFF', lit: '#3DDC97', board: colors.panel, tile: '#241E46', tileBorder: colors.border },
  reef: { mover: '🧊', block: '🟪', goal: '⭐', water: '#1D1838', blockCell: '#151129', line: '#2E2756' },
  flags: { style: 'colors', watch: '👀 Watch closely…' },
  gunner: { target: '🎯', fire: 'STOP!', sky: '#1A1533', ground: '#2A2350', sight: '#3DDC97', band: '#FFD25A44', hit: '✨', miss: '💨', slow: '💡 Slowed down for this try.' },
  pairs: { symbols: ['🍀', '🌙', '⭐', '🔥', '💧', '⚡', '🍎', '🎈', '🎲', '🔔', '🌸', '🪐'], back: '❔', backColor: '#2A2350', frontColor: '#F5F3FF' },
  spot: {
    symbols: ['🍀', '🌙', '⭐', '🔥', '💧', '⚡', '🍎', '🎈', '🎲', '🔔', '🌸', '🪐'],
    colors: SPOT_PALETTE,
    find: 'Find this',
  },
  count: { noun: 'tiles' },
}
