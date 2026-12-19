// What a new ruler needs to know: the How to play pages, one-time tips, and the goal line.
import { CARDS, PERILS, STARTER_SHIELDS, STARTER_WEAPONS, realmById, TUNING, type GameState } from 'src/common/core/capture'
import { LegendRow, type GuidePage, type Tip } from 'src/components/Guide'
import { gold, TERRAIN_COLOR } from 'src/theme'

const q = TUNING.qualityMult
const T = TUNING

export const PAGES: GuidePage[] = [
  {
    emoji: '🏰',
    title: 'You rule a small kingdom',
    lines: [
      'Your capital sits in one corner of the land. Rival rulers hold the others.',
      'Expand, grow rich, guard what you hold, and take theirs. Hold two capitals at once and the realm is yours.',
    ],
  },
  {
    emoji: '🎲',
    title: 'March',
    lines: [
      'Roll, then march your army 🚩 up to that many squares. Tap a glowing square, then March here.',
      `Your own land and open country cost 1 step a square. Crossing a rival’s land costs ${T.hostileStep}. Perils and capital walls block the way, but you can stop on them (or any rival square) to fight: those squares glow red.`,
      'Stop on an empty square to claim it, along with any open plains beside it.',
    ],
  },
  {
    emoji: '🗺️',
    title: 'The land',
    lines: ['Each turn you collect gold from what you hold. Land is also your score.'],
    art: (
      <>
        <LegendRow icon="🌿" color={TERRAIN_COLOR.plain} title="Plain" text={`${T.landScore.plain} land. No gold, but it links your realm.`} />
        <LegendRow icon="🌾" color={TERRAIN_COLOR.farm} title="Farm" text={`${T.landScore.farm} land · +${gold(T.income.farm)} a turn.`} />
        <LegendRow icon="⛏️" color={TERRAIN_COLOR.mine} title="Mine" text={`${T.landScore.mine} land · +${gold(T.income.mine)} a turn.`} />
        <LegendRow icon="🗼" color={TERRAIN_COLOR.tower} title="Watchtower" text={`${T.landScore.tower} land · +${T.towerStep} to every roll you make (up to +${T.towerMax}).`} />
        <LegendRow icon="🏚️" color={TERRAIN_COLOR.peril} title="Perils" text={`Bandits and avalanches pay gold; haunted ruins give a rare card.`} />
        <LegendRow icon="🐉" color={TERRAIN_COLOR.peril} title="The dragon" text={`Prowls to a new lair every round. Slay it for ${PERILS.dragon.prize}.`} />
        <LegendRow icon="🏰" color={TERRAIN_COLOR.kingdom} title="Capital" text={`${T.landScore.kingdom} land · +${gold(T.income.kingdom)} a turn, behind strong walls.`} />
      </>
    ),
  },
  {
    emoji: '⚔️',
    title: 'Fight for land',
    lines: [
      'Stop on a rival’s square to Raid (steal gold; needs only part of its defense) or Conquer (take the square; fail and you lose the weapon).',
      'Red squares show your chance to win there, from what you can see and how you’ve done at each puzzle.',
      `Pick a weapon card and solve a quick puzzle. A fast solve is critical (×${q.crit}), a normal one ×${q.ok}, a fumble ×${q.miss}. Damage must reach the square’s defense.`,
      `Defense = the terrain, +${T.maxSupport} if a neighbouring square has the same owner, plus any garrison. Edges are weak; heartlands are strong.`,
      `Stuck on a puzzle? 💡 Hints cost ${gold(T.hintCost)}.`,
    ],
  },
  {
    emoji: '🛡️',
    title: 'Garrisons and traps',
    lines: [
      'At the market, place a Shield card face-down on any square you own. Rivals see ❔ but not which shield.',
      `Set a trap too: you choose the puzzle anyone attacking there must solve (★ free, ★★ ${gold(T.trapCost[2])}, ★★★ ${gold(T.trapCost[3])}). Each ruler’s puzzle record is public: trap them with what they’re worst at.`,
      `Everyone’s cards are listed at the top, so you can guess what hides where. Or pay ${gold(T.scoutCost)} to scout a garrison. An attack reveals it to all.`,
    ],
  },
  {
    emoji: '⚠️',
    title: 'Hold the line',
    lines: [
      'When a computer rival attacks one of your garrisons, you defend live: solve your shield’s puzzle and it counts for more (or less).',
      `🌟 ×${q.crit}, ✅ ×${q.ok}, 💢 ×${q.miss}. Their trap still applies to them, so a good trap and a steady hand together can stop almost anything.`,
      'In pass-and-play the defender isn’t asked: traps do the defending.',
    ],
  },
  {
    emoji: '👑',
    title: 'Sieges',
    lines: [
      `A capital has walls (${T.fortStart} to start, up to ${T.fortMax}). Every hit wears them down; a garrison there soaks up half its shield. At 0 the capital falls, with a quarter of its owner’s gold.`,
      `Walls repair ${T.fortRepair} a turn when nobody attacks. A weakened capital is anyone’s to finish off: beware doing the hard work for a rival.`,
      `Whoever lands the final blow also gets a ${gold(T.kingdomBounty)} bounty. Lose your capital and you play on: take any capital back to return to the hunt.`,
    ],
  },
  {
    emoji: '🏆',
    title: 'How to win',
    lines: [
      `Hold two capitals at once, or reach the land target, and you win on the spot. A capital is worth ${T.landScore.kingdom} land.`,
      'The market offers cards only on a turn you gained land (claim, conquest or peril), so keep moving.',
      'Otherwise, the most land when the last round ends wins (averaged over the last round, so moving last is no edge).',
      `You start with ${STARTER_WEAPONS.map((w) => CARDS[w].name).join(', ')}, a ${CARDS.shortbow.name} you can always use, and a ${STARTER_SHIELDS.map((s) => CARDS[s].name).join(', ')} to garrison.`,
    ],
  },
]

/** Bump when the pages change: everyone sees them once more. */
export const GUIDE_VERSION = 2

/** One-time tips, keyed by situation. */
export const TIPS: Record<string, Tip> = {
  roll: { title: 'Your turn', text: 'You’ve collected gold from your land. Roll to march.' },
  move: { title: 'Pick a square', text: 'Glowing squares are in reach. Tap one to see what’s there, then March here. Empty squares are yours for the taking.' },
  market: {
    title: 'The market',
    text: 'You gained land, so the market has offers. Buy weapons and shields, then guard your best squares: tap one of your squares to place a face-down shield and pick a trap (⭐ marks a good one). End your turn when done.',
  },
  defend: {
    title: 'Hold the line!',
    text: `A rival is attacking your garrison. Solve your shield’s puzzle: 🌟 makes it count ×${q.crit}, ✅ ×${q.ok}, 💢 only ×${q.miss}. Your trap has already made their job harder.`,
  },
  attack: {
    title: 'Battle',
    text: `Choose how to attack and with which weapon. Then solve the puzzle: fast = ×${q.crit}, solved = ×${q.ok}, fumbled = ×${q.miss}. A face-down garrison may spring a trap with a puzzle of its owner’s choosing.`,
  },
}

export function goalText(game: GameState) {
  const r = realmById(game.settings.realm)
  return `${r.emoji} ${r.name} · ${goalLine(game)}`
}

function goalLine(game: GameState) {
  const { rounds, landTarget, kingdomWin, goal } = game.settings
  if (!kingdomWin && landTarget === null) return `⏱️ Most land after ${rounds} rounds wins`
  const early = [kingdomWin ? 'hold 2 capitals' : '', landTarget !== null ? `reach ${landTarget} land` : ''].filter(Boolean).join(' or ')
  if (goal?.mode === 'race') return `👑 First to ${early} wins`
  return `👑 ${early[0].toUpperCase()}${early.slice(1)}, or most land after ${rounds} rounds`
}
