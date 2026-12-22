// The turn-based board: glass jugs on a pantry shelf (Measuring), or a flight of canal locks up a
// hill (Canal Locks). Skia draws the scene and the water, which eases to each new level; plain
// views on top carry the numbers and the tap targets.
import {
  BlurMask,
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  Line,
  LinearGradient,
  Path,
  Rect,
  RoundedRect,
  Skia,
  useClock,
  vec,
} from '@shopify/react-native-skia'
import { useEffect, useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { surface, vesselById, type VesselLevel, type VesselMove, type VesselState } from 'src/common/core/capacity'
import { colors, VESSEL_LOOK, WATER, type VesselLook } from 'src/theme'
import { Wheel } from './Board'

export type Flash = { move: VesselMove; n: number } | null

interface Box {
  id: string
  x: number
  w: number
  /** Pixel y of the floor, and of the brim. */
  floorY: number
  topY: number
}
interface ValveSpot {
  id: string
  x1: number
  x2: number
  y: number
  wx: number
}
interface Layout {
  boxes: Record<string, Box>
  valves: ValveSpot[]
  u: number
  yOf: (h: number) => number
  /** Locks: the hill's outline; jugs: the shelf top. */
  ground: string
  shelfY: number
  tapY: number
  drainY: number
  rulerTop: number
  wheelR: number
}

const EASE = { duration: 650, easing: Easing.inOut(Easing.quad) }

function layoutJugs(lv: VesselLevel, W: number, H: number): Layout {
  const jugs = lv.vessels
  const maxCap = Math.max(...jugs.map((j) => j.cap))
  const topPad = lv.tap ? 112 : 70
  const botPad = lv.drain ? 78 : 54
  const u = Math.min((H - topPad - botPad) / maxCap, 44)
  const shelfY = H - botPad
  const slot = W / jugs.length
  const w = Math.min(slot * 0.62, 96)
  const boxes: Record<string, Box> = {}
  jugs.forEach((j, i) => {
    const cx = slot * (i + 0.5)
    boxes[j.id] = { id: j.id, x: cx - w / 2, w, floorY: shelfY, topY: shelfY - j.cap * u }
  })
  return { boxes, valves: [], u, yOf: (h) => shelfY - h * u, ground: '', shelfY, tapY: 34, drainY: H - 20, rulerTop: 0, wheelR: 0 }
}

function layoutLocks(lv: VesselLevel, W: number, H: number): Layout {
  const chambers = lv.vessels.filter((v) => v.kind === 'chamber')
  const basinAt = new Map(lv.vessels.filter((v) => v.kind === 'basin').map((b) => [b.x, b]))
  // Columns, in widths of one chamber: a margin for the ruler, then chamber, [gap, basin], gap, ...
  const G = 0.55
  const B = 0.62
  const LEAD = 0.55
  type Col = { kind: 'chamber' | 'basin' | 'gap'; id?: string; w: number }
  const cols: Col[] = [{ kind: 'gap', w: LEAD }]
  chambers.forEach((c, i) => {
    cols.push({ kind: 'chamber', id: c.id, w: 1 })
    const b = basinAt.get(i)
    if (b) cols.push({ kind: 'gap', w: G }, { kind: 'basin', id: b.id, w: B })
    if (i < chambers.length - 1) cols.push({ kind: 'gap', w: G })
  })
  cols.push({ kind: 'gap', w: 0.25 })
  const total = cols.reduce((s, c) => s + c.w, 0)
  const cw = W / total
  const top = Math.max(...lv.vessels.map((v) => v.floor + v.cap))
  const u = Math.min((H - 64) / (top + 2.2), cw * 1.15)
  const baseY = H - 34
  const yOf = (h: number) => baseY - h * u
  const boxes: Record<string, Box> = {}
  const gapX: number[] = []
  let x = 0
  for (const c of cols) {
    const w = c.w * cw
    if (c.id) {
      const v = vesselById(lv, c.id)
      boxes[c.id] = { id: c.id, x, w, floorY: yOf(v.floor), topY: yOf(v.floor + v.cap) }
    } else gapX.push(x + w / 2)
    x += w
  }
  const wheelR = Math.max(11, Math.min(G * cw * 0.5, u * 0.42, 19))
  const valves: ValveSpot[] = lv.valves.map((vl) => {
    const A = vesselById(lv, vl.a)
    const Bv = vesselById(lv, vl.b)
    const [l, r] = boxes[vl.a].x < boxes[vl.b].x ? [boxes[vl.a], boxes[vl.b]] : [boxes[vl.b], boxes[vl.a]]
    const x1 = l.x + l.w
    const x2 = r.x
    // The wheel sits in the gap right next to the far end, so a basin between two locks doesn't hide it.
    const wx = gapX.filter((g) => g > x1 && g < x2).pop() ?? (x1 + x2) / 2
    return { id: vl.id, x1, x2, y: yOf(Math.max(A.floor, Bv.floor) + 0.3), wx }
  })
  // The hill: each lock stands on ground at its floor; gaps sit at the lower of their neighbours.
  const pts: string[] = [`M 0 ${H}`]
  let gx = 0
  const ch = chambers.map((c) => boxes[c.id])
  for (const c of cols) {
    const w = c.w * cw
    let h: number
    if (c.kind === 'chamber') h = vesselById(lv, c.id!).floor
    else {
      const left = [...ch].reverse().find((b) => b.x + b.w <= gx + 0.5)
      const right = ch.find((b) => b.x >= gx + w - 0.5)
      const fl = (b?: Box) => (b ? vesselById(lv, b.id).floor : Infinity)
      h = Math.min(fl(left), fl(right))
      if (!isFinite(h)) h = 0
    }
    pts.push(`L ${gx} ${yOf(h)} L ${gx + w} ${yOf(h)}`)
    gx += w
  }
  pts.push(`L ${W} ${H} Z`)
  return { boxes, valves, u, yOf, ground: pts.join(' '), shelfY: baseY, tapY: 0, drainY: 0, rulerTop: top + 1, wheelR }
}

interface Props {
  level: VesselLevel
  state: VesselState
  width: number
  height: number
  selected: string | null
  hint: VesselMove | null
  flash: Flash
  boatTargets: string[]
  onVessel: (id: string) => void
  onValve: (id: string) => void
}

export function VesselBoard({ level, state, width: W, height: H, selected, hint, flash, boatTargets, onVessel, onValve }: Props) {
  const look = VESSEL_LOOK[level.chapter]
  const locks = level.chapter === 5
  const L = useMemo(() => (locks ? layoutLocks(level, W, H) : layoutJugs(level, W, H)), [level, W, H, locks])
  const clock = useClock()
  const goal = level.goal.kind === 'amounts' ? level.goal.amounts : {}
  const goalChamber = level.goal.kind === 'boat' ? level.goal.to : null
  const valveFlash = flash?.move.kind === 'valve' ? flash.move.id : null
  const hintIds = hint ? hintTargets(hint, level) : []

  return (
    <View style={{ width: W, height: H, borderRadius: 22, overflow: 'hidden' }}>
      <Canvas style={{ width: W, height: H }}>
        <Rect x={0} y={0} width={W} height={H}>
          <LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={look.sky} />
        </Rect>
        {locks ? <LockScene level={level} L={L} W={W} H={H} look={look} clock={clock} /> : <Shelf level={level} L={L} W={W} H={H} look={look} />}

        {/* Valve pipes run behind the tanks; the water in one shows briefly when it's opened. */}
        {L.valves.map((v) => (
          <ValvePipe key={v.id} v={v} u={L.u} look={look} active={valveFlash === v.id} n={flash?.n ?? 0} />
        ))}

        {level.vessels.map((v) => {
          const b = L.boxes[v.id]
          return locks ? (
            <LockTank key={v.id} b={b} u={L.u} amount={state.amounts[v.id]} cap={v.cap} basin={v.kind === 'basin'} look={look} clock={clock} />
          ) : (
            <Jug key={v.id} b={b} u={L.u} amount={state.amounts[v.id]} cap={v.cap} goal={goal[v.id]} lifted={selected === v.id} look={look} clock={clock} />
          )
        })}

        {L.valves.map((v) => (
          <Wheel key={v.id} cx={v.wx} cy={v.y} r={L.wheelR} open={valveFlash === v.id} />
        ))}

        {locks && state.boat && <Boat L={L} level={level} state={state} />}
        {flash && !locks && <PourStream key={flash.n} move={flash.move} L={L} level={level} state={state} />}
      </Canvas>

      {/* Numbers and taps. */}
      {locks &&
        Array.from({ length: L.rulerTop + 1 }, (_, h) => (
          <Text key={h} style={[styles.ruler, { top: L.yOf(h) - 8, color: look.muted }]}>
            {h}
          </Text>
        ))}
      {level.vessels.map((v) => {
        const b = L.boxes[v.id]
        const amt = state.amounts[v.id]
        const sel = selected === v.id
        const canBoat = boatTargets.includes(v.id)
        const fs = Math.max(13, Math.min(20, b.w * 0.3))
        return (
          <View key={v.id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <Pressable
              onPress={() => onVessel(v.id)}
              style={{ position: 'absolute', left: b.x - 4, width: b.w + 8, top: locks ? b.topY - L.u * 1.6 : 40, height: (locks ? b.floorY + L.u * 1.6 : H - 30) - (locks ? b.topY - L.u * 1.6 : 40) }}
            />
            {locks ? (
              <Text pointerEvents="none" style={[styles.amt, { left: b.x, width: b.w, top: b.floorY - Math.max(amt, 0.9) * L.u * 0.5 - fs * 0.65, fontSize: fs, color: amt > 0 ? '#FFFFFF' : look.muted }]}>
                {amt}
              </Text>
            ) : (
              <>
                <View pointerEvents="none" style={[styles.pill, { left: b.x + b.w / 2 - 30, top: b.topY - (sel ? 50 : 40), borderColor: sel ? look.accent : '#FFFFFFAA', backgroundColor: sel ? look.accent : '#FFFFFFE6' }]}>
                  <Text style={[styles.pillText, { color: sel ? '#FFF' : look.text }]}>{amt}</Text>
                </View>
                <Text pointerEvents="none" style={[styles.name, { left: b.x - 10, width: b.w + 20, top: L.shelfY + 8, color: '#FFFFFF' }]}>
                  {v.name}
                </Text>
                {goal[v.id] !== undefined && (
                  <View pointerEvents="none" style={[styles.goal, { left: b.x + b.w + 2, top: L.yOf(goal[v.id]) - 12, backgroundColor: amt === goal[v.id] ? colors.good : colors.gold }]}>
                    <Text style={styles.goalText}>{amt === goal[v.id] ? '✓' : '🎯'}{goal[v.id]}</Text>
                  </View>
                )}
              </>
            )}
            {locks && v.kind === 'basin' && (
              <Text pointerEvents="none" style={[styles.tag, { left: b.x - 12, width: b.w + 24, top: b.topY - 20, color: look.muted }]}>
                pond
              </Text>
            )}
            {canBoat && (
              <Pulse style={{ position: 'absolute', left: b.x + b.w / 2 - 26, top: b.topY - L.u * 1.5 - 8 }}>
                <Pressable onPress={() => onVessel(v.id)} style={[styles.go, { backgroundColor: look.accent }]}>
                  <Text style={styles.goText}>⛵›</Text>
                </Pressable>
              </Pulse>
            )}
            {goalChamber === v.id && state.boat !== v.id && !canBoat && (
              <Text pointerEvents="none" style={[styles.flag, { left: b.x + b.w / 2 - 16, top: b.topY - L.u * 1.4 - 10 }]}>
                🏁
              </Text>
            )}
            {hintIds.includes(v.id) && <Ring x={b.x + b.w / 2} y={(b.topY + b.floorY) / 2} r={Math.max(b.w, b.floorY - b.topY) / 2 + 8} />}
          </View>
        )
      })}
      {L.valves.map((v) => (
        <View key={v.id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Pressable onPress={() => onValve(v.id)} hitSlop={4} style={{ position: 'absolute', left: v.wx - 22, top: v.y - 22, width: 44, height: 44, borderRadius: 22 }} />
          {hintIds.includes(v.id) && <Ring x={v.wx} y={v.y} r={L.wheelR + 10} />}
        </View>
      ))}
      {!locks && level.tap && (
        <Text pointerEvents="none" style={[styles.tapLabel, { top: L.tapY - 14, color: look.text }]}>
          🚰
        </Text>
      )}
    </View>
  )
}

function hintTargets(m: VesselMove, lv: VesselLevel): string[] {
  switch (m.kind) {
    case 'pour':
      return [m.from, m.to]
    case 'fill':
      return [m.to]
    case 'empty':
      return [m.from]
    case 'valve':
    case 'pump':
      return [m.id]
    case 'boat':
      return lv.goal.kind === 'boat' ? [m.to] : []
  }
}

/** Pantry: a wooden shelf, the tap pipe above with a spout over each jug, and the drain below. */
function Shelf({ level, L, W, H, look }: { level: VesselLevel; L: Layout; W: number; H: number; look: VesselLook }) {
  return (
    <Group>
      {/* Tiles behind. */}
      {Array.from({ length: Math.ceil(W / 34) }, (_, i) => (
        <Line key={i} p1={vec(i * 34, 0)} p2={vec(i * 34, L.shelfY)} color="#00000008" strokeWidth={1} />
      ))}
      <Rect x={0} y={L.shelfY} width={W} height={H - L.shelfY}>
        <LinearGradient start={vec(0, L.shelfY)} end={vec(0, H)} colors={look.ground} />
      </Rect>
      <Rect x={0} y={L.shelfY} width={W} height={4} color="#FFFFFF" opacity={0.25} />
      {level.tap && (
        <Group>
          <RoundedRect x={44} y={L.tapY - 8} width={W - 60} height={16} r={8} color="#8A9AA8" />
          <RoundedRect x={44} y={L.tapY - 6} width={W - 60} height={5} r={3} color="#FFFFFF" opacity={0.45} />
          {level.vessels.map((v) => {
            const b = L.boxes[v.id]
            const cx = b.x + b.w / 2
            return (
              <Group key={v.id}>
                <RoundedRect x={cx - 6} y={L.tapY} width={12} height={22} r={4} color="#76879A" />
                <RoundedRect x={cx - 9} y={L.tapY + 18} width={18} height={7} r={3} color="#5C6C7D" />
              </Group>
            )
          })}
        </Group>
      )}
      {level.drain && (
        <Group>
          <RoundedRect x={20} y={L.drainY - 7} width={W - 40} height={14} r={7} color="#2D2018" />
          {Array.from({ length: Math.floor((W - 48) / 14) }, (_, i) => (
            <Line key={i} p1={vec(28 + i * 14, L.drainY - 5)} p2={vec(28 + i * 14, L.drainY + 5)} color="#7C6A5A" strokeWidth={3} />
          ))}
        </Group>
      )}
    </Group>
  )
}

/** Canal: the stepped hill, a little sun, and faint lines at every unit of height. */
function LockScene({ level, L, W, H, look, clock }: { level: VesselLevel; L: Layout; W: number; H: number; look: VesselLook; clock: SharedValue<number> }) {
  const ground = useMemo(() => Skia.Path.MakeFromSVGString(L.ground)!, [L.ground])
  const cloudX = useDerivedValue(() => [{ translateX: ((clock.value / 120) % (W + 160)) - 120 }])
  return (
    <Group>
      <Circle cx={W - 46} cy={42} r={22} color="#FFE07A">
        <BlurMask blur={8} style="solid" />
      </Circle>
      <Group transform={cloudX}>
        <Circle cx={30} cy={56} r={14} color="#FFFFFF" opacity={0.8} />
        <Circle cx={50} cy={50} r={18} color="#FFFFFF" opacity={0.8} />
        <Circle cx={72} cy={58} r={12} color="#FFFFFF" opacity={0.8} />
      </Group>
      {Array.from({ length: L.rulerTop + 1 }, (_, h) => (
        <Line key={h} p1={vec(22, L.yOf(h))} p2={vec(W, L.yOf(h))} color="#1C352022" strokeWidth={1}>
          <DashPathEffect intervals={[4, 6]} />
        </Line>
      ))}
      {/* Stone footings under the ponds, so a raised pond stands on something. */}
      {level.vessels
        .filter((v) => v.kind === 'basin')
        .map((v) => {
          const b = L.boxes[v.id]
          return <Rect key={v.id} x={b.x + b.w * 0.18} y={b.floorY} width={b.w * 0.64} height={H - b.floorY} color={look.wallDark} />
        })}
      <Path path={ground}>
        <LinearGradient start={vec(0, L.yOf(L.rulerTop))} end={vec(0, H)} colors={look.ground} />
      </Path>
      <Path path={ground} color="#2F6B2A" style="stroke" strokeWidth={3} />
    </Group>
  )
}

function ValvePipe({ v, u, look, active, n }: { v: ValveSpot; u: number; look: VesselLook; active: boolean; n: number }) {
  const t = Math.max(7, u * 0.3)
  const glow = useSharedValue(0)
  useEffect(() => {
    if (active) glow.value = withSequence(withTiming(1, { duration: 150 }), withTiming(1, { duration: 450 }), withTiming(0, { duration: 400 }))
  }, [active, n, glow])
  return (
    <Group>
      <RoundedRect x={v.x1 - 4} y={v.y - t / 2 - 2} width={v.x2 - v.x1 + 8} height={t + 4} r={t / 2} color={look.wallDark} />
      <RoundedRect x={v.x1 - 4} y={v.y - t / 2} width={v.x2 - v.x1 + 8} height={t} r={t / 2} color="#8F98A0" />
      <RoundedRect x={v.x1 - 4} y={v.y - t / 2} width={v.x2 - v.x1 + 8} height={t} r={t / 2} color={WATER.mid} opacity={glow} />
      <RoundedRect x={v.x1 - 4} y={v.y - t / 2 + 1} width={v.x2 - v.x1 + 8} height={t * 0.3} r={t / 4} color="#FFFFFF" opacity={0.35} />
    </Group>
  )
}

/** Water in a tank, easing to its new amount, with a gentle wave on top. */
function useWater(amount: number, x: number, w: number, floorY: number, u: number, clock: SharedValue<number>, inset = 0) {
  const a = useSharedValue(amount)
  useEffect(() => {
    a.value = withTiming(amount, EASE)
  }, [amount, a])
  const path = useDerivedValue(() => {
    const p = Skia.PathBuilder.Make()
    if (a.value <= 0.01) return p.build()
    const t = clock.value / 1000
    const surf = floorY - a.value * u
    const amp = Math.min(1.6, a.value * u * 0.1)
    p.moveTo(x + inset, floorY)
    for (let i = 0; i <= 12; i++) p.lineTo(x + inset + ((w - 2 * inset) * i) / 12, Math.min(floorY, surf + Math.sin(t * 2.6 + i * 0.8) * amp))
    p.lineTo(x + w - inset, floorY)
    p.close()
    return p.build()
  })
  return { a, path }
}

function Jug({ b, u, amount, cap, goal, lifted, look, clock }: { b: Box; u: number; amount: number; cap: number; goal?: number; lifted: boolean; look: VesselLook; clock: SharedValue<number> }) {
  const lift = useSharedValue(0)
  useEffect(() => {
    lift.value = withTiming(lifted ? -10 : 0, { duration: 180 })
  }, [lifted, lift])
  const transform = useDerivedValue(() => [{ translateY: lift.value }])
  const { path } = useWater(amount, b.x, b.w, b.floorY - 3, u, clock, 3)
  const h = b.floorY - b.topY
  const shape = useMemo(() => {
    const p = Skia.PathBuilder.Make()
    p.addRRect(Skia.RRectXY(Skia.XYWHRect(b.x, b.topY, b.w, h), 10, 10))
    return p.build()
  }, [b.x, b.topY, b.w, h])
  const met = goal !== undefined && amount === goal
  return (
    <Group transform={transform}>
      <Group transform={[{ translateX: 4 }, { translateY: 6 }]}>
        <Path path={shape} color="#00000030">
          <BlurMask blur={6} style="normal" />
        </Path>
      </Group>
      <Path path={shape}>
        <LinearGradient start={vec(b.x, 0)} end={vec(b.x + b.w, 0)} colors={['#FFFFFFAA', '#FFFFFF55', '#E6F2FA77']} />
      </Path>
      <Group clip={shape}>
        <Path path={path} opacity={0.94}>
          <LinearGradient start={vec(0, b.topY)} end={vec(0, b.floorY)} colors={[WATER.light, WATER.deep]} />
        </Path>
        {/* A tick at every unit. */}
        {Array.from({ length: cap - 1 }, (_, i) => {
          const y = b.floorY - (i + 1) * u
          return <Line key={i} p1={vec(b.x + b.w - (i % 5 === 4 ? 16 : 9), y)} p2={vec(b.x + b.w, y)} color={look.wallDark} strokeWidth={1.5} opacity={0.75} />
        })}
        <Rect x={b.x + 7} y={b.topY + 6} width={6} height={h - 12} color="#FFFFFF" opacity={0.5} />
      </Group>
      {goal !== undefined && (
        <Line p1={vec(b.x - 4, b.floorY - goal * u)} p2={vec(b.x + b.w + 4, b.floorY - goal * u)} color={met ? colors.good : colors.gold} strokeWidth={met ? 4 : 3}>
          {met ? <BlurMask blur={2} style="solid" /> : <DashPathEffect intervals={[7, 5]} />}
        </Line>
      )}
      <Path path={shape} color={lifted ? look.accent : look.wallDark} style="stroke" strokeWidth={lifted ? 4 : 2.5} />
      <RoundedRect x={b.x - 3} y={b.topY - 3} width={b.w + 6} height={7} r={3.5} color={lifted ? look.accent : look.wallDark} />
    </Group>
  )
}

function LockTank({ b, u, amount, cap, basin, look, clock }: { b: Box; u: number; amount: number; cap: number; basin: boolean; look: VesselLook; clock: SharedValue<number> }) {
  const wall = Math.max(4, b.w * 0.09)
  const { path } = useWater(amount, b.x + wall, b.w - 2 * wall, b.floorY, u, clock)
  return (
    <Group>
      <Rect x={b.x} y={b.topY} width={b.w} height={b.floorY - b.topY} color={basin ? '#D9EEF5' : '#E7E1D4'} opacity={0.9} />
      <Path path={path} opacity={0.95}>
        <LinearGradient start={vec(0, b.topY)} end={vec(0, b.floorY)} colors={[WATER.light, WATER.deep]} />
      </Path>
      {Array.from({ length: cap - 1 }, (_, i) => (
        <Line key={i} p1={vec(b.x + wall, b.floorY - (i + 1) * u)} p2={vec(b.x + wall + 6, b.floorY - (i + 1) * u)} color={look.wallDark} strokeWidth={1.5} opacity={0.6} />
      ))}
      <Rect x={b.x} y={b.topY} width={wall} height={b.floorY - b.topY + wall} color={look.wall} />
      <Rect x={b.x + b.w - wall} y={b.topY} width={wall} height={b.floorY - b.topY + wall} color={look.wall} />
      <Rect x={b.x} y={b.floorY} width={b.w} height={wall} color={look.wall} />
      <Rect x={b.x - 2} y={b.topY - 3} width={wall + 4} height={5} color={look.wallDark} />
      <Rect x={b.x + b.w - wall - 2} y={b.topY - 3} width={wall + 4} height={5} color={look.wallDark} />
      <Rect x={b.x} y={b.topY} width={b.w} height={b.floorY - b.topY + wall} color={look.wallDark} style="stroke" strokeWidth={1.5} />
    </Group>
  )
}

function Boat({ L, level, state }: { L: Layout; level: VesselLevel; state: VesselState }) {
  const b = L.boxes[state.boat!]
  const cx = b.x + b.w / 2
  const sy = L.yOf(surface(level, state, state.boat!))
  const x = useSharedValue(cx)
  const y = useSharedValue(sy)
  useEffect(() => {
    x.value = withTiming(cx, { duration: 700, easing: Easing.inOut(Easing.cubic) })
    y.value = withTiming(sy, EASE)
  }, [cx, sy, x, y])
  const transform = useDerivedValue(() => [{ translateX: x.value }, { translateY: y.value }])
  const hw = Math.min(b.w * 0.42, 30)
  const hh = Math.max(8, L.u * 0.38)
  const hull = useMemo(() => Skia.Path.MakeFromSVGString(`M ${-hw} ${-hh * 0.75} L ${hw} ${-hh * 0.75} L ${hw * 0.7} ${hh * 0.25} L ${-hw * 0.7} ${hh * 0.25} Z`)!, [hw, hh])
  const flag = useMemo(() => Skia.Path.MakeFromSVGString(`M ${hw * 0.25} ${-hh * 2.6} L ${hw * 0.8} ${-hh * 2.35} L ${hw * 0.25} ${-hh * 2.1} Z`)!, [hw, hh])
  return (
    <Group transform={transform}>
      <Path path={hull} color="#B8432F" />
      <Rect x={-hw} y={-hh * 0.75} width={hw * 2} height={hh * 0.22} color="#F4E6C8" />
      <RoundedRect x={-hw * 0.45} y={-hh * 1.7} width={hw * 0.9} height={hh * 0.95} r={3} color="#F4E6C8" />
      <Rect x={-hw * 0.3} y={-hh * 1.5} width={hw * 0.22} height={hh * 0.4} color="#6FB6E0" />
      <Rect x={hw * 0.08} y={-hh * 1.5} width={hw * 0.22} height={hh * 0.4} color="#6FB6E0" />
      <Line p1={vec(hw * 0.25, -hh * 1.7)} p2={vec(hw * 0.25, -hh * 2.6)} color="#5B4636" strokeWidth={2} />
      <Path path={flag} color={colors.gold} />
    </Group>
  )
}

/** A short arc of water for a pour, a fill from the tap, or an emptying into the drain. */
function PourStream({ move, L, level }: { move: VesselMove; L: Layout; level: VesselLevel; state: VesselState }) {
  const op = useSharedValue(1)
  useEffect(() => {
    op.value = withSequence(withTiming(1, { duration: 380 }), withTiming(0, { duration: 320 }))
  }, [op])
  const d = useMemo(() => {
    const c = (id: string) => L.boxes[id].x + L.boxes[id].w / 2
    if (move.kind === 'pour') {
      const a = L.boxes[move.from]
      const b = L.boxes[move.to]
      const right = b.x > a.x
      const sx = right ? a.x + a.w : a.x
      const tx = c(move.to)
      const peak = Math.min(a.topY, b.topY) - 40
      return `M ${sx} ${a.topY + 4} Q ${(sx + tx) / 2} ${peak} ${tx} ${b.topY + 10} L ${tx} ${b.floorY - 6}`
    }
    if (move.kind === 'fill') return `M ${c(move.to)} ${L.tapY + 24} L ${c(move.to)} ${L.boxes[move.to].floorY - 6}`
    if (move.kind === 'empty') {
      const b = L.boxes[move.from]
      return `M ${b.x + b.w / 2} ${b.floorY - 4} L ${b.x + b.w / 2} ${L.drainY}`
    }
    return ''
  }, [move, L])
  const path = useMemo(() => Skia.Path.MakeFromSVGString(d || 'M 0 0'), [d])
  if (!d || !path || !level) return null
  return (
    <Group opacity={op}>
      <Path path={path} color={WATER.mid} style="stroke" strokeWidth={7} strokeCap="round" />
      <Path path={path} color={WATER.light} style="stroke" strokeWidth={2.5} strokeCap="round" />
    </Group>
  )
}

function Pulse({ children, style }: { children: React.ReactNode; style: object }) {
  const s = useSharedValue(1)
  useEffect(() => {
    s.value = withRepeat(withSequence(withTiming(1.12, { duration: 450 }), withTiming(1, { duration: 450 })), -1, true)
  }, [s])
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  return <Animated.View style={[style, anim]}>{children}</Animated.View>
}

function Ring({ x, y, r }: { x: number; y: number; r: number }) {
  const s = useSharedValue(0.9)
  useEffect(() => {
    s.value = withRepeat(withSequence(withTiming(1.1, { duration: 500 }), withTiming(0.9, { duration: 500 })), -1, true)
  }, [s])
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 4, borderColor: colors.gold }, anim]} />
}

const styles = StyleSheet.create({
  ruler: { position: 'absolute', left: 4, width: 18, textAlign: 'center', fontSize: 12, fontWeight: '800' },
  amt: { position: 'absolute', textAlign: 'center', fontWeight: '900', textShadowColor: '#0B3A5E', textShadowRadius: 3 },
  pill: { position: 'absolute', width: 60, paddingVertical: 4, borderRadius: 14, borderWidth: 2, alignItems: 'center' },
  pillText: { fontSize: 20, fontWeight: '900' },
  name: { position: 'absolute', textAlign: 'center', fontSize: 17, fontWeight: '900', textShadowColor: '#0006', textShadowRadius: 3 },
  goal: { position: 'absolute', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 9 },
  goalText: { color: '#FFF', fontWeight: '900', fontSize: 13 },
  tag: { position: 'absolute', textAlign: 'center', fontSize: 12, fontWeight: '800' },
  go: { width: 52, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFF' },
  goText: { color: '#FFF', fontSize: 20, fontWeight: '900' },
  flag: { position: 'absolute', fontSize: 26 },
  tapLabel: { position: 'absolute', left: 10, fontSize: 26 },
})
