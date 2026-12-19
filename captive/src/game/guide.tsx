import { TILE_INFO, TOKENS, TUNING } from 'src/common/core/captive'
import { LegendRow, type GuidePage, type Tip } from 'src/components/Guide'
import { colors } from 'src/theme'

/** Bump when the pages change: everyone sees them once more. */
export const GUIDE_VERSION = 1

const P = TUNING.points

export const PAGES: GuidePage[] = [
  {
    emoji: '🏮',
    title: 'Who are you hiding?',
    lines: [
      'Six characters are slipping through the city at night. Four of them are fugitives: one belongs to each player, in secret. The other two are decoys nobody owns.',
      'Keep your fugitive away from the Lamp in the middle, and don’t let anyone work out which one it is.',
    ],
    art: (
      <>
        {TOKENS.map((t, i) => (
          <LegendRow key={i} icon={t.emoji} color={t.color} title={t.name} text={i < 4 ? 'Could be anyone’s…' : 'Or just a decoy'} />
        ))}
      </>
    ),
  },
  {
    emoji: '🎲',
    title: 'Move anyone',
    lines: [
      'On your turn, roll the die and push any token that many squares along the spiral toward the Lamp.',
      'Push the tokens you think belong to rivals. Push the decoys to look busy. Push your own only when it’s safe, or to throw people off.',
      'Every move is public. The reasons aren’t.',
    ],
  },
  {
    emoji: '🔦',
    title: 'The Lamp',
    lines: [
      'A token that reaches or passes the Lamp is caught and turned over for everyone to see.',
      `Catch a rival’s fugitive: +${P.catch} points. Catch a decoy: nothing. Catch your own: no points, and you’ve lost this night’s escape bonus.`,
    ],
  },
  {
    emoji: '🚋',
    title: 'The streets',
    lines: ['Some squares move a token again after it stops there. Every board is different, and each district has its own mix: pick one on the home screen, or let it surprise you.'],
    art: (
      <>
        <LegendRow icon={TILE_INFO.tram.emoji} title="Tram" text="Carries the token ahead, toward the Lamp." />
        <LegendRow icon={TILE_INFO.hideout.emoji} title="Hideout" text="The token slips back, away from the Lamp." />
        <LegendRow icon={TILE_INFO.fog.emoji} title="Fog" text="Drifts it ahead or back: a coin flip. Great cover for a sneaky push." />
        <LegendRow icon="💥" title="Bump" text="Land on another token and it’s knocked back a few squares (3 in Old Town)." />
        <LegendRow icon="7" color={colors.street} title="Steps to the Lamp" text="Each square shows how far it is from the Lamp. Warmer squares are in more danger." />
      </>
    ),
  },
  {
    emoji: '🎯',
    title: 'Caught? Hunt!',
    lines: [
      'If your fugitive is caught you keep playing as a hunter. Every catch still scores.',
      'Hunters have every reason to go after whoever is leading.',
    ],
  },
  {
    emoji: '🌅',
    title: 'Dawn',
    lines: [
      `A night ends after a set number of turns each (${TUNING.turnsEach} in Old Town, fewer in Market Square; the 🌙 counter shows how many moves are left), or as soon as all four fugitives are caught.`,
      `Every fugitive still free at dawn earns its owner +${P.survive}. Then everyone’s fugitive is revealed and a new night begins with a fresh secret deal.`,
      'Most points after the last night wins.',
    ],
  },
  {
    emoji: '🕵️',
    title: 'Read the table',
    lines: [
      'Tap any token to see who has pushed it tonight, and your hunch about whose it is.',
      'People rarely push their own fugitive toward the Lamp… unless they’re bluffing. The computer players read the same moves you do, and the sly ones bluff.',
    ],
  },
]

export const TIPS = {
  firstTurn: {
    title: 'Your move',
    text: 'Roll, then pick ANY token to push. ⭐ marks your fugitive (only you can see it). Pushing a rival’s toward the Lamp is good; pushing yours is risky, and also a bluff.',
  },
  choose: {
    title: 'Pick a token',
    text: 'Each row shows where that token would end up. Tap one to see it on the board, then push. The 🕵️ guess is your hunch from tonight’s moves.',
  },
  hunter: {
    title: 'You’re a hunter now',
    text: `Your fugitive was caught, but the night isn’t over: every rival you catch is still +${P.catch}. Go after the leader.`,
  },
  dawn: {
    title: 'Dawn: the reveal',
    text: 'Now you can see who was protecting which token. Remember how each rival played: people have habits.',
  },
} satisfies Record<string, Tip>

export type TipKey = keyof typeof TIPS
