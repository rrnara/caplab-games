// What a new investor needs to know: the How to play pages, one-time tips, and the goal line.
import { PUZZLE_KINDS, SECTOR_PUZZLE, SECTORS, TUNING, type GameState } from 'src/common/core/capital'
import { LegendRow, type GuidePage, type Tip } from 'src/components/Guide'
import { CAPITAL_SKIN } from 'src/game/puzzleSkin'
import { money, squareStyle } from 'src/theme'

const pct = (x: number) => `${Math.round(x * 100)}%`

export const PAGES: GuidePage[] = [
  {
    emoji: '🚀',
    title: 'You’re a startup investor',
    lines: [
      'Roll the die to move around the board. Buy startups, collect their income, and grow your fortune.',
      'Two rival investors are playing too. The highest net worth at the end wins.',
    ],
  },
  {
    emoji: '🎲',
    title: 'The board',
    lines: ['Where you land decides what happens:'],
    art: (
      <>
        <LegendRow icon={squareStyle.startup.emoji} color={squareStyle.startup.color} title="Startup" text="A company is for sale: hear the pitch, then buy it or pass." />
        <LegendRow icon={squareStyle.income.emoji} color={squareStyle.income.color} title="Income" text="One of your companies pays you." />
        <LegendRow icon={squareStyle.tax.emoji} color={squareStyle.tax.color} title="Tax" text="One of your companies gets a bill." />
        <LegendRow icon={squareStyle.crime.emoji} color={squareStyle.crime.color} title="Crime" text="Trouble! Pay a fine, fight it, or give the company up. Sometimes you get to report or sue a rival instead." />
        <LegendRow icon={squareStyle.exchange.emoji} color={squareStyle.exchange.color} title="Exchange" text="Sell companies, take one public, or buy out a rival’s." />
        <LegendRow icon={squareStyle.start.emoji} color={squareStyle.start.color} title="Start" text="Each lap is a quarter: company values change and you collect fees." />
      </>
    ),
  },
  {
    emoji: '📈',
    title: 'Growth vs risk',
    lines: [
      'Every company shows its growth and risk. At the end of each of your laps, company values move.',
      'Risky companies can soar, or crash. Safe ones creep up steadily. Net worth counts risky companies at a discount, so a balanced portfolio is strong.',
      `Own 2 or 3 companies in the same sector for a ×${TUNING.setBonus[2]} / ×${TUNING.setBonus[3]} income bonus.`,
    ],
  },
  {
    emoji: '🤝',
    title: 'Rivals and deals',
    lines: [
      `Funding rounds: sometimes a startup square offers a ${pct(TUNING.stakePct)} stake in a rival’s company instead. Buy in and share its income.`,
      'Buyouts: at the Exchange you can bid for a rival’s company. They can accept, or refuse… and risk a hostile takeover (next page).',
      '📜 Contracts (drawn each lap) pay a bonus when one of your companies in that sector earns income. 📰 Headlines boost or hurt whole sectors for a while.',
    ],
  },
  {
    emoji: '⚔️',
    title: 'Takeovers & haggling',
    lines: [
      'Some deals are won with a quick puzzle. The company’s sector picks the puzzle, its risk sets how hard it is. You’re graded 🌟 critical, ✅ solid or 💢 fumbled.',
      `Hostile takeover: if a rival refuses your bid, go hostile. You both solve the same kind of puzzle. Beat them by two grades and you buy it at plain value; by one, a ${pct(TUNING.hostile.stakePct)} stake. A tie costs you ${pct(TUNING.hostile.fee)} in fees; lose and you pay them a ${pct(TUNING.hostile.breakFee)} break fee.`,
      `Negotiate: in a funding round, haggle the price down (🌟 −${pct(TUNING.negotiate.crit)}, ✅ −${pct(TUNING.negotiate.ok)}). Fumble and the founders walk away.`,
      `💡 Stuck? Hints cost ${money(TUNING.hintCost)} each, up to ${TUNING.maxHints} per puzzle.`,
    ],
    art: (
      <>
        {PUZZLE_KINDS.map((k) => {
          const n = CAPITAL_SKIN.names[k]
          const sectors = (Object.keys(SECTOR_PUZZLE) as (keyof typeof SECTOR_PUZZLE)[]).filter((x) => SECTOR_PUZZLE[x].includes(k))
          return (
            <LegendRow
              key={k}
              icon={n.emoji}
              title={`${n.name} · ${sectors.map((x) => `${SECTORS[x].emoji} ${SECTORS[x].label}`).join(', ')}`}
              text={n.how}
            />
          )
        })}
      </>
    ),
  },
  {
    emoji: '🏦',
    title: 'The bank',
    lines: [
      'Before you roll, tap 🏦 to borrow (interest is added each lap) or to insure a company against its next tax bill or fine.',
      `Short of cash? You’ll have to sell companies at ${pct(TUNING.saleRate)} of their value. Run out completely and you’re bankrupt.`,
    ],
  },
  {
    emoji: '🏆',
    title: 'How to win',
    lines: [
      'Net worth = cash + company values (risky ones discounted) + stakes − loans.',
      'After the last lap the highest net worth wins. Or reach the Zillionaire target first (shown at the top of the game) and win on the spot.',
    ],
  },
]

/** One-time tips, keyed by situation. */
export const TIPS: Record<string, Tip> = {
  awaitRoll: {
    title: 'Your turn',
    text: 'Roll to move. Where you land decides what happens. The 🏦 Bank (borrow or insure) is only open before you roll.',
  },
  buyDecision: {
    title: 'A startup is for sale',
    text: 'Check its growth and risk (and hear the pitch). Higher risk means bigger swings each lap. Buy it, or pass and keep your cash.',
  },
  stakeOffer: {
    title: 'Funding round',
    text: 'Buy a stake in a rival’s company: you get your share of its income and its value, but also your share of its bills. Or 🤝 negotiate: solve a puzzle to cut the price, but fumble and there’s no deal.',
  },
  exchange: {
    title: 'The Exchange',
    text: 'Sell a company for cash, take one public (an IPO can pop or flop), or bid to buy a rival’s company. Or walk away and take a contract.',
  },
  buyoutResponse: {
    title: 'A buyout bid',
    text: 'A rival wants your company. Sell for their price, or refuse and keep it. If you refuse they may go hostile, and you’ll have to out-solve them to keep it.',
  },
  hostileChoice: {
    title: 'Bid refused',
    text: 'Walk away for free, or go hostile: a puzzle duel for the shareholders. Win big and it’s yours at plain value; lose and you pay a break fee.',
  },
  takeoverAttack: {
    title: 'You’re the raider',
    text: 'Solve first. The owner then tries to match your grade. A fumble here almost always backfires.',
  },
  takeoverDefend: {
    title: 'Defend your company',
    text: 'Match the raider’s grade to fight them off; beat it and they pay you a break fee. Fall two grades behind and you lose the company (at plain value).',
  },
  negotiate: {
    title: 'Haggling',
    text: 'The better you solve, the lower the price. A fumble means the founders walk away and there’s no deal at all.',
  },
  tipoff: { title: 'A tip-off', text: 'Report a rival’s company to the authorities for a reward, or keep quiet.' },
  lawsuit: { title: 'Lawsuit', text: 'Sue a rival’s company for damages, or let it go.' },
  lawsuitDefense: { title: 'You’re being sued', text: 'Settle for a known cost, or fight in court: win and they pay you, lose and it costs more.' },
  crimeDecision: {
    title: 'Trouble at a company',
    text: 'Pay the fine (insurance covers it), fight it for a chance to walk free, or give the company up.',
  },
  liquidate: { title: 'Cash below zero', text: 'Sell companies or stakes until your cash is back above zero.' },
}

export function goalText(game: GameState) {
  const { zillionaireNetWorth: z, lapCap, goal } = game.settings
  if (z === null) return `⏱️ Highest net worth after ${lapCap} laps wins`
  if (goal?.mode === 'race') return `💰 First to ${money(z)} net worth wins (highest if no one by lap ${lapCap})`
  return `🏆 Highest net worth after ${lapCap} laps wins, or first to ${money(z)}`
}
