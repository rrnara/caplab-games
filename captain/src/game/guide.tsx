// What a new captain needs to know: the How to play pages, one-time tips, and the goal line.
import { CARDS, MAPS, TUNING, type GameState } from 'src/common/core/captain'
import { LegendRow, type GuidePage, type Tip } from 'src/components/Guide'
import { MapPreview } from 'src/components/MapPicker'
import { View } from 'react-native'
import { colors, gold } from 'src/theme'

const q = TUNING.qualityMult

export const PAGES: GuidePage[] = [
  {
    emoji: '⛵',
    title: 'You’re a merchant captain',
    lines: [
      'Sail between ports hauling cargo for gold. Rival captains are doing the same, and they can raid you at sea (and you can raid them).',
      'The richest captain when the voyage ends wins.',
    ],
  },
  {
    emoji: '🗺️',
    title: 'The sea chart',
    lines: ['Islands are ports. Routes join them, and each dot on a route is one step.'],
    art: (
      <>
        <View style={{ alignItems: 'center' }}>
          <MapPreview map={MAPS[0]} w={200} h={200} />
        </View>
        <LegendRow icon="🌊" color={colors.calm} title="Calm route" text="Longer, safer. One event spot in the middle." />
        <LegendRow icon="⚠️" color={colors.rough} title="Rough route" text="A short cut with more events, good and bad." />
        <LegendRow icon="✨" title="Event spot" text="Stop on one for a prize, a hazard, or an optional puzzle challenge." />
      </>
    ),
  },
  {
    emoji: '📦',
    title: 'Your turn in port',
    lines: [
      '1. Load cargo bound for other ports. It pays when you dock there. Farther ports pay more.',
      '2. Shop: buy battle cards, or upgrade your hold, sails or hull. Repair damage.',
      '3. Pick a port to sail for (tap a glowing island), then roll to set sail.',
      'Arriving at a port ends your move. Trade, then end your turn.',
    ],
  },
  {
    emoji: '🎲',
    title: 'At sea',
    lines: [
      'Each turn at sea, roll to move along your route. New sails add to every roll.',
      'If you pass close to a rival’s ship you may raid it. Rivals can do the same to you.',
    ],
  },
  {
    emoji: '⚔️',
    title: 'Raids are duels of wits',
    lines: [
      `Up to ${TUNING.exchanges} exchanges. The raider plays a weapon card, the defender a shield, and every card comes with a quick puzzle.`,
      `Solve it fast for a critical (×${q.crit}). A normal solve is ×${q.ok}; a fumble only ×${q.miss}. Rarer cards hit harder but have harder puzzles.`,
      `Stuck? Tap 💡 Hint for ${TUNING.hintCost}g.`,
    ],
    art: (
      <>
        <LegendRow icon="💰" title="Damage = loot" text="Every point of damage takes a share of their gold. Enough damage also takes a cargo." />
        <LegendRow icon="🏳️" title="Surrender" text="Defending and losing badly? Pay a tribute to end the raid early." />
        <LegendRow icon="⚓" title="Sunk" text="A ship that runs out of hull loses a big share of its gold and its best cargo, and is towed to port." />
      </>
    ),
  },
  {
    emoji: '🏆',
    title: 'How to win',
    lines: [
      'After the last round, the captain with the most fleet value (the big number on each captain’s card at the top) wins: gold, plus half what you spent on cards and upgrades, plus half the value of cargo aboard, minus repairs needed. 💰 under it is gold in hand.',
      'Or be first to hoard the Admiral’s gold target (usually 1,100g) and win on the spot.',
      `You start with ${CARDS.cannon.name} and ${CARDS.reinforced.name}, plus a basic shot and brace you can always use.`,
    ],
  },
]

/** One-time tips, keyed by situation. */
export const TIPS: Record<string, Tip> = {
  port: {
    title: 'In port',
    text: 'Load cargo for other ports (you’re paid when you dock there), shop or repair, then pick where to sail: tap a glowing island or a course button.',
  },
  portArrived: {
    title: 'You’ve docked',
    text: 'Cargo for this port was paid out. Load new cargo or shop if you like, then press End turn. You’ll pick your next course next turn.',
  },
  roll: { title: 'Set sail', text: 'Roll to move along the route. Reaching the port ends your move; stopping on a ✨ spot triggers an event.' },
  raidChoice: {
    title: 'A rival is in range',
    text: 'Raid to steal gold (and cargo, if you hit hard). Each exchange you play a weapon and solve its puzzle; they defend the same way. Or let them pass.',
  },
  challenge: { title: 'Sea challenge', text: 'An optional puzzle for gold. A fumble can cost hull, and sailing past is always safe.' },
  duelAttack: {
    title: 'Your attack',
    text: `Pick a weapon, then solve its puzzle. Fast = critical (×${q.crit}), solved = ×${q.ok}, fumbled = ×${q.miss}. 💡 Hints cost ${TUNING.hintCost}g each.`,
  },
  duelDefend: {
    title: 'You’re being raided!',
    text: 'Pick a shield and solve its puzzle to block. From the 2nd exchange you can surrender instead and pay a tribute.',
  },
}

export function goalText(game: GameState) {
  const { rounds, admiralGold, goal } = game.settings
  if (admiralGold === null) return `⏱️ Richest fleet after ${rounds} rounds wins`
  if (goal?.mode === 'race') return `💰 First to ${gold(admiralGold)} gold wins (richest fleet if no one by round ${rounds})`
  return `🏆 Richest fleet after ${rounds} rounds wins, or first to ${gold(admiralGold)}`
}
