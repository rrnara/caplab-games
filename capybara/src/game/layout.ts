import { herd, isBaby, speciesById, springOpen, type PondState, type Resident, type SpeciesId } from 'src/common/core/capybara'
import type { CapyPose } from 'src/components/Critters'
import { RIDER_SIZE } from 'src/components/Guests'

/** Where everything sits in the pond scene, in screen pixels. */
export interface Scene {
  W: number
  H: number
  horizon: number
  shore: number
  capys: CapyPlace[]
  loose: LoosePlace[]
  visitor: { species: SpeciesId; x: number; y: number; scale: number } | null
  /** Tap targets and badge anchors, by resident id (plus -1 for the visitor). */
  spots: Map<number, { x: number; y: number; r: number }>
  pads: { x: number; y: number; s: number; flower?: boolean }[]
}

export interface CapyPlace {
  r: Resident
  x: number
  y: number
  scale: number
  pose: CapyPose
  flip: boolean
  spring?: boolean
  riders: { r: Resident; x: number; y: number }[]
  headRider: Resident | null
}

export interface LoosePlace {
  r: Resident
  x: number
  y: number
  scale: number
}

type Slot = { x: number; y: number; scale: number; pose: CapyPose; flip?: boolean; spring?: boolean }

export function layoutScene(s: PondState, W: number, H: number, now: number): Scene {
  const horizon = H * 0.36
  const shore = H * 0.5
  const bankSlot: Slot = { x: 0.3, y: shore - 8, scale: 0.6, pose: 'stand' }
  const swimSlot: Slot = { x: 0.5, y: H * 0.68, scale: 0.82, pose: 'swim' }
  const lieSlot: Slot = { x: 0.62, y: H * 0.865, scale: 0.85, pose: 'lie', flip: true }
  const springSlot: Slot = { x: 0.82, y: shore - 8, scale: 0.4, pose: 'swim', spring: true }
  const rest: Slot[] = [
    { x: 0.7, y: shore - 6, scale: 0.5, pose: 'stand', flip: true },
    { x: 0.2, y: H * 0.77, scale: 0.66, pose: 'swim' },
    { x: 0.9, y: H * 0.825, scale: 0.55, pose: 'stand', flip: true },
    { x: 0.64, y: H * 0.58, scale: 0.58, pose: 'swim', flip: true },
  ]
  // Once there's a hot spring, someone is always soaking in it.
  const slots: Slot[] = springOpen(s)
    ? [bankSlot, swimSlot, springSlot, lieSlot, ...rest.slice(1)]
    : [bankSlot, swimSlot, lieSlot, ...rest]

  const pads = [
    { x: W * 0.12, y: H * 0.57, s: 1 },
    { x: W * 0.86, y: H * 0.72, s: 0.8, flower: true },
    { x: W * 0.34, y: H * 0.6, s: 0.9 },
  ]

  const adults = herd(s).filter((r) => !isBaby(r, now))
  const babies = herd(s).filter((r) => isBaby(r, now))
  const capys: CapyPlace[] = []
  const spots = new Map<number, { x: number; y: number; r: number }>()

  adults.slice(0, slots.length).forEach((r, i) => {
    const sl = slots[i]
    const sleepyLie = r.personality === 'sleepy' && sl.pose === 'stand'
    capys.push({
      r,
      x: W * sl.x,
      y: sl.y,
      scale: sl.scale,
      pose: sleepyLie ? 'lie' : sl.pose,
      flip: !!sl.flip,
      spring: sl.spring,
      riders: [],
      headRider: null,
    })
  })
  // Babies tuck in beside a parent.
  for (const b of babies) {
    const parent = capys.find((c) => b.parents?.includes(c.r.id)) ?? capys[0]
    if (!parent) continue
    const dir = parent.flip ? 1 : -1
    capys.push({
      r: b,
      x: parent.x + dir * 70 * parent.scale,
      y: parent.y + (parent.pose === 'swim' ? 0 : 4),
      scale: parent.scale * 0.55,
      pose: parent.pose === 'lie' ? 'stand' : parent.pose,
      flip: parent.flip,
      spring: parent.spring,
      riders: [],
      headRider: null,
    })
  }

  // Perching guests climb aboard; the rest find a spot of their own.
  const loose: LoosePlace[] = []
  const used = new Map<number, number>()
  const bankSpots = [
    { x: W * 0.4, y: H * 0.87 },
    { x: W * 0.84, y: H * 0.86 },
    { x: W * 0.52, y: shore - 4 },
    { x: W * 0.14, y: shore - 2 },
  ]
  let bank = 0
  const guests = s.residents.filter((r) => r.species !== 'capybara')
  const rideable = capys.filter((c) => c.scale >= 0.4 && !isBaby(c.r, now))
  for (const g of guests) {
    const def = speciesById[g.species]
    if (def.spot === 'perch') {
      const size = RIDER_SIZE[g.species] ?? 1
      const head = () => rideable.find((c) => !c.headRider)
      // Kingfishers like the highest perch: a capybara's head.
      const top = g.species === 'kingfisher' ? head() : undefined
      if (top) {
        top.headRider = g
        continue
      }
      const host = rideable.find((c) => (used.get(c.r.id) ?? 0) + size <= 3)
      if (host) {
        const u = used.get(host.r.id) ?? 0
        used.set(host.r.id, u + size)
        // Spread riders from rump to shoulders.
        const px = -50 + (u + size / 2) * 23
        host.riders.push({ r: g, x: px, y: backHeight(px) })
        continue
      }
      const h = size === 1 ? head() : undefined
      if (h) {
        h.headRider = g
        continue
      }
    }
    if (def.spot === 'water') {
      if (g.species === 'frog' && s.decor.lilypads) {
        loose.push({ r: g, x: pads[0].x, y: pads[0].y - 1, scale: 0.9 })
      } else {
        loose.push({ r: g, x: W * 0.36, y: H * 0.64, scale: 0.9 })
      }
      continue
    }
    if (def.spot === 'air') {
      loose.push({ r: g, x: W * 0.56, y: shore - 46, scale: 1 })
      continue
    }
    if (g.species === 'rabbit') {
      loose.push({ r: g, x: W * 0.46, y: shore - 2, scale: 0.75 })
      continue
    }
    const b = bankSpots[bank++ % bankSpots.length]
    loose.push({ r: g, x: b.x, y: b.y, scale: 0.8 })
  }

  for (const c of capys) {
    const dir = c.flip ? -1 : 1
    const cx = c.x + dir * 22 * c.scale
    const cy = c.y - 62 * c.scale
    spots.set(c.r.id, { x: cx, y: cy, r: Math.max(26, 72 * c.scale) })
    for (const rd of c.riders) spots.set(rd.r.id, { x: c.x + dir * rd.x * c.scale, y: c.y + (rd.y - 14) * c.scale, r: 18 })
    if (c.headRider) spots.set(c.headRider.id, { x: c.x + dir * 80 * c.scale, y: c.y - 124 * c.scale, r: 16 })
  }
  for (const l of loose) spots.set(l.r.id, { x: l.x, y: l.y - 14, r: 22 })

  const vScale = s.visitor ? (VISITOR_SCALE[s.visitor.species] ?? 1.2) : 1
  const visitor = s.visitor ? { species: s.visitor.species, x: W * 0.14, y: shore + 4, scale: vScale } : null
  if (visitor) spots.set(-1, { x: visitor.x, y: visitor.y - 18 * vScale, r: 32 })

  return { W, H, horizon, shore, capys, loose, visitor, spots, pads }
}

/** Visitors are drawn a little larger so they're easy to spot and tap. */
const VISITOR_SCALE: Partial<Record<SpeciesId, number>> = { duckling: 1.7, frog: 1.6, kingfisher: 1.5, koi: 1.4, butterfly: 1.5, turtle: 1.4 }

/** Height of the capybara's back at a given x, in capybara units. */
function backHeight(x: number) {
  // The back curve peaks near x = 0 at about -101 and drops toward the rump.
  return -101 + Math.pow((x + 4) / 52, 2) * 8
}
