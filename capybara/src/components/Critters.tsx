import type { ReactNode } from 'react'
import { Circle, Group, LinearGradient, Oval, Path, Rect, RoundedRect, vec } from '@shopify/react-native-skia'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'
import { fur } from 'src/theme'

/**
 * Pond critters drawn as Skia vectors. Every critter draws in its own local
 * units with its feet on y = 0, facing right, and animates from a shared clock
 * (milliseconds) so the whole pond breathes on one heartbeat.
 */

type Clock = SharedValue<number>

/** Seconds since start, shifted by a per-critter phase so nobody moves in sync. */
const secs = (clock: Clock, phase: number) => {
  'worklet'
  return clock.value / 1000 + phase
}

/** 0→1→0 bump that fires for `dur` seconds once every `every` seconds. */
const pulse = (t: number, every: number, dur: number) => {
  'worklet'
  const local = ((t % every) + every) % every
  return local < dur ? Math.sin((Math.PI * local) / dur) : 0
}

// ── Capybara ────────────────────────────────────────────────────────────

export type CapyPose = 'stand' | 'swim' | 'lie'

const BODY =
  'M -82 -42 C -86 -84 -44 -104 6 -101 C 46 -99 68 -86 72 -62 C 75 -40 66 -16 36 -13 L -40 -13 C -70 -14 -80 -24 -82 -42 Z'
const BACK_SHINE = 'M -62 -78 C -42 -95 0 -97 30 -91'
const HEAD =
  'M 40 -92 C 48 -112 92 -114 112 -101 C 126 -92 130 -74 125 -63 C 120 -53 104 -50 88 -52 L 58 -56 C 44 -60 34 -76 40 -92 Z'
const MOUTH = 'M 108 -60 Q 114 -56 119 -61'
const SLEEPY_EYE = 'M 79 -92 Q 84 -87 89 -92'
const Z = 'M 0 0 L 7 0 L 0 7 L 7 7'

/** Where riders sit, in capybara units: on the back, or on the head. */
export const PERCH = {
  back: [
    { x: -48, y: -94 },
    { x: -16, y: -100 },
    { x: 14, y: -100 },
  ],
  head: { x: 80, y: -111 },
}

export function Capybara({
  clock,
  phase = 0,
  pose = 'stand',
  sleepy = false,
  water = ['#4F9DB0', '#3F8FA7'],
  flip = false,
  pool = false,
  back,
  head,
}: {
  clock: Clock
  phase?: number
  pose?: CapyPose
  sleepy?: boolean
  /** Pond colours at the top and bottom of the waterline patch (hides legs while swimming). */
  water?: [string, string]
  /** Face left instead of right. */
  flip?: boolean
  /** Soaking in a small pool: the water is an oval, not the whole pond. */
  pool?: boolean
  back?: ReactNode
  head?: ReactNode
}) {
  const lying = pose === 'lie'
  const swimming = pose === 'swim'

  const bob = useDerivedValue(() => {
    const t = secs(clock, phase)
    return [{ translateY: swimming ? Math.sin(t * 1.3) * 2.5 : 0 }, { rotate: swimming ? Math.sin(t * 0.9) * 0.015 : 0 }]
  })
  const breathe = useDerivedValue(() => {
    const t = secs(clock, phase)
    const rate = sleepy ? 1.0 : 1.7
    return [{ scaleY: 1 + Math.sin(t * rate) * (sleepy ? 0.03 : 0.018) }]
  })
  const headMove = useDerivedValue(() => {
    const t = secs(clock, phase)
    // A slow sway, plus a little chewing nod every few seconds when awake.
    const chew = sleepy ? 0 : pulse(t * 4, 18, 6) * Math.sin(t * 14) * 0.025
    return [{ rotate: Math.sin(t * 0.8) * (sleepy ? 0.015 : 0.03) + chew }]
  })
  const blink = useDerivedValue(() => [{ scaleY: 1 - pulse(secs(clock, phase), 4.3, 0.16) * 0.9 }])
  const ear = useDerivedValue(() => [{ rotate: -pulse(secs(clock, phase * 1.7), 6.1, 0.3) * 0.45 }])

  const legs = !lying && !swimming
  const lift = lying ? 11 : 0

  return (
    <Group transform={bob}>
      <Group transform={[{ scaleX: flip ? -1 : 1 }, { translateY: lift }]}>
        {/* far legs and far ear sit behind the body */}
        {legs && (
          <>
            <Leg x={52} far />
            <Leg x={-40} far />
          </>
        )}
        <Group transform={breathe} origin={vec(0, 0)}>
          <Path path={BODY} color={fur.body} />
          <Path path={BACK_SHINE} color={fur.light} style="stroke" strokeWidth={6} strokeCap="round" opacity={0.55} />
          {legs && (
            <>
              <Leg x={36} />
              <Leg x={-58} />
            </>
          )}
          <Group transform={lying ? [{ translateY: 9 }, { rotate: 0.1 }] : []} origin={vec(50, -72)}>
            <Group transform={headMove} origin={vec(50, -72)}>
              <Circle cx={47} cy={-104} r={7} color={fur.far} />
              <Path path={HEAD} color={fur.body} />
              <Oval x={106} y={-91} width={20} height={30} color={fur.snout} opacity={0.5} />
              <Oval x={118} y={-87} width={5} height={7} color={fur.nose} />
              <Path path={MOUTH} color={fur.nose} style="stroke" strokeWidth={1.8} strokeCap="round" />
              <Circle cx={91} cy={-73} r={7} color={fur.blush} opacity={0.32} />
              {sleepy ? (
                <Path path={SLEEPY_EYE} color={fur.nose} style="stroke" strokeWidth={2.2} strokeCap="round" />
              ) : (
                <Group transform={blink} origin={vec(84, -92)}>
                  <Oval x={80.5} y={-96} width={7.5} height={8.5} color={fur.nose} />
                  <Circle cx={85.6} cy={-94} r={1.5} color="white" />
                </Group>
              )}
              <Group transform={ear} origin={vec(57, -100)}>
                <Circle cx={57} cy={-106} r={8} color={fur.ear} />
                <Circle cx={58} cy={-105} r={4} color={fur.snout} />
              </Group>
              {head}
            </Group>
          </Group>
          {swimming && <Waterline clock={clock} phase={phase} water={water} pool={pool} />}
          {back}
        </Group>
      </Group>
      {sleepy && <Zzz clock={clock} phase={phase} flip={flip} />}
    </Group>
  )
}

function Leg({ x, far = false }: { x: number; far?: boolean }) {
  return (
    <>
      <RoundedRect x={x} y={-32} width={15} height={32} r={6} color={far ? fur.far : fur.body} />
      <Oval x={x - 1} y={-6} width={17} height={7} color={fur.snout} opacity={far ? 0.8 : 0.6} />
    </>
  )
}

/** Covers the legs and belly with pond water, with ripples where fur meets water. */
function Waterline({ clock, phase, water, pool }: { clock: Clock; phase: number; water: [string, string]; pool: boolean }) {
  const prog = (offset: number) => {
    'worklet'
    return (((secs(clock, phase) * 0.35 + offset) % 1) + 1) % 1
  }
  const r1 = useDerivedValue(() => [{ scaleX: 0.75 + prog(0) * 0.5 }, { scaleY: 0.75 + prog(0) * 0.5 }])
  const r2 = useDerivedValue(() => [{ scaleX: 0.75 + prog(0.5) * 0.5 }, { scaleY: 0.75 + prog(0.5) * 0.5 }])
  const fade1 = useDerivedValue(() => 0.6 * (1 - prog(0)))
  const fade2 = useDerivedValue(() => 0.6 * (1 - prog(0.5)))
  return (
    <>
      {pool ? (
        <Oval x={-125} y={-52} width={270} height={70}>
          <LinearGradient start={vec(0, -52)} end={vec(0, 18)} colors={water} />
        </Oval>
      ) : (
        <Rect x={-150} y={-48} width={330} height={70}>
          <LinearGradient start={vec(0, -48)} end={vec(0, 22)} colors={water} />
        </Rect>
      )}
      <Group transform={r1} origin={vec(10, -48)}>
        <Oval x={-100} y={-55} width={220} height={14} color="white" style="stroke" strokeWidth={2} opacity={fade1} />
      </Group>
      <Group transform={r2} origin={vec(10, -48)}>
        <Oval x={-100} y={-55} width={220} height={14} color="white" style="stroke" strokeWidth={2} opacity={fade2} />
      </Group>
    </>
  )
}

function Zzz({ clock, phase, flip }: { clock: Clock; phase: number; flip: boolean }) {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <OneZ key={i} clock={clock} phase={phase} offset={i / 3} flip={flip} />
      ))}
    </>
  )
}

function OneZ({ clock, phase, offset, flip }: { clock: Clock; phase: number; offset: number; flip: boolean }) {
  const at = useDerivedValue(() => {
    const p = (((secs(clock, phase) * 0.22 + offset) % 1) + 1) % 1
    const s = 0.7 + p * 0.8
    const x = 118 + p * 26 + Math.sin(p * 6) * 4
    return [{ translateX: flip ? -x - 7 : x }, { translateY: -112 - p * 46 }, { scale: s }]
  })
  const fade = useDerivedValue(() => {
    const p = (((secs(clock, phase) * 0.22 + offset) % 1) + 1) % 1
    return Math.min(1, p * 4) * (1 - p)
  })
  return (
    <Group transform={at} opacity={fade}>
      <Path path={Z} color={fur.snout} style="stroke" strokeWidth={2} strokeJoin="round" strokeCap="round" />
    </Group>
  )
}

// ── Riders ──────────────────────────────────────────────────────────────

const DUCK_TAIL = 'M -9 -9 L -14 -13 L -8 -12 Z'
const DUCK_BEAK = 'M 11.5 -20 L 16.5 -18.2 L 11.5 -16.4 Z'

/** A duckling, about 22 units tall. */
export function Duckling({ clock, phase = 0, x = 0, y = 0 }: { clock: Clock; phase?: number; x?: number; y?: number }) {
  const sway = useDerivedValue(() => {
    const t = secs(clock, phase)
    return [{ translateX: x }, { translateY: y - Math.abs(Math.sin(t * 2.2)) * 1.2 }]
  })
  const look = useDerivedValue(() => {
    const t = secs(clock, phase)
    return [{ rotate: Math.sin(t * 1.1) * 0.12 - pulse(t, 5.3, 0.5) * 0.35 }]
  })
  return (
    <Group transform={sway}>
      <Path path={DUCK_TAIL} color="#F2BE3C" />
      <Oval x={-10} y={-14} width={20} height={13} color="#FFD45C" />
      <Oval x={-6} y={-11} width={10} height={6} color="#F2BE3C" />
      <Group transform={look} origin={vec(5, -14)}>
        <Circle cx={6} cy={-19} r={6.5} color="#FFD45C" />
        <Path path={DUCK_BEAK} color="#F08A3C" />
        <Circle cx={8.2} cy={-20.5} r={1.4} color={fur.nose} />
      </Group>
    </Group>
  )
}

const SHELL = 'M -19 -2 C -18 -21 18 -21 19 -2 Z'
const SCUTES = 'M -9 -3 L -6 -12 L 6 -12 L 9 -3 M -6 -12 L -2 -17 M 6 -12 L 2 -17'

/** A basking turtle that slowly pokes its head out and back in. */
export function Turtle({ clock, phase = 0, x = 0, y = 0 }: { clock: Clock; phase?: number; x?: number; y?: number }) {
  const peek = useDerivedValue(() => [{ translateX: -4 * pulse(secs(clock, phase), 9, 2.4) }])
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      <Oval x={-15} y={-5} width={9} height={6} color="#7BA05B" />
      <Oval x={7} y={-5} width={9} height={6} color="#7BA05B" />
      <Group transform={peek}>
        <Circle cx={21} cy={-6} r={5} color="#7BA05B" />
        <Circle cx={23} cy={-7.5} r={1.1} color={fur.nose} />
      </Group>
      <Path path={SHELL} color="#5E8B4A" />
      <Path path={SCUTES} color="#46703A" style="stroke" strokeWidth={1.6} strokeJoin="round" />
      <Path path="M -20 -2 L 20 -2" color="#46703A" style="stroke" strokeWidth={3} strokeCap="round" />
      <Path path="M -12 -12 C -8 -16 -3 -17 0 -17" color="#9CC47F" style="stroke" strokeWidth={2} strokeCap="round" opacity={0.6} />
    </Group>
  )
}

const EGRET_BODY = 'M -16 -18 C -14 -28 2 -30 8 -22 C 12 -16 6 -10 -4 -11 C -10 -11 -16 -13 -16 -18 Z'
const EGRET_WING = 'M -12 -18 C -6 -23 0 -22 4 -18'
const EGRET_NECK = 'M 5 -22 C 8 -32 4 -38 9 -44'
const EGRET_BEAK = 'M 14 -46.5 L 25 -44.5 L 14 -42.5 Z'

/** A little egret that pecks ticks off whoever it stands on (cleaning mutualism). */
export function Egret({ clock, phase = 0, x = 0, y = 0 }: { clock: Clock; phase?: number; x?: number; y?: number }) {
  const peck = useDerivedValue(() => {
    const t = secs(clock, phase)
    return [{ rotate: pulse(t, 2.6, 0.55) * 1.05 + Math.sin(t * 0.7) * 0.05 }]
  })
  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { scale: 0.95 }]}>
      <Path path="M -3 0 L -2 -12 M 3 0 L 2 -12" color="#3D3D3A" style="stroke" strokeWidth={1.8} strokeCap="round" />
      <Path path={EGRET_BODY} color="#F7F7F0" />
      <Path path={EGRET_WING} color="#D9D9CF" style="stroke" strokeWidth={1.6} strokeCap="round" />
      <Group transform={peck} origin={vec(6, -22)}>
        <Path path={EGRET_NECK} color="#F7F7F0" style="stroke" strokeWidth={4.5} strokeCap="round" />
        <Circle cx={11} cy={-45} r={4.8} color="#F7F7F0" />
        <Path path={EGRET_BEAK} color="#F2C14E" />
        <Circle cx={12.5} cy={-46.5} r={1.1} color={fur.nose} />
      </Group>
    </Group>
  )
}
