import { seedFromString } from '../rng'
import type { Company, Level, Sector } from './types'

export const SECTORS: Record<Sector, { label: string; emoji: string }> = {
  tech: { label: 'Tech', emoji: '💻' },
  retail: { label: 'Retail', emoji: '🛍️' },
  energy: { label: 'Energy', emoji: '⚡' },
  industrial: { label: 'Industrial', emoji: '🏭' },
  healthcare: { label: 'Healthcare', emoji: '🩺' },
  media: { label: 'Media', emoji: '🎬' },
}

// [name, sector, growth, risk]
const COMPANY_DEFS: [string, Sector, Level, Level][] = [
  ['PixelPulse', 'tech', 3, 3],
  ['ByteHive', 'tech', 3, 2],
  ['LoopStream', 'tech', 2, 3],
  ['CodeNest', 'tech', 2, 2],
  ['CloudKite', 'tech', 3, 3],
  ['CartWave', 'retail', 2, 1],
  ['UrbanRack', 'retail', 2, 2],
  ['FreshFold', 'retail', 1, 1],
  ['ShelfLine', 'retail', 2, 1],
  ['MarketMint', 'retail', 1, 2],
  ['VoltCore', 'energy', 2, 3],
  ['SunGrid', 'energy', 2, 2],
  ['DeepWell Co.', 'energy', 2, 3],
  ['WindHarbor', 'energy', 1, 2],
  ['FluxFuel', 'energy', 3, 3],
  ['IronForge', 'industrial', 1, 2],
  ['CraneWorks', 'industrial', 2, 2],
  ['SteelPath', 'industrial', 1, 2],
  ['BoltLine', 'industrial', 2, 1],
  ['GearHaus', 'industrial', 1, 1],
  ['VitaCure', 'healthcare', 2, 2],
  ['BioNext', 'healthcare', 3, 3],
  ['PulseCare', 'healthcare', 2, 2],
  ['MediMint', 'healthcare', 3, 2],
  ['CareCrest', 'healthcare', 2, 3],
  ['ReelBuzz', 'media', 3, 2],
  ['InkWave', 'media', 2, 1],
  ['StreamForge', 'media', 3, 2],
  ['BeatBox Studios', 'media', 2, 2],
  ['PlayPlanet', 'media', 3, 3],
]

/** Price scales with growth and risk, with a small fixed per-company jitter (±10%). */
function priceFor(name: string, growth: Level, risk: Level): number {
  const jitter = 0.9 + (seedFromString(name) % 1000) / 5000
  return Math.round(((150 + 150 * growth + 50 * risk) * jitter) / 10) * 10
}

export const COMPANIES: Company[] = COMPANY_DEFS.map(([name, sector, growth, risk]) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''),
  name,
  sector,
  growth,
  risk,
  price: priceFor(name, growth, risk),
}))

export type FlavorEvent = 'income' | 'incomeBig' | 'tax' | 'crime' | 'crimeBig'

/** `{Company}` is replaced with the company name. `generic` is the fallback pool. */
export const FLAVOR: Record<FlavorEvent, Partial<Record<Sector | 'generic', string[]>>> = {
  income: {
    tech: ['Customer growth is exploding! 🚀', '{Company} went viral overnight.', 'Subscription renewals hit an all-time high.'],
    retail: ['Holiday season sales are surging!', 'A new {Company} flagship store opens to huge crowds.'],
    energy: ["Prices spike in {Company}'s favor.", '{Company} lands a new long-term supply contract.'],
    industrial: ['{Company} lands a major manufacturing contract.', '{Company} wins a government infrastructure deal.'],
    healthcare: ["{Company}'s new treatment gets fast-tracked approval.", '{Company} opens three new clinics.'],
    media: ['Ad revenue is skyrocketing!! 📈', "{Company}'s new release becomes a runaway hit."],
    generic: ['Business is booming for {Company}.', 'The market smiles on {Company} this quarter.'],
  },
  incomeBig: {
    generic: ['JACKPOT! {Company} gets acquired-level buzz and record profits! 💰', '{Company} is the hottest stock on the street! 🔥'],
  },
  tax: {
    tech: ['International data privacy tax hits {Company}.', 'Server energy consumption tax.'],
    retail: ['Import tariff hike hits {Company}.'],
    energy: ['Carbon emissions tax.', 'Environmental compliance surcharge for {Company}.'],
    industrial: ['Equipment depreciation surcharge.'],
    healthcare: ['Regulatory compliance fee for {Company}.'],
    media: ['Content licensing tax.'],
    generic: ['{Company} owes back taxes.', 'A routine audit finds a shortfall at {Company}.'],
  },
  crime: {
    tech: ['Data breach lawsuit against {Company}!', 'Antitrust investigation opens into {Company}.'],
    retail: ['Customer lawsuit — defective {Company} product.', 'Labor law violation uncovered at {Company}.'],
    energy: ['Environmental danger — {Company} spill detected!', 'Illegal dumping investigation into {Company}.'],
    industrial: ['Workplace safety violation cited at {Company}.'],
    healthcare: ['Malpractice lawsuit filed against {Company}.', 'Clinical trial data scandal at {Company}.'],
    media: ['Copyright infringement lawsuit against {Company}.', 'Defamation suit filed against {Company}.'],
    generic: ['{Company} is under investigation.'],
  },
  crimeBig: {
    generic: ['HEADLINE SCANDAL: {Company} is front-page news for all the wrong reasons! 🗞️'],
  },
}

export const NO_COMPANY_TEXT = {
  income: ['The bank pays a small dividend.', 'Interest on savings comes in.', 'A side gig pays off.'],
  tax: ['Everyone pays some baseline tax.', 'Personal income tax is due.'],
  crime: ['Nothing to investigate — no companies owned. Lucky break.'],
}

/** What the founder says when pitching. `{Company}` is replaced with the company name. */
export const PITCHES: Record<Sector, string[]> = {
  tech: [
    "{Company} is the app people open before they open their eyes. We're not chasing the market — we are the market.",
    'Our users doubled last quarter. Our servers are on fire, in the good way. We need fuel.',
    'Every company will run on {Company} in five years. You can own a piece of that today.',
  ],
  retail: [
    "Customers don't just shop at {Company} — they line up outside. Steady sales, loyal fans, real margins.",
    "We've cracked same-day delivery for half the cost. The next ten stores are already signed.",
  ],
  energy: [
    "Power never goes out of style. {Company} sells what every city needs, every single day.",
    'Prices swing, but demand only goes one way. We are positioned for the boom — and built for the bust.',
  ],
  industrial: [
    "{Company} builds the things that build everything else. Boring? Maybe. Reliable? Absolutely.",
    'Our order book is full for two years. We need capital to build the next factory.',
  ],
  healthcare: [
    "{Company}'s treatment is in final trials. If it passes, it changes lives — and the balance sheet.",
    'Clinics full, waiting lists long. Healthcare demand only grows, and {Company} is ready to scale.',
  ],
  media: [
    "Our last release broke streaming records. {Company}'s next three are already in production.",
    "Audiences are fickle, but hits pay for everything. {Company} knows how to make hits.",
  ],
}

export function pitchFor(c: Company): string {
  const pool = PITCHES[c.sector]
  return pool[seedFromString(c.id) % pool.length].replaceAll('{Company}', c.name)
}
