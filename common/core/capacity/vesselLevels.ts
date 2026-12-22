// Chapters 4 (Measuring) and 5 (Canal Locks): turn-based puzzles played with whole units of water.
// Every level was found by search and its par is checked by the solver in the tests.

import type { Vessel, VesselLevel } from './vessels'

const jug = (cap: number, start: number, x: number): Vessel => ({ id: `j${x}`, kind: 'jug', name: `${cap} L`, cap, start, x, floor: 0 })

type Row = [id: string, cap: number, start: number, floor: number, at: number]
/** Chambers c0.. in order up the hill, joined by valves v0..; basins b0.. join their chamber by valves vb0... */
function locks(id: string, name: string, tip: string, rows: Row[]): VesselLevel {
  const vessels: Vessel[] = rows.map(([vid, cap, start, floor, at]) => {
    const basin = vid.startsWith('b')
    return { id: vid, kind: basin ? 'basin' : 'chamber', name: basin ? `Side pond ${Number(vid.slice(1)) + 1}` : `Lock ${Number(vid.slice(1)) + 1}`, cap, start, x: at, floor }
  })
  const chambers = vessels.filter((v) => v.kind === 'chamber')
  const valves = chambers.slice(1).map((c, i) => ({ id: `v${i}`, a: chambers[i].id, b: c.id }))
  for (const b of vessels.filter((v) => v.kind === 'basin')) valves.push({ id: `v${b.id}`, a: `c${b.x}`, b: b.id })
  return { id, chapter: 5, name, tip, vessels, valves, pumps: [], boat: 'c0', goal: { kind: 'boat', to: chambers[chambers.length - 1].id } }
}

export const VESSEL_CHAPTERS = [
  { id: 4 as const, name: 'Measuring', emoji: '🫗', blurb: 'Jugs, a tap and a drain. Measure exact amounts in as few moves as you can.', needStars: 24 },
  { id: 5 as const, name: 'Canal Locks', emoji: '⛵', blurb: 'Open valves to level the water and lift the boat up the hill.', needStars: 40 },
]

export const VESSEL_LEVELS: VesselLevel[] = [
  {
    id: '4-1', chapter: 4, name: 'Four Litres', tip: 'Fill, pour and empty to get exactly 4 L in the big jug.',
    vessels: [jug(5, 0, 0), jug(3, 0, 1)], tap: true, drain: true, valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 4 } },
  },
  {
    id: '4-2', chapter: 4, name: 'Fair Shares', tip: 'No tap here. Split the 8 L evenly: 4 in the 8 and 4 in the 5.',
    vessels: [jug(8, 8, 0), jug(5, 0, 1), jug(3, 0, 2)], valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 4, j1: 4 } },
  },
  {
    id: '4-3', chapter: 4, name: 'Big Order', tip: 'Get 7 L in the 14 and 4 L in the 12.',
    vessels: [jug(14, 0, 0), jug(12, 0, 1), jug(6, 0, 2), jug(3, 0, 3)], tap: true, drain: true, valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 7, j1: 4 } },
  },
  {
    id: '4-4', chapter: 4, name: 'Four Jugs', tip: 'No tap. Leave 8 L in the 12 and 3 L in the 9.',
    vessels: [jug(12, 12, 0), jug(9, 0, 1), jug(5, 0, 2), jug(2, 0, 3)], valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 8, j1: 3 } },
  },
  {
    id: '4-5', chapter: 4, name: 'Ten and Four', tip: 'No tap. End with 10 L in the 14, 4 L in the 8 and the 3 empty.',
    vessels: [jug(14, 14, 0), jug(8, 0, 1), jug(3, 0, 2)], valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 10, j1: 4, j2: 0 } },
  },
  {
    id: '4-6', chapter: 4, name: 'Halves', tip: 'No tap. Split the 12 L into 6 and 6.',
    vessels: [jug(12, 12, 0), jug(7, 0, 1), jug(5, 0, 2)], valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 6, j1: 6 } },
  },
  {
    id: '4-7', chapter: 4, name: 'Five, Five, Three', tip: 'No tap. End with 5, 5 and 3.',
    vessels: [jug(13, 13, 0), jug(10, 0, 1), jug(3, 0, 2)], valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 5, j1: 5, j2: 3 } },
  },
  {
    id: '4-8', chapter: 4, name: 'The Long Split', tip: 'No tap. Split the 14 L into 7 and 7.',
    vessels: [jug(14, 14, 0), jug(11, 0, 1), jug(3, 0, 2)], valves: [], pumps: [],
    goal: { kind: 'amounts', amounts: { j0: 7, j1: 7 } },
  },

  locks('5-1', 'First Lock', 'The boat can only move when both locks are level. Open the valves to even them out.', [
    ['c0', 3, 2, 0, 0], ['c1', 4, 4, 1, 1], ['c2', 4, 0, 2, 2],
  ]),
  locks('5-2', 'Side Pond', 'A side pond can hold water back for later, or give some up.', [
    ['c0', 5, 2, 0, 0], ['c1', 4, 4, 2, 1], ['c2', 4, 3, 4, 2], ['b0', 2, 2, 2, 0], ['b1', 3, 3, 5, 2],
  ]),
  locks('5-3', 'Five Steps', 'Water runs downhill only. Spend it wisely on the way up.', [
    ['c0', 4, 4, 0, 0], ['c1', 4, 0, 1, 1], ['c2', 3, 3, 2, 2], ['c3', 4, 4, 3, 3], ['c4', 3, 1, 4, 4], ['b0', 2, 1, 0, 1], ['b1', 3, 0, 1, 2],
  ]),
  locks('5-4', 'Steep Climb', 'Each lock sits two units above the last. Ponds at the bottom help.', [
    ['c0', 4, 1, 0, 0], ['c1', 5, 4, 2, 1], ['c2', 4, 1, 4, 2], ['c3', 3, 3, 6, 3], ['c4', 3, 3, 8, 4], ['b0', 5, 4, 2, 0], ['b1', 3, 3, 5, 2],
  ]),
  locks('5-5', 'Borrow Ahead', 'Sometimes you must fetch water from far up the hill first.', [
    ['c0', 4, 4, 0, 0], ['c1', 5, 2, 1, 1], ['c2', 5, 0, 2, 2], ['c3', 3, 1, 3, 3], ['c4', 5, 4, 4, 4], ['b0', 4, 4, 4, 3],
  ]),
  locks('5-6', 'Relay', 'Pass water down the line, one lock at a time.', [
    ['c0', 5, 1, 0, 0], ['c1', 3, 3, 1, 1], ['c2', 4, 1, 2, 2], ['c3', 3, 3, 3, 3], ['c4', 4, 3, 4, 4], ['b0', 5, 1, 0, 1],
  ]),
  locks('5-7', 'Two Ponds', 'One pond is low and one is high. Work out which to use when.', [
    ['c0', 4, 1, 0, 0], ['c1', 4, 1, 1, 1], ['c2', 3, 2, 2, 2], ['c3', 5, 4, 3, 3], ['c4', 5, 3, 4, 4], ['b0', 4, 1, 0, 1], ['b1', 2, 2, 5, 4],
  ]),
  locks('5-8', 'Summit', 'The longest climb. Plan the whole route before you start.', [
    ['c0', 3, 1, 0, 0], ['c1', 3, 0, 1, 1], ['c2', 4, 0, 2, 2], ['c3', 6, 1, 3, 3], ['c4', 6, 4, 4, 4], ['b0', 5, 3, 6, 4], ['b1', 2, 0, 5, 3],
  ]),
]

export const vesselLevelById = (id: string) => VESSEL_LEVELS.find((l) => l.id === id)
export const vesselLevelsIn = (chapter: number) => VESSEL_LEVELS.filter((l) => l.chapter === chapter)
