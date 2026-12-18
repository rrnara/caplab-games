import type { GameGoal } from '../goal'
import type { PersonaId } from '../personas'
import type { Difficulty, PuzzleKind, Quality } from '../puzzles'
export type { Difficulty, PuzzleKind, Quality }

/** 1 = low, 2 = medium, 3 = high */
export type Level = 1 | 2 | 3

export type Sector = 'tech' | 'retail' | 'energy' | 'industrial' | 'healthcare' | 'media'

export type SquareKind = 'start' | 'startup' | 'income' | 'tax' | 'crime' | 'exchange'

export type Mode = 'standard' | 'daily'

export interface Company {
  id: string
  name: string
  sector: Sector
  growth: Level
  risk: Level
  price: number
}

/** A minority share of a company someone else controls. */
export interface Stake {
  playerId: string
  /** Fraction of the company, e.g. 0.25. */
  pct: number
}

export interface Holding {
  companyId: string
  /** Laps completed while holding this company. */
  lapsHeld: number
  /** Current market value. Moves every lap the owner completes: steady for safe companies, wild for risky ones. */
  value: number
  /** Market value at purchase, then after each lap. */
  history: number[]
  /** Outside investors. The owner keeps 1 − their total, and decides everything. */
  stakes: Stake[]
  /** Insured: the next tax bill or fine on this company is paid by the insurer. */
  insured?: boolean
  /** Share sold to the public in an IPO. Set once the company is public. */
  float?: number
  /** Fought off a hostile takeover: no bids for it until market round (s.market.round) passes this. */
  guardUntil?: number
}

/** Market news drawn when the leader starts a new lap; lasts until the next headline. */
export interface Headline {
  id: string
  emoji: string
  title: string
  text: string
  /** Sectors it hits, or every company. */
  sectors: Sector[] | 'all'
  /** One-off change to the value of every company it hits, when it breaks. */
  instant?: number
  /** Added to each lap's value change while it lasts. */
  growth?: number
  incomeMult?: number
  taxMult?: number
  fineMult?: number
  /** Crime cards go after these sectors' companies first. */
  crimeFocus?: boolean
  contractMult?: number
}

/** Pays out when any Income card hits a company in its sector (anyone's), then is used up. */
export interface Contract {
  id: string
  sector: Sector
  value: number
}

export type PlayerStatus = 'playing' | 'finished' | 'bankrupt'

export interface Player {
  id: string
  name: string
  cash: number
  position: number
  laps: number
  holdings: Holding[]
  /** Unredeemed contracts (max CONTRACT_HAND). Worth nothing at game end. */
  contracts: Contract[]
  /** Owed to the bank. Grows by the loan rate every lap; counts against net worth. */
  debt: number
  status: PlayerStatus
  /** Set for computer players: which character drives its decisions. */
  persona?: PersonaId
}

/** A human (just a name) or a computer player. */
export type PlayerSetup = string | { name: string; persona?: PersonaId }

/** Income / Tax / Crime card: a magnitude multiplier; `big` marks rare headline moments. */
export interface ValueCard {
  id: string
  mult: number
  big?: boolean
  /** Crime only: instead of investigating you, you may report a rival's company. */
  tipoff?: boolean
  /** Crime only: you may sue a rival company in a sector where you own one (patents, contracts). */
  lawsuit?: boolean
}

export interface Deck<T> {
  draw: T[]
  discard: T[]
}

export interface Settings {
  startingCash: number
  lapCap: number
  /** null disables the early win. */
  zillionaireNetWorth: number | null
  diceCount: number
  /** Squares besides START. */
  squares: Record<Exclude<SquareKind, 'start'>, number>
  /** Which layout (BOARDS) these settings came from. Older saves have none: classic. */
  boardId?: string
  /** The goal chosen at the start. Older saves have none: classic, standard. */
  goal?: GameGoal
}

/** How a hostile takeover ended, by how much the raider out-solved the owner. */
export type TakeoverOutcome = 'takeover' | 'stake' | 'defended' | 'backfire'

export type GameOverReason = 'lapCap' | 'zillionaire' | 'bankrupt'

// Phases that name a playerId are decided by that player, who may not be the one whose turn it is
// (a tipped-off owner, an owner fielding a buyout bid). See actingPlayer().
export type Phase =
  | { kind: 'awaitRoll' }
  | { kind: 'buyDecision'; companyId: string }
  /** Funding round: buy a stake in a rival's company. */
  | { kind: 'stakeOffer'; companyId: string; ownerId: string; pct: number; price: number }
  /** On the Exchange: bid for a rival's company, or pass. */
  /** On the Exchange: sell your companies or stakes, bid for a rival's company, or leave. */
  | { kind: 'exchange'; traded: boolean }
  | { kind: 'buyoutResponse'; companyId: string; ownerId: string; bidderId: string; price: number }
  /** The owner refused a bid: the bidder may launch a hostile takeover, or walk away. */
  | { kind: 'hostileChoice'; companyId: string; ownerId: string; bidderId: string }
  /**
   * Hostile takeover: a puzzle duel for shareholder votes. The raider solves first, then the
   * owner defends. Each plays their own board of the same kind and difficulty.
   */
  | {
      kind: 'takeover'
      companyId: string
      ownerId: string
      bidderId: string
      puzzle: PuzzleKind
      difficulty: Difficulty
      /** Set once the raider has played. */
      raider?: Quality
    }
  /** The takeover's result, shown until acknowledged. */
  | {
      kind: 'takeoverOver'
      companyId: string
      ownerId: string
      bidderId: string
      raider: Quality
      defender: Quality
      outcome: TakeoverOutcome
      /** Cash that changed hands (price paid, stake price or fee). */
      amount: number
      /** Stake won, for 'stake'. */
      pct?: number
    }
  /** Funding round: haggle over the stake price with a puzzle. */
  | { kind: 'negotiation'; companyId: string; ownerId: string; pct: number; price: number; puzzle: PuzzleKind; difficulty: Difficulty }
  /** Tip-off card: report a rival's company, or pass. */
  | { kind: 'tipoff'; mult: number; big?: boolean }
  /** Lawsuit card: sue a rival company that competes with one of yours, or pass. */
  | { kind: 'lawsuit' }
  /** The sued owner settles (pays the plaintiff) or fights in court. */
  | {
      kind: 'lawsuitDefense'
      companyId: string
      ownerId: string
      plaintiffId: string
      /** Settlement paid to the plaintiff. Losing in court costs double; winning makes the plaintiff pay fees. */
      damages: number
      /** Defendant's chance of winning in court. */
      winChance: number
    }
  | {
      kind: 'crimeDecision'
      companyId: string
      ownerId: string
      /** Set when a rival reported this company; they earn a reward if a fine is paid. */
      tipsterId?: string
      fine: number
      failFine: number
      escapeChance: number
    }
  /** That player's cash is negative and they must sell companies or stakes until it isn't. */
  | { kind: 'liquidate'; playerId: string }
  | { kind: 'gameOver'; reason: GameOverReason; winnerId: string | null }

export type Action =
  | { type: 'roll' }
  /** Buy the startup; `insure` also buys insurance on it. */
  | { type: 'buy'; insure?: boolean }
  | { type: 'decline' }
  | { type: 'crimePay' }
  | { type: 'crimeGamble' }
  | { type: 'crimeForfeit' }
  /** Sell a company you own, or cash in a stake you hold, to the bank. */
  | { type: 'sell'; companyId: string }
  | { type: 'buyStake' }
  | { type: 'bid'; companyId: string }
  | { type: 'acceptBid' }
  | { type: 'rejectBid' }
  | { type: 'tipoff'; companyId: string }
  /** Pass on a stake offer, the Exchange, or a tip-off. */
  | { type: 'pass' }
  /** Before rolling: borrow or repay one loan chunk, or insure a company. */
  | { type: 'borrow' }
  | { type: 'repay' }
  | { type: 'insure'; companyId: string }
  | { type: 'sue'; companyId: string }
  | { type: 'settle' }
  | { type: 'fightSuit' }
  /** On the Exchange: take a company public. */
  | { type: 'ipo'; companyId: string }
  /** After a refused bid: launch a hostile takeover (walking away is 'pass'). */
  | { type: 'goHostile' }
  /** A takeover puzzle result. `hints` were bought while solving. */
  | { type: 'takeoverPlay'; quality: Quality; hints?: number }
  /** Close the takeover result. */
  | { type: 'ack' }
  /** Funding round: negotiate the price with a puzzle instead of paying the asking price. */
  | { type: 'negotiate' }
  | { type: 'negotiatePlay'; quality: Quality; hints?: number }

export type EventKind =
  | 'roll'
  | 'lap'
  | 'finished'
  | 'offer'
  | 'buy'
  | 'decline'
  | 'marketQuiet'
  | 'income'
  | 'tax'
  | 'crime'
  | 'crimeNone'
  | 'crimePaid'
  | 'crimeEscaped'
  | 'crimeCaught'
  | 'forfeit'
  | 'sell'
  | 'stakeOffer'
  | 'stakeBought'
  | 'stakePayout'
  | 'stakeCharge'
  | 'stakeCashout'
  | 'stakeLost'
  | 'pass'
  | 'exchange'
  | 'valueMove'
  | 'headline'
  | 'quarter'
  | 'ipo'
  | 'lawsuit'
  | 'settled'
  | 'suitWon'
  | 'suitLost'
  | 'borrow'
  | 'repay'
  | 'interest'
  | 'insure'
  | 'insured'
  | 'bid'
  | 'bidAccepted'
  | 'bidRejected'
  | 'hostile'
  | 'takeover'
  | 'shareGrab'
  | 'defended'
  | 'backfire'
  | 'negotiated'
  | 'walkedAway'
  | 'hint'
  | 'tipoff'
  | 'reward'
  | 'contract'
  | 'contractPaid'
  | 'bankrupt'
  | 'zillionaire'
  | 'gameOver'

export interface GameEvent {
  seq: number
  turn: number
  playerId: string
  kind: EventKind
  text: string
  emoji: string
  /** Signed cash change for the player, or the roll for 'roll'. */
  amount?: number
  companyId?: string
  big?: boolean
}

export interface GameState {
  version: 6
  mode: Mode
  seed: number
  settings: Settings
  board: SquareKind[]
  companies: Record<string, Company>
  players: Player[]
  current: number
  turn: number
  phase: Phase
  decks: {
    /** Company ids. Bought/declined cards leave the deck; forfeited/sold ones re-enter it. */
    startup: Deck<string>
    income: Deck<ValueCard>
    tax: Deck<ValueCard>
    crime: Deck<ValueCard>
    contracts: Deck<Contract>
    headlines: Deck<Headline>
  }
  /** Current market news, and the lap number that triggered it. */
  market: { headline: Headline | null; round: number }
  /** Net worth of every player (by index) after each turn: drives the end-of-game chart. */
  worthLog: number[][]
  /** Separate streams: dice and deck order don't depend on player decisions (Daily Challenge fairness). */
  rng: { dice: number; decks: number; events: number }
  lastRoll: number | null
  events: GameEvent[]
}
