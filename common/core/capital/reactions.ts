// Rival reactions: short in-character lines when something dramatic happens.
// Pure and deterministic (same game, same lines), so they can be shown on any device.
import { PERSONAS, type PersonaId } from '../personas'
import { createRng, seedFromString } from '../rng'
import type { GameEvent, GameState, Player } from './types'

type Situation =
  | 'reported' // their company was reported
  | 'reporting' // they reported someone
  | 'refused' // they refused a bid
  | 'rebuffed' // their bid was refused
  | 'takeover' // they took over a company
  | 'slump' // their company crashed
  | 'soar' // their company soared
  | 'escaped' // beat a criminal charge
  | 'caught' // lost a criminal charge
  | 'invested' // bought a stake in a rival's company
  | 'news' // a headline broke
  | 'envy' // a rival hit a jackpot

type Tone = 'bold' | 'sly' | 'calm'

const TONE: Record<PersonaId, Tone> = {
  lion: 'bold',
  tiger: 'bold',
  wolf: 'bold',
  falcon: 'bold',
  fox: 'sly',
  eagle: 'sly',
  owl: 'calm',
  bear: 'calm',
  turtle: 'calm',
}

const LINES: Record<Tone, Record<Situation, string[]>> = {
  bold: {
    reported: ['Who talked?! I will find out.', "You'll regret that.", 'Cheap shot. Noted.'],
    reporting: ["Somebody's been cutting corners.", 'Rules are rules.', 'Enjoy the audit!'],
    refused: ['Not for sale. Not at that price.', 'Nice try.'],
    rebuffed: ['Fine. Keep it. For now.', "You'll sell eventually."],
    takeover: ['Mine now.', 'Thanks for the company!', "That's how it's done."],
    slump: ["It'll bounce back. It always does.", 'Just a dip!'],
    soar: ['Told you so!', 'Rocket fuel!', 'Who doubted me?'],
    escaped: ["Couldn't make it stick!", 'Innocent! Obviously.'],
    caught: ['Worth it.', 'A minor setback.'],
    invested: ["I'll take a piece of that.", 'Nice company. I want in.'],
    news: ['Opportunity knocks!', 'Time to move fast.'],
    envy: ['Lucky roll.', 'Enjoy it while it lasts.'],
  },
  sly: {
    reported: ['Interesting move…', 'I never forget.', 'Two can play that game.'],
    reporting: ['Nice company. Shame if someone reported it.', 'Just doing my civic duty.', '…oops.'],
    refused: ['I know what it is worth.', "Ask me again when you're serious."],
    rebuffed: ['Everyone has a price.', 'Patience.'],
    takeover: ['All according to plan.', 'Too easy.'],
    slump: ['Part of the plan.', 'Buy low, they say.'],
    soar: ['Just as I predicted.', 'Some of us read the market.'],
    escaped: ['They had nothing on me.', 'Clean as a whistle.'],
    caught: ['Hmph. Next time.', 'A calculated loss.'],
    invested: ['A little insurance on your success.', "You work, I'll collect."],
    news: ['I saw this coming.', 'Everyone panics. I profit.'],
    envy: ["Don't spend it all at once.", 'Hm. Noted.'],
  },
  calm: {
    reported: ['That was unnecessary.', 'We will see how this plays out.', 'Hmm.'],
    reporting: ['It had to be said.', 'Honesty pays. Literally.'],
    refused: ['I plan to hold it.', 'Long-term, it is worth more.'],
    rebuffed: ['Understood.', 'Perhaps another time.'],
    takeover: ['A sound investment.', 'Slow and steady.'],
    slump: ['Patience pays.', 'Markets go up and down.'],
    soar: ['Compounding at work.', 'As expected, eventually.'],
    escaped: ['The truth came out.', 'Phew.'],
    caught: ['Lesson learned.', 'A fair cost of business.'],
    invested: ['A modest position.', 'Diversification.'],
    news: ['No need to rush.', 'Steady hands.'],
    envy: ['Good for them.', 'It evens out.'],
  },
}

/** How often minor moments get a line (dramatic ones always do). */
const CHATTY = 0.5

export interface Reaction {
  playerId: string
  line: string
}

/** A computer player's line in response to this event, or null. */
export function reactionFor(s: GameState, e: GameEvent): Reaction | null {
  const rng = createRng(seedFromString(`${s.seed}:react:${e.seq}`))
  const byId = (id: string) => s.players.find((p) => p.id === id)
  const say = (p: Player | undefined, sit: Situation, always = false): Reaction | null => {
    if (!p?.persona || p.status === 'bankrupt') return null
    if (!always && rng.next() > CHATTY) return null
    const pool = LINES[TONE[p.persona]][sit]
    return { playerId: p.id, line: pool[Math.floor(rng.next() * pool.length)] }
  }
  const actor = byId(e.playerId)
  const next = s.events[e.seq + 1]

  switch (e.kind) {
    case 'tipoff':
      // The reported owner gets the last word if they're a computer player.
      return (next?.kind === 'crime' && say(byId(next.playerId), 'reported', true)) || say(actor, 'reporting')
    case 'lawsuit':
      return say(byId(defendantOf(s, e)), 'reported', true) ?? say(actor, 'reporting')
    case 'bidRejected':
      return say(actor, 'refused', true)
    case 'bidAccepted':
      return (e.amount ?? 0) < 0 ? say(actor, 'takeover', true) : null
    case 'valueMove': {
      const owner = s.players.find((p) => p.holdings.some((h) => h.companyId === e.companyId)) ?? actor
      return say(owner, e.emoji === '🚀' || e.emoji === '📈' ? 'soar' : 'slump', !!e.big)
    }
    case 'ipo':
      return say(actor, e.emoji === '📉' ? 'slump' : 'soar', !!e.big)
    case 'crimeEscaped':
      return say(actor, 'escaped')
    case 'crimeCaught':
      return say(actor, 'caught')
    case 'stakeBought':
      return (e.amount ?? 0) < 0 ? say(actor, 'invested') : null
    case 'headline': {
      const bots = s.players.filter((p) => p.persona && p.status !== 'bankrupt')
      return bots.length ? say(bots[Math.floor(rng.next() * bots.length)], 'news', true) : null
    }
    case 'income':
      if (!e.big || actor?.persona) return null
      {
        const bots = s.players.filter((p) => p.persona && p.status !== 'bankrupt')
        return bots.length ? say(bots[Math.floor(rng.next() * bots.length)], 'envy', true) : null
      }
    default:
      return null
  }
}

/** The owner of the company a lawsuit targets (from the defense phase that follows it). */
function defendantOf(s: GameState, e: GameEvent): string {
  const reply = s.events.slice(e.seq + 1).find((x) => x.companyId === e.companyId && x.playerId !== e.playerId)
  return reply?.playerId ?? ''
}

export const personaOf = (p: Player) => (p.persona ? PERSONAS[p.persona] : null)
