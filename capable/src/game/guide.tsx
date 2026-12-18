// What a new player needs to know: the How to play pages.
import { CAPABILITIES, CAPABILITY_KINDS, TIERS } from 'src/common/core/capable'
import { LegendRow, type GuidePage } from 'src/components/Guide'
import { PUZZLE_INFO } from 'src/game/puzzles'
import { CAP_STYLE } from 'src/theme'

export const PAGES: GuidePage[] = [
  {
    emoji: '🧠',
    title: 'Train six Capabilities',
    lines: [
      'Everyone is sharp at some things and rusty at others. Capable trains six mental skills separately, like a gym for your brain.',
      'Every puzzle counts toward exactly one Capability, and each one levels up on its own.',
    ],
    art: (
      <>
        {CAPABILITIES.map((c) => (
          <LegendRow
            key={c}
            icon={CAP_STYLE[c].emoji}
            title={CAP_STYLE[c].name}
            text={CAPABILITY_KINDS[c].map((k) => `${PUZZLE_INFO[k].emoji} ${PUZZLE_INFO[k].name}`).join(' · ')}
          />
        ))}
      </>
    ),
  },
  {
    emoji: '🧗',
    title: 'The Daily Climb',
    lines: [
      'Once a day: one quick puzzle per Capability, six in all, about 3 minutes. Everyone gets the same puzzles that day.',
      'Finish it to grow your 🔥 streak. Miss a day? One missed day a week is forgiven.',
      'Want more? Quick Mix plays five random puzzles, and tapping a Capability practises just that one.',
    ],
  },
  {
    emoji: '🌟',
    title: 'Grades and hints',
    lines: [
      'Each puzzle grades you 🌟 Critical, ✅ Solid or 💢 Fumbled, from speed and accuracy together.',
      '💡 Hints are free, up to 3 per puzzle, but any hint caps that puzzle at ✅ Solid.',
    ],
  },
  {
    emoji: '📈',
    title: 'Levels and badges',
    lines: [
      'Grades earn XP for that Capability: 🌟 the most, 💢 a little. Puzzles get harder as you level up (★ → ★★ → ★★★).',
      `Your profile is a radar chart: your shape, not a single score. Badges at levels ${TIERS.map((t) => `${t.emoji} ${t.level}`).join(', ')}. Badges never expire.`,
    ],
  },
]
