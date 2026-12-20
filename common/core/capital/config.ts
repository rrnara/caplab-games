import type { Contract, Headline, Level, PuzzleKind, Sector, Settings, ValueCard } from './types'

export const DEFAULT_SETTINGS: Settings = {
  startingCash: 1500,
  lapCap: 5,
  zillionaireNetWorth: 8000, // ~12-15% of 3-bot games; see common/scripts/capital-bots.ts
  diceCount: 1,
  squares: { startup: 6, income: 6, tax: 4, crime: 3, exchange: 2 },
}

/** Board layouts: how many of each square, and how long a game runs. */
export interface BoardDef {
  id: string
  name: string
  emoji: string
  blurb: string
  settings: Partial<Settings>
}

export const BOARDS: BoardDef[] = [
  { id: 'classic', name: 'Classic', emoji: '🎯', blurb: '22 squares · 5 laps · Zillionaire at $8k', settings: {} },
  {
    id: 'express',
    name: 'Express',
    emoji: '⚡',
    blurb: '16 squares · 5 quick laps · Zillionaire at $6.5k',
    settings: { zillionaireNetWorth: 6500, squares: { startup: 4, income: 4, tax: 3, crime: 2, exchange: 2 } },
  },
  {
    id: 'wild',
    name: 'Wild Market',
    emoji: '🎢',
    blurb: '24 squares · more Crime and Exchange · big swings · Zillionaire at $6.5k',
    settings: { zillionaireNetWorth: 6500, squares: { startup: 6, income: 5, tax: 3, crime: 5, exchange: 4 } },
  },
  {
    id: 'grand',
    name: 'Grand Tour',
    emoji: '🏛️',
    blurb: '30 squares · 4 long laps · more startups · Zillionaire at $7k',
    settings: { lapCap: 4, zillionaireNetWorth: 7000, squares: { startup: 8, income: 8, tax: 6, crime: 4, exchange: 3 } },
  },
]

export const boardById = (id: string | undefined) => BOARDS.find((b) => b.id === id) ?? BOARDS[0]

type ByLevel = Record<Level, number>

/** All balance numbers in one place. Tune with the simulator. */
export const TUNING = {
  /** Average change in a company's value per lap (its expected growth). */
  growthRate: { 1: 0.05, 2: 0.12, 3: 0.2 } as ByLevel,
  /**
   * How far a lap's change can stray from the average: change = growth ± up to 2 × this
   * (triangular, so big swings are rarer). High risk: −30% to +70%, a loss about 1 lap in 5.
   */
  volatility: { 1: 0.03, 2: 0.1, 3: 0.25 } as ByLevel,
  /** A company's value never falls below this fraction of its list price. */
  valueFloor: 0.25,
  /** Changes at least this big make the news feed. */
  newsworthyMove: 0.15,
  /** Net worth counts held companies at value × this (aggregate-risk discount). */
  riskDiscount: { 1: 0.95, 2: 0.85, 3: 0.7 } as ByLevel,

  incomeYield: 0.2,
  /** Income is multiplied by 1 + rand × upside: riskier companies have more upside variance. */
  incomeUpside: { 1: 0.2, 2: 0.5, 3: 1.0 } as ByLevel,
  /** Which holding an Income card picks — slightly favors low risk. */
  incomeWeight: { 1: 1.3, 2: 1.0, 3: 0.8 } as ByLevel,
  baseIncome: 100,

  taxRate: 0.1,
  taxRiskMult: { 1: 0.8, 2: 1.0, 3: 1.3 } as ByLevel,
  /** Which holding a Tax card picks — slightly favors high risk. */
  taxWeight: { 1: 0.8, 2: 1.0, 3: 1.3 } as ByLevel,
  baseTax: 50,

  crimeRate: 0.25,
  crimeFailMult: 2,
  crimeWeight: { 1: 0.5, 2: 1.0, 3: 2.0 } as ByLevel,
  escapeChance: { 1: 0.7, 2: 0.5, 3: 0.3 } as ByLevel,
  highGrowthEscapeBonus: 0.1,

  lapBonus: { base: 100, perCompany: 25, perGrowthPoint: 40 },

  // --- Player interaction ---
  /** Chance a Startup square opens a funding round in a rival's company instead of a new startup. */
  fundingRoundChance: 0.35,
  stakePct: 0.25,
  /** Outside investors can hold at most this much of any one company. */
  maxOutsideStake: 0.5,
  /** Stake price = share of the company's net-worth value × this. */
  stakePremium: 1.1,

  /** Hostile takeover, by how much the raider out-solves the owner (grades: critical 2, solid 1, fumble 0). */
  hostile: {
    /** Won by 1: the raider buys this stake at plain value (capped by the room left for outside investors). */
    stakePct: 0.25,
    /** A tie: the raider pays this share of the company's value to the bank in legal fees. */
    fee: 0.05,
    /** Lost: the raider pays the owner this share of the company's value. */
    breakFee: 0.1,
    /** A company that fights off a takeover can't be bid for again for this many market rounds. */
    guardRounds: 1,
  },
  /** Funding-round negotiation: discount off the asking price by result (a fumble ends the deal). */
  negotiate: { crit: 0.25, ok: 0.1 },
  /** Cash per puzzle hint, and the most per puzzle. */
  hintCost: 50,
  maxHints: 3,
  /** Buyout bid = owner's share of the company's full (undiscounted) value × this. */
  buyoutPremium: 1.5,
  /** Selling to the market (on the Exchange or to cover a debt) fetches this share of net-worth value. */
  saleRate: 0.85,
  /** Tipster's reward: this fraction of whatever fine the owner pays. */
  tipoffReward: 0.5,
  /** Income multiplier for owning 2 / 3+ companies in one sector. */
  setBonus: { 2: 1.25, 3: 1.5 } as Record<2 | 3, number>,

  /** Loans are taken and repaid in chunks of this size. */
  loanChunk: 250,
  /** You can owe at most this share of the value of the companies you own. */
  loanLimit: 0.5,
  /** Added to the debt every lap you complete. */
  loanRate: 0.1,

  /** Insurance premium, as a share of the company's value. Covers the next tax bill or fine. */
  insurancePremium: 0.12,

  /** IPO repricing: average change and spread (± up to 2× spread, triangular) by risk. */
  ipoMean: { 1: 0.08, 2: 0.08, 3: 0.1 } as ByLevel,
  ipoSpread: { 1: 0.04, 2: 0.15, 3: 0.3 } as ByLevel,
  /** Share of the company sold to the public at the IPO price. */
  ipoFloat: 0.3,
  /** Public companies react harder to quarterly results (surprises are amplified). */
  publicSwing: 1.4,

  /** Lawsuit settlement: this share of the sued company's value, paid to the plaintiff. */
  lawsuitDamages: 0.2,
  /** Defendant's chance to win in court. */
  lawsuitDefenseChance: 0.45,
  /** Losing in court costs the defendant this many times the settlement. */
  lawsuitLossMult: 2,
  /** If the defendant wins, the plaintiff pays this share of the settlement as legal fees. */
  lawsuitFees: 0.5,

  /** Max contracts in hand; you draw one per lap and on a quiet Exchange. */
  contractHand: 3,
  /** Contracts pay double on a jackpot Income card. */
  contractBigMult: 2,
}

export const INCOME_CARDS: ValueCard[] = [
  { id: 'inc-1', mult: 0.8 },
  { id: 'inc-2', mult: 1 },
  { id: 'inc-3', mult: 1 },
  { id: 'inc-4', mult: 1 },
  { id: 'inc-5', mult: 1.2 },
  { id: 'inc-6', mult: 1.2 },
  { id: 'inc-7', mult: 1.5 },
  { id: 'inc-8', mult: 1.5 },
  { id: 'inc-9', mult: 2 },
  { id: 'inc-jackpot', mult: 4, big: true },
]

export const TAX_CARDS: ValueCard[] = [
  { id: 'tax-1', mult: 0.8 },
  { id: 'tax-2', mult: 1 },
  { id: 'tax-3', mult: 1 },
  { id: 'tax-4', mult: 1 },
  { id: 'tax-5', mult: 1.2 },
  { id: 'tax-6', mult: 1.2 },
  { id: 'tax-7', mult: 1.5 },
  { id: 'tax-8', mult: 2 },
]

export const CRIME_CARDS: ValueCard[] = [
  { id: 'crime-1', mult: 1 },
  { id: 'crime-2', mult: 1 },
  { id: 'crime-3', mult: 1 },
  { id: 'crime-4', mult: 1.5 },
  { id: 'crime-5', mult: 1.5 },
  { id: 'crime-headline', mult: 2, big: true },
  { id: 'crime-tip-1', mult: 1.5, tipoff: true },
  { id: 'crime-tip-2', mult: 1.5, tipoff: true },
  { id: 'crime-suit-1', mult: 1, lawsuit: true },
  { id: 'crime-suit-2', mult: 1, lawsuit: true },
]

/** Which puzzles each sector's deals are fought with (a sector with two splits its companies between them).
 *  Difficulty follows the company's risk. */
export const SECTOR_PUZZLE: Record<Sector, PuzzleKind[]> = {
  tech: ['fuse'],
  industrial: ['spot'],
  healthcare: ['reef'],
  energy: ['gunner'],
  media: ['flags'],
  retail: ['pairs', 'count'],
}

const SECTOR_IDS: Sector[] = ['tech', 'retail', 'energy', 'industrial', 'healthcare', 'media']

/** Two per sector: a small and a large one. */
export const CONTRACT_CARDS: Contract[] = SECTOR_IDS.flatMap((sector) => [
  { id: `con-${sector}-s`, sector, value: 100 },
  { id: `con-${sector}-l`, sector, value: 180 },
])

/** Market news. One breaks each time the leader starts a new lap. */
export const HEADLINES: Headline[] = [
  { id: 'tech-boom', emoji: '🚀', title: 'Tech boom', text: 'Tech values jump 15% and grow faster. Tech income ×1.5.', sectors: ['tech'], instant: 0.15, growth: 0.08, incomeMult: 1.5 },
  { id: 'tech-bust', emoji: '🫧', title: 'Tech bubble bursts', text: 'Tech values drop 25%.', sectors: ['tech'], instant: -0.25, growth: -0.05 },
  { id: 'energy-crisis', emoji: '⚡', title: 'Energy crisis', text: 'Energy prices spike: Energy values +20%, Energy contracts pay double.', sectors: ['energy'], instant: 0.2, contractMult: 2 },
  { id: 'green-deal', emoji: '🌱', title: 'Green subsidy', text: 'Energy grows faster while it lasts. Energy income ×1.5.', sectors: ['energy'], growth: 0.1, incomeMult: 1.5 },
  { id: 'holiday-rush', emoji: '🛍️', title: 'Holiday rush', text: 'Retail income doubles.', sectors: ['retail'], incomeMult: 2 },
  { id: 'supply-snarl', emoji: '🚢', title: 'Supply chain snarl', text: 'Retail and Industrial values drop 15%.', sectors: ['retail', 'industrial'], instant: -0.15 },
  { id: 'infrastructure', emoji: '🏗️', title: 'Infrastructure bill passes', text: 'Industrial values +20%. Industrial contracts pay double.', sectors: ['industrial'], instant: 0.2, contractMult: 2 },
  { id: 'approvals', emoji: '💊', title: 'Wave of drug approvals', text: 'Healthcare values +20%.', sectors: ['healthcare'], instant: 0.2, growth: 0.05 },
  { id: 'health-probe', emoji: '🔎', title: 'Healthcare probe', text: 'Crime cards target Healthcare first. Healthcare fines ×1.5.', sectors: ['healthcare'], crimeFocus: true, fineMult: 1.5 },
  { id: 'box-office', emoji: '🎬', title: 'Record box office', text: 'Media values +15%. Media income ×1.5.', sectors: ['media'], instant: 0.15, incomeMult: 1.5 },
  { id: 'streaming-wars', emoji: '📺', title: 'Streaming wars', text: 'Media values drop 20%.', sectors: ['media'], instant: -0.2 },
  { id: 'tax-holiday', emoji: '🏖️', title: 'Tax holiday', text: 'All tax bills are halved.', sectors: 'all', taxMult: 0.5 },
  { id: 'crackdown', emoji: '🚔', title: 'Regulators crack down', text: 'All fines ×1.5.', sectors: 'all', fineMult: 1.5 },
  { id: 'crash', emoji: '📉', title: 'Market crash', text: 'Every company loses 15% of its value.', sectors: 'all', instant: -0.15 },
  { id: 'bull-run', emoji: '🐂', title: 'Bull run', text: 'Every company gains 10%, and grows a little faster.', sectors: 'all', instant: 0.1, growth: 0.03 },
]
