// The pipe network, drawn with Skia, with plain views on top for labels and taps.
// Pipes are drawn in order as shaded tubes with a dark outline, so where two cross the later one
// passes over the earlier: they cross, they don't join. Water shows inside a pipe while it flows.
import {
  BlurMask,
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  RoundedRect,
  Skia,
  useClock,
  vec,
} from '@shopify/react-native-skia'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import {
  distToPipe,
  inPipes,
  nodeById,
  outPipes,
  pipePoints,
  pointAlong,
  type BucketNode,
  type Level,
  type Node,
  type Pipe,
  type SimState,
  type TankNode,
} from 'src/common/core/capacity'
import { CHAPTER_LOOK, colors, WATER, type ChapterLook } from 'src/theme'

type P = [number, number]

/** A polyline with its corners rounded off, as an SVG path. */
function roundedPath(pts: P[], r: number) {
  if (pts.length < 2) return ''
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]
    const [cx, cy] = pts[i]
    const [nx, ny] = pts[i + 1]
    const l1 = Math.hypot(cx - px, cy - py)
    const l2 = Math.hypot(nx - cx, ny - cy)
    const k = Math.min(r, l1 / 2, l2 / 2)
    const a = [cx - ((cx - px) / l1) * k, cy - ((cy - py) / l1) * k]
    const b = [cx + ((nx - cx) / l2) * k, cy + ((ny - cy) / l2) * k]
    d += ` L ${a[0].toFixed(1)} ${a[1].toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`
  }
  const e = pts[pts.length - 1]
  return `${d} L ${e[0].toFixed(1)} ${e[1].toFixed(1)}`
}

/** The point `d` along a polyline (same units as the points). */
function pointAtDist(pts: P[], d: number): P {
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    if (d <= l || i === pts.length - 2) {
      const u = l ? Math.min(1, d / l) : 0
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]
    }
    d -= l
  }
  return pts[0]
}

const fmt = (v: number) => {
  const r = Math.round(v * 4) / 4
  const whole = Math.floor(r)
  const frac = r - whole
  return frac === 0 ? `${whole}` : `${whole ? whole : ''}${frac === 0.25 ? '¼' : frac === 0.5 ? '½' : '¾'}`
}
export const amount = fmt

const shareText = (f: number) => (f === 1 ? 'ALL' : f === 0 ? 'OFF' : ({ 0.25: '¼', 0.5: '½', 0.75: '¾' } as Record<number, string>)[f] ?? `${Math.round(f * 100)}%`)

export const BUCKET_H = 1.3
export const boardHeight = (width: number) => (width / 6.4) * 10.6

interface Props {
  level: Level
  sim: SimState
  width: number
  labels: Record<string, string>
  /** Can this control (or clog) be tapped right now? */
  canTap: (id: string) => boolean
  onTap: (id: string) => void
  onClear: (pipeId: string) => void
  hintId?: string
  running: boolean
}

export function Board({ level, sim, width, labels, canTap, onTap, onClear, hintId, running }: Props) {
  const u = width / 6.4
  const height = boardHeight(width)
  const X = (x: number) => (x + 0.2) * u
  const Y = (y: number) => (y + 0.1) * u
  const look = CHAPTER_LOOK[level.chapter]
  const [picked, setPicked] = useState<string | null>(null)
  const clock = useClock()
  const fs = (k: number) => Math.max(11, k * u)

  const pipes = useMemo(
    () =>
      level.pipes.map((p) => {
        const pts = pipePoints(level, p) as P[]
        const px = pts.map(([x, y]) => [X(x), Y(y)] as P)
        return { p, pts, px, d: roundedPath(px, 0.38 * u), w: (p.cap < 6 ? 0.16 : 0.27) * u }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [level, u],
  )
  const initial = useMemo(() => Object.fromEntries(level.nodes.map((n) => [n.id, n.kind === 'source' ? n.supply : 0])), [level])

  const longPress = (x: number, y: number) => {
    const bx = x / u - 0.2
    const by = y / u - 0.1
    let best: { id: string; d: number } | null = null
    for (const { p, pts } of pipes) {
      const d = distToPipe(pts, bx, by)
      if (d < 0.45 && (!best || d < best.d)) best = { id: p.id, d }
    }
    setPicked(best?.id ?? null)
  }
  const pickedPipe = picked ? level.pipes.find((p) => p.id === picked) : undefined
  const inflow = (id: string) => inPipes(level, id).reduce((s, p) => s + (sim.burst.includes(p.id) ? 0 : (sim.flow[p.id] ?? 0)), 0)

  return (
    <View style={{ width, height, borderRadius: 22, overflow: 'hidden' }}>
      <Canvas style={{ width, height, position: 'absolute' }}>
        <Backdrop look={look} width={width} height={height} u={u} chapter={level.chapter} />

        {/* Pipes: shadow, outline, body, shine, water inside, couplings. */}
        {pipes.map(({ p, d, w, px }) => {
          const burst = sim.burst.includes(p.id)
          const flowing = (sim.flow[p.id] ?? 0) > 0 && !burst
          const from = nodeById(level, p.from)
          return (
            <Group key={p.id}>
              {picked === p.id && (
                <Path path={d} style="stroke" strokeWidth={w + 0.34 * u} strokeCap="round" strokeJoin="round" color={colors.gold}>
                  <BlurMask blur={6} style="solid" />
                </Path>
              )}
              <Group transform={[{ translateX: 0.05 * u }, { translateY: 0.09 * u }]}>
                <Path path={d} style="stroke" strokeWidth={w + 0.06 * u} strokeCap="round" strokeJoin="round" color={look.dark ? '#00000088' : '#00000033'}>
                  <BlurMask blur={4} style="normal" />
                </Path>
              </Group>
              <Path path={d} style="stroke" strokeWidth={w + 0.08 * u} strokeCap="round" strokeJoin="round" color={look.pipe.dark} />
              <Path path={d} style="stroke" strokeWidth={w} strokeCap="round" strokeJoin="round" color={burst ? '#C0392B' : look.pipe.body} />
              <Group transform={[{ translateX: -w * 0.2 }, { translateY: -w * 0.2 }]}>
                <Path path={d} style="stroke" strokeWidth={w * 0.22} strokeCap="round" strokeJoin="round" color={look.pipe.shine} opacity={0.75} />
              </Group>
              {flowing && <WaterIn d={d} w={w} u={u} clock={clock} rate={sim.flow[p.id] ?? 0} />}
              {from.kind !== 'join' && <Coupling pts={px} at={0.42 * u} w={w} look={look} />}
              <Coupling pts={px.slice().reverse()} at={nodeById(level, p.to).kind === 'bucket' ? 0.18 * u : 0.42 * u} w={w} look={look} />
            </Group>
          )
        })}

        {level.nodes.map((n) => {
          const cx = X(n.x)
          const cy = Y(n.y)
          switch (n.kind) {
            case 'source':
              return <SourceTank key={n.id} cx={cx} cy={cy} u={u} left={sim.supply[n.id] / (initial[n.id] || 1)} clock={clock} />
            case 'join':
              return (
                <Group key={n.id}>
                  <Circle cx={cx} cy={cy} r={0.24 * u} color={look.pipe.dark} />
                  <Circle cx={cx} cy={cy} r={0.19 * u} color={look.pipe.body} />
                  <Circle cx={cx - 0.05 * u} cy={cy - 0.05 * u} r={0.07 * u} color={look.pipe.shine} opacity={0.8} />
                </Group>
              )
            case 'gate':
              return <Wheel key={n.id} cx={cx} cy={cy} r={0.36 * u} open={sim.setting[n.id] === 1} />
            case 'split':
              return <Dial key={n.id} level={level} id={n.id} cx={cx} cy={cy} r={0.34 * u} share={n.shares[sim.setting[n.id]]} fixed={!!n.fixed} X={X} Y={Y} />
            case 'tank':
              return <TankView key={n.id} n={n} cx={cx} cy={cy} u={u} fill={sim.fill[n.id]} open={sim.setting[n.id] === 1} clock={clock} look={look} />
            case 'bucket': {
              const pours = inPipes(level, n.id)
                .filter((p) => (sim.flow[p.id] ?? 0) > 0 && !sim.burst.includes(p.id))
                .map((p) => X(pipePoints(level, p).slice(-1)[0][0]))
              return <BucketView key={n.id} b={n} fill={sim.fill[n.id]} cx={cx} top={cy} u={u} look={look} clock={clock} pours={pours} />
            }
            case 'drain':
              return <DrainView key={n.id} cx={cx} cy={cy} u={u} clock={clock} active={inflow(n.id) > 0} />
          }
        })}

        {pipes.map(({ p, pts }) => {
          if (sim.burst.includes(p.id)) {
            const m = pointAlong(pts, 0.5)
            return <Spray key={p.id} x={X(m[0])} y={Y(m[1])} u={u} clock={clock} />
          }
          if (p.leak && (sim.flow[p.id] ?? 0) > 0) {
            const m = pointAlong(pts, p.cap < 6 ? 0.68 : 0.5)
            return <Drips key={p.id} x={X(m[0])} y={Y(m[1])} u={u} clock={clock} />
          }
          return null
        })}
      </Canvas>

      {/* Long-press a pipe to trace it. */}
      <Pressable
        style={StyleSheet.absoluteFill}
        delayLongPress={280}
        onLongPress={(e) => longPress(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        onPress={() => setPicked(null)}
      />

      {/* Pipe badges: thin pipes, leaks, clogs. */}
      {pipes.map(({ p, pts: full }) => {
        // Out of a tank, measure from below its outlet valve, not its middle.
        const from = nodeById(level, p.from)
        const pts: P[] = from.kind === 'tank' ? [[from.x, from.y + 1.0], ...full.slice(1)] : full
        const mid = pointAlong(pts, 0.5)
        const leakAt = pointAlong(pts, p.cap < 6 ? 0.68 : 0.5)
        return (
          <View key={p.id} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
            {p.cap < 6 && !sim.burst.includes(p.id) && <Badge x={X(mid[0])} y={Y(mid[1])} text={`⚠ max ${fmt(p.cap)}/s`} tone="thin" size={fs(0.22)} />}
            {p.leak ? <Badge x={X(leakAt[0])} y={Y(leakAt[1]) - 0.42 * u} text={`💧 −${Math.round(p.leak * 100)}%`} tone="leak" size={fs(0.22)} /> : null}
            {sim.clogged.includes(p.id) && <Clog x={X(mid[0])} y={Y(mid[1])} u={u} enabled={canTap(p.id)} onPress={() => onClear(p.id)} />}
          </View>
        )
      })}
      {level.nodes.map((n) => {
        if (n.kind !== 'split') return null
        const f = n.shares[sim.setting[n.id]]
        return outPipes(level, n.id).map((p: Pipe, i: number) => {
          const pts = pipePoints(level, p) as P[]
          const at = pointAtDist(pts, 0.78)
          const share = i === 0 ? f : Math.round((1 - f) * 100) / 100
          return <Badge key={p.id} x={X(at[0])} y={Y(at[1])} text={shareText(share)} tone={share === 0 ? 'off' : 'share'} size={fs(0.24)} />
        })
      })}

      {/* Node labels and tap targets. */}
      {level.nodes.map((n) => (
        <NodeOverlay
          key={n.id}
          n={n}
          sim={sim}
          X={X}
          Y={Y}
          u={u}
          fs={fs}
          look={look}
          label={labels[n.id]}
          hint={hintId === n.id}
          tappable={canTap(n.id)}
          running={running}
          onTap={() => onTap(n.id)}
        />
      ))}

      {pickedPipe && <PipeInfo pipe={pickedPipe} level={level} flow={sim.flow[pickedPipe.id] ?? 0} onClose={() => setPicked(null)} />}
    </View>
  )
}

// ─── Scene ──────────────────────────────────────────────────────────────────────

function Backdrop({ look, width, height, u, chapter }: { look: ChapterLook; width: number; height: number; u: number; chapter: 1 | 2 | 3 }) {
  const groundTop = (8.4 + 0.1 + BUCKET_H - 0.15) * u
  const tiles = useMemo(() => {
    if (chapter !== 1) return null
    // Kitchen: offset subway tiles.
    const p = Skia.PathBuilder.Make()
    const tw = 0.8 * u
    const th = 0.4 * u
    for (let row = 0; row * th < groundTop; row++) {
      const off = row % 2 ? tw / 2 : 0
      for (let x = -off; x < width; x += tw) p.addRRect(Skia.RRectXY(Skia.XYWHRect(x + 1.5, row * th + 1.5, tw - 3, th - 3), 4, 4))
    }
    return p.build()
  }, [chapter, u, width, groundTop])
  const grid = useMemo(() => {
    if (chapter !== 3) return null
    // Waterworks: a blueprint grid.
    const p = Skia.PathBuilder.Make()
    for (let x = 0; x <= width; x += u / 2) {
      p.moveTo(x, 0)
      p.lineTo(x, height)
    }
    for (let y = 0; y <= height; y += u / 2) {
      p.moveTo(0, y)
      p.lineTo(width, y)
    }
    return p.build()
  }, [chapter, u, width, height])
  return (
    <Group>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={look.sky} />
      </Rect>
      {tiles && <Path path={tiles} color="#FFFFFF" opacity={0.55} />}
      {tiles && <Path path={tiles} color="#E6D3BA" style="stroke" strokeWidth={1} opacity={0.7} />}
      {grid && <Path path={grid} color="#2B4A6E" style="stroke" strokeWidth={1} opacity={0.6} />}
      {chapter === 2 && (
        <Group>
          <Circle cx={width - 0.9 * u} cy={0.9 * u} r={0.55 * u} color="#FFE48A" opacity={0.9}>
            <BlurMask blur={10} style="solid" />
          </Circle>
          <Path
            path={`M 0 ${6.6 * u} Q ${width * 0.3} ${6.1 * u} ${width * 0.6} ${6.5 * u} T ${width} ${6.3 * u} L ${width} ${height} L 0 ${height} Z`}
            color="#A9DB8C"
            opacity={0.8}
          />
        </Group>
      )}
      <Rect x={0} y={groundTop} width={width} height={height - groundTop}>
        <LinearGradient start={vec(0, groundTop)} end={vec(0, height)} colors={look.ground} />
      </Rect>
      <Rect x={0} y={groundTop} width={width} height={0.08 * u} color="#FFFFFF" opacity={look.dark ? 0.12 : 0.3} />
    </Group>
  )
}

// ─── Pipes ──────────────────────────────────────────────────────────────────────

/** Water inside a pipe: a bright channel with bubbles riding along. */
function WaterIn({ d, w, u, clock, rate }: { d: string; w: number; u: number; clock: SharedValue<number>; rate: number }) {
  const speed = 40 + rate * 22
  const phase = useDerivedValue(() => -((clock.value / 1000) * speed) % 10000)
  return (
    <Group>
      <Path path={d} style="stroke" strokeWidth={w * 0.62} strokeCap="round" strokeJoin="round" color={WATER.mid} />
      <Path path={d} style="stroke" strokeWidth={w * 0.3} strokeCap="round" strokeJoin="round" color={WATER.light} opacity={0.8} />
      <Path path={d} style="stroke" strokeWidth={w * 0.2} strokeCap="round" strokeJoin="round" color="#FFFFFF" opacity={0.85}>
        <DashPathEffect intervals={[0.02 * u, 0.32 * u]} phase={phase} />
      </Path>
    </Group>
  )
}

/** A coupling ring around a pipe, `at` from the start of the points. */
function Coupling({ pts, at, w, look }: { pts: P[]; at: number; w: number; look: ChapterLook }) {
  const a = pointAtDist(pts, at)
  const b = pointAtDist(pts, at + w * 0.55)
  return (
    <Group>
      <Line p1={vec(a[0], a[1])} p2={vec(b[0], b[1])} strokeWidth={w * 1.45} color={look.pipe.dark} strokeCap="round" />
      <Line p1={vec(a[0], a[1])} p2={vec(b[0], b[1])} strokeWidth={w * 1.2} color={look.pipe.body} strokeCap="butt" />
      <Line p1={vec(a[0], a[1])} p2={vec(b[0], b[1])} strokeWidth={w * 0.3} color={look.pipe.shine} opacity={0.6} strokeCap="butt" />
    </Group>
  )
}

// ─── Nodes ──────────────────────────────────────────────────────────────────────

/** A water tank: a shaded drum with a window showing how much is left. */
function SourceTank({ cx, cy, u, left, clock }: { cx: number; cy: number; u: number; left: number; clock: SharedValue<number> }) {
  const w = 1.3 * u
  const h = 0.92 * u
  const x = cx - w / 2
  const y = cy - h * 0.8
  const inner = h - 0.24 * u
  const bottom = y + 0.12 * u + inner
  const level = y + 0.12 * u + inner * (1 - left)
  const wave = useDerivedValue(() => {
    const t = clock.value / 1000
    const p = Skia.PathBuilder.Make()
    const x0 = x + 0.1 * u
    const x1 = x + w - 0.1 * u
    if (left <= 0.001) return p.build()
    p.moveTo(x0, bottom)
    for (let i = 0; i <= 12; i++) p.lineTo(x0 + ((x1 - x0) * i) / 12, Math.min(bottom, level + Math.sin(t * 2.4 + i * 0.8) * 1.6))
    p.lineTo(x1, bottom)
    p.close()
    return p.build()
  })
  return (
    <Group>
      <RoundedRect x={x + 0.05 * u} y={y + 0.1 * u} width={w} height={h} r={0.22 * u} color="#00000030">
        <BlurMask blur={5} style="normal" />
      </RoundedRect>
      <RoundedRect x={x} y={y} width={w} height={h} r={0.22 * u}>
        <LinearGradient start={vec(x, 0)} end={vec(x + w, 0)} colors={['#5E8FB8', '#D8ECFA', '#8DB6D8', '#4D7BA3']} positions={[0, 0.35, 0.7, 1]} />
      </RoundedRect>
      <RoundedRect x={x + 0.1 * u} y={y + 0.12 * u} width={w - 0.2 * u} height={inner} r={0.12 * u} color="#EAF6FF" opacity={0.92} />
      <Path path={wave}>
        <LinearGradient start={vec(0, y)} end={vec(0, y + h)} colors={[WATER.light, WATER.deep]} />
      </Path>
      {[0.12, 0.88].map((f) => (
        <Rect key={f} x={x} y={y + h * f - 1.5} width={w} height={3} color="#2F5577" opacity={0.45} />
      ))}
      <RoundedRect x={x} y={y} width={w} height={h} r={0.22 * u} color="#1E3D5C" style="stroke" strokeWidth={2.5} />
    </Group>
  )
}

/** A handwheel valve: green and turned when open, red when shut. Spins as it turns. */
export function Wheel({ cx, cy, r, open }: { cx: number; cy: number; r: number; open: boolean }) {
  const rot = useSharedValue(open ? Math.PI / 2 : 0)
  useEffect(() => {
    rot.value = withSpring(open ? Math.PI / 2 : 0, { damping: 9, stiffness: 120 })
  }, [open, rot])
  const transform = useDerivedValue(() => [{ rotate: rot.value }])
  const c = open ? colors.good : colors.bad
  const dark = open ? '#13744A' : '#9E2328'
  return (
    <Group>
      <Circle cx={cx + 2} cy={cy + 4} r={r * 1.05} color="#00000040">
        <BlurMask blur={4} style="normal" />
      </Circle>
      <Circle cx={cx} cy={cy} r={r * 0.62} color="#3A4048" />
      <Group origin={vec(cx, cy)} transform={transform}>
        {[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2
          return <Line key={i} p1={vec(cx, cy)} p2={vec(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85)} color={dark} strokeWidth={r * 0.26} strokeCap="round" />
        })}
        <Circle cx={cx} cy={cy} r={r * 0.85} color={dark} style="stroke" strokeWidth={r * 0.36} />
        <Circle cx={cx} cy={cy} r={r * 0.85} color={c} style="stroke" strokeWidth={r * 0.24} />
        <Circle cx={cx + r * 0.85} cy={cy} r={r * 0.17} color="#FFFFFF" opacity={0.85} />
      </Group>
      <Circle cx={cx} cy={cy} r={r * 0.3} color={dark} />
      <Circle cx={cx} cy={cy} r={r * 0.2} color={c} />
      <Circle cx={cx - r * 0.07} cy={cy - r * 0.07} r={r * 0.08} color="#FFFFFF" opacity={0.7} />
    </Group>
  )
}

/** A brass splitter dial whose needle swings toward where the water goes. */
function Dial({
  level,
  id,
  cx,
  cy,
  r,
  share,
  fixed,
  X,
  Y,
}: {
  level: Level
  id: string
  cx: number
  cy: number
  r: number
  share: number
  fixed: boolean
  X: (x: number) => number
  Y: (y: number) => number
}) {
  const outs = outPipes(level, id)
  const dir = (p: Pipe) => {
    const pts = pipePoints(level, p) as P[]
    const b = pointAtDist(pts, 0.5)
    const dx = X(b[0]) - cx
    const dy = Y(b[1]) - cy
    const l = Math.hypot(dx, dy) || 1
    return [dx / l, dy / l]
  }
  const [a, b] = [dir(outs[0]), dir(outs[1])]
  let vx = share * a[0] + (1 - share) * b[0]
  let vy = share * a[1] + (1 - share) * b[1]
  if (Math.hypot(vx, vy) < 0.05) [vx, vy] = [0, 1]
  const target = Math.atan2(vy, vx)
  const rot = useSharedValue(target)
  useEffect(() => {
    // Turn the short way round.
    let t = target
    while (t - rot.value > Math.PI) t -= Math.PI * 2
    while (t - rot.value < -Math.PI) t += Math.PI * 2
    rot.value = withSpring(t, { damping: 11, stiffness: 140 })
  }, [target, rot])
  const transform = useDerivedValue(() => [{ rotate: rot.value }])
  const needle = `M ${cx - r * 0.25} ${cy - r * 0.2} L ${cx + r * 0.78} ${cy} L ${cx - r * 0.25} ${cy + r * 0.2} Z`
  return (
    <Group>
      <Circle cx={cx + 2} cy={cy + 4} r={r * 1.05} color="#00000040">
        <BlurMask blur={4} style="normal" />
      </Circle>
      <Circle cx={cx} cy={cy} r={r}>
        <RadialGradient c={vec(cx - r * 0.35, cy - r * 0.35)} r={r * 1.5} colors={fixed ? ['#E9EEF2', '#8D99A5'] : ['#FFF1B8', '#D8A436', '#8A5F14']} />
      </Circle>
      <Circle cx={cx} cy={cy} r={r * 0.72} color={fixed ? '#5E6B77' : '#6B4A0E'} style="stroke" strokeWidth={1.5} opacity={0.6} />
      <Circle cx={cx} cy={cy} r={r} color={fixed ? '#4A5663' : '#5C3F0A'} style="stroke" strokeWidth={2.5} />
      <Group origin={vec(cx, cy)} transform={transform}>
        <Path path={needle} color="#B3261E" />
      </Group>
      <Circle cx={cx} cy={cy} r={r * 0.16} color="#2E2A24" />
    </Group>
  )
}

/** A holding tank: glass sides, a gauge, a wavy surface, and its own outlet wheel. */
function TankView({ n, cx, cy, u, fill, open, clock, look }: { n: TankNode; cx: number; cy: number; u: number; fill: number; open: boolean; clock: SharedValue<number>; look: ChapterLook }) {
  const w = 1.15 * u
  const h = 1.4 * u
  const x = cx - w / 2
  const y = cy - h / 2
  const f = Math.min(1, fill / n.cap)
  const surf = y + h - f * h
  const wave = useDerivedValue(() => {
    const t = clock.value / 1000
    const p = Skia.PathBuilder.Make()
    if (f <= 0.001) return p.build()
    p.moveTo(x, y + h)
    for (let i = 0; i <= 12; i++) p.lineTo(x + (w * i) / 12, Math.min(y + h, surf + Math.sin(t * 2.8 + i * 0.9) * 2))
    p.lineTo(x + w, y + h)
    p.close()
    return p.build()
  })
  const clip = useMemo(() => Skia.RRectXY(Skia.XYWHRect(x, y, w, h), 0.16 * u, 0.16 * u), [x, y, w, h, u])
  return (
    <Group>
      <RoundedRect x={x + 0.06 * u} y={y + 0.1 * u} width={w} height={h} r={0.16 * u} color="#00000035">
        <BlurMask blur={5} style="normal" />
      </RoundedRect>
      <RoundedRect x={x} y={y} width={w} height={h} r={0.16 * u} color="#F4FBFF" opacity={0.95} />
      <Group clip={clip}>
        <Path path={wave}>
          <LinearGradient start={vec(0, y)} end={vec(0, y + h)} colors={[WATER.light, WATER.deep]} />
        </Path>
        <Rect x={x + w * 0.12} y={y} width={w * 0.1} height={h} color="#FFFFFF" opacity={0.35} />
      </Group>
      {[0.25, 0.5, 0.75].map((k) => (
        <Line key={k} p1={vec(x + w - 0.16 * u, y + h * k)} p2={vec(x + w, y + h * k)} color={look.pipe.dark} strokeWidth={2} />
      ))}
      <RoundedRect x={x} y={y} width={w} height={h} r={0.16 * u} color={look.pipe.dark} style="stroke" strokeWidth={3.5} />
      <Wheel cx={cx} cy={y + h + 0.05 * u} r={0.3 * u} open={open} />
    </Group>
  )
}

/** A bucket (pail, pot or tub, by chapter): shaded sides, a rim, wavy water and its target line. */
function BucketView({ b, fill, cx, top, u, look, clock, pours }: { b: BucketNode; fill: number; cx: number; top: number; u: number; look: ChapterLook; clock: SharedValue<number>; pours: number[] }) {
  const h = BUCKET_H * u
  const tw = 0.62 * u
  const bw = 0.48 * u
  const shapeStr = `M ${cx - tw} ${top} L ${cx + tw} ${top} L ${cx + bw} ${top + h} L ${cx - bw} ${top + h} Z`
  const shape = useMemo(() => Skia.Path.MakeFromSVGString(shapeStr)!, [shapeStr])
  const yAt = (v: number) => top + h - (Math.min(v, b.cap) / b.cap) * h
  const hit = Math.abs(fill - b.target) <= b.tol + 1e-6
  const surf = yAt(fill)
  const pouring = pours.length > 0
  const wave = useDerivedValue(() => {
    const t = clock.value / 1000
    const p = Skia.PathBuilder.Make()
    if (fill <= 0.001) return p.build()
    const amp = pouring ? 2.6 : 1.1
    p.moveTo(cx - tw, top + h)
    for (let i = 0; i <= 16; i++) p.lineTo(cx - tw + (2 * tw * i) / 16, Math.min(top + h, surf + Math.sin(t * 4 + i * 0.75) * amp))
    p.lineTo(cx + tw, top + h)
    p.close()
    return p.build()
  })
  const glow = useSharedValue(0)
  useEffect(() => {
    glow.value = hit ? withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0.4, { duration: 500 })), -1, true) : withTiming(0)
  }, [hit, glow])
  const lineOpacity = useDerivedValue(() => 0.6 + glow.value * 0.4)
  const lineY = yAt(b.target)
  return (
    <Group>
      {/* Streams falling from the pipe mouth to the surface. */}
      {pours.map((px, i) => (
        <Stream key={i} x={Math.max(cx - tw + 6, Math.min(cx + tw - 6, px))} top={top - 0.05 * u} bottom={Math.max(top, surf)} u={u} clock={clock} />
      ))}
      <Group transform={[{ translateX: 0.06 * u }, { translateY: 0.1 * u }]}>
        <Path path={shape} color="#00000038">
          <BlurMask blur={5} style="normal" />
        </Path>
      </Group>
      <Path path={shape}>
        <LinearGradient start={vec(cx - tw, 0)} end={vec(cx + tw, 0)} colors={[look.pail.edge, look.pail.mid, look.pail.mid, look.pail.edge]} positions={[0, 0.35, 0.55, 1]} />
      </Path>
      <Group clip={shape}>
        <Rect x={cx - tw} y={yAt(b.target + b.tol)} width={tw * 2} height={yAt(b.target - b.tol) - yAt(b.target + b.tol)} color={colors.good} opacity={0.3} />
        <Path path={wave} opacity={0.92}>
          <LinearGradient start={vec(0, surf)} end={vec(0, top + h)} colors={[WATER.light, WATER.deep]} />
        </Path>
        <Rect x={cx - tw * 0.55} y={top} width={tw * 0.16} height={h} color="#FFFFFF" opacity={0.25} />
      </Group>
      {/* Target line, glowing once the water's on it. */}
      <Group opacity={lineOpacity}>
        <Line p1={vec(cx - tw - 0.08 * u, lineY)} p2={vec(cx + tw + 0.08 * u, lineY)} color={hit ? '#7CFFB8' : colors.good} strokeWidth={hit ? 5 : 3.5}>
          {hit ? <BlurMask blur={3} style="solid" /> : <DashPathEffect intervals={[7, 5]} />}
        </Line>
      </Group>
      <Path path={shape} color={look.pail.rim} style="stroke" strokeWidth={3} strokeJoin="round" />
      <RoundedRect x={cx - tw - 0.06 * u} y={top - 0.06 * u} width={(tw + 0.06 * u) * 2} height={0.14 * u} r={0.07 * u} color={look.pail.rim} />
      <RoundedRect x={cx - tw} y={top - 0.04 * u} width={tw * 2} height={0.05 * u} r={0.03 * u} color="#FFFFFF" opacity={0.35} />
    </Group>
  )
}

/** Water falling from a pipe mouth into a bucket, with ripples where it lands. */
function Stream({ x, top, bottom, u, clock }: { x: number; top: number; bottom: number; u: number; clock: SharedValue<number> }) {
  const path = useDerivedValue(() => {
    const t = clock.value / 1000
    const p = Skia.PathBuilder.Make()
    const w = 0.07 * u
    const steps = 8
    p.moveTo(x - w, top)
    for (let i = 0; i <= steps; i++) p.lineTo(x - w * (1 - i / (steps * 2.5)) + Math.sin(t * 14 + i) * 0.8, top + ((bottom - top) * i) / steps)
    for (let i = steps; i >= 0; i--) p.lineTo(x + w * (1 - i / (steps * 2.5)) + Math.sin(t * 14 + i + 1.5) * 0.8, top + ((bottom - top) * i) / steps)
    p.close()
    return p.build()
  })
  const splash = useDerivedValue(() => {
    const t = clock.value / 1000
    const p = Skia.PathBuilder.Make()
    for (let k = 0; k < 2; k++) {
      const ph = (t * 2.2 + k * 0.5) % 1
      p.addOval(Skia.XYWHRect(x - (0.1 + ph * 0.32) * u, bottom - (0.03 + ph * 0.06) * u, (0.2 + ph * 0.64) * u, (0.06 + ph * 0.12) * u))
    }
    return p.build()
  })
  return (
    <Group>
      <Path path={path} color={WATER.mid} opacity={0.9} />
      <Path path={splash} color="#FFFFFF" style="stroke" strokeWidth={1.5} opacity={0.6} />
    </Group>
  )
}

function DrainView({ cx, cy, u, clock, active }: { cx: number; cy: number; u: number; clock: SharedValue<number>; active: boolean }) {
  const r = 0.38 * u
  const swirl = useDerivedValue(() => [{ rotate: active ? (clock.value / 1000) * 5 : 0 }])
  return (
    <Group>
      <Circle cx={cx} cy={cy} r={r}>
        <RadialGradient c={vec(cx, cy)} r={r} colors={['#05080B', '#28333D', '#56636F']} />
      </Circle>
      {active && (
        <Group origin={vec(cx, cy)} transform={swirl}>
          <Path path={`M ${cx} ${cy - r * 0.7} A ${r * 0.7} ${r * 0.7} 0 0 1 ${cx + r * 0.7} ${cy}`} color={WATER.light} style="stroke" strokeWidth={3} strokeCap="round" />
          <Path path={`M ${cx} ${cy + r * 0.45} A ${r * 0.45} ${r * 0.45} 0 0 1 ${cx - r * 0.45} ${cy}`} color={WATER.light} style="stroke" strokeWidth={3} strokeCap="round" />
        </Group>
      )}
      {[-0.4, 0, 0.4].map((o) => (
        <Line key={o} p1={vec(cx + o * r, cy - r * 0.75)} p2={vec(cx + o * r, cy + r * 0.75)} color="#9AA8B5" strokeWidth={3} strokeCap="round" />
      ))}
      <Circle cx={cx} cy={cy} r={r} color="#9AA8B5" style="stroke" strokeWidth={3} />
    </Group>
  )
}

/** A burst pipe sprays droplets in arcs. */
function Spray({ x, y, u, clock }: { x: number; y: number; u: number; clock: SharedValue<number> }) {
  const drops = useDerivedValue(() => {
    const t = clock.value / 1000
    const p = Skia.PathBuilder.Make()
    for (let i = 0; i < 14; i++) {
      const ph = (t * 1.6 + i / 14) % 1
      const a = -Math.PI / 2 + ((i % 7) - 3) * 0.38
      const v = 1.6 + (i % 3) * 0.4
      p.addCircle(x + Math.cos(a) * v * ph * u, y + Math.sin(a) * v * ph * u + 2.2 * ph * ph * u, (1 - ph) * 0.07 * u + 1.5)
    }
    return p.build()
  })
  return (
    <Group>
      <Circle cx={x} cy={y} r={0.3 * u} color="#FFFFFF" opacity={0.5}>
        <BlurMask blur={8} style="normal" />
      </Circle>
      <Path path={drops} color={WATER.light} />
    </Group>
  )
}

/** A leak drips under its pipe. */
function Drips({ x, y, u, clock }: { x: number; y: number; u: number; clock: SharedValue<number> }) {
  const drops = useDerivedValue(() => {
    const t = clock.value / 1000
    const p = Skia.PathBuilder.Make()
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.3 + i / 3) % 1
      const yy = y + 0.12 * u + ph * ph * 0.7 * u
      const r = 0.05 * u
      p.addCircle(x, yy, r)
      p.moveTo(x - r, yy)
      p.lineTo(x, yy - r * 2.2)
      p.lineTo(x + r, yy)
      p.close()
    }
    return p.build()
  })
  return <Path path={drops} color={WATER.mid} opacity={0.9} />
}

// ─── Overlays (text and taps) ───────────────────────────────────────────────────

function NodeOverlay({
  n,
  sim,
  X,
  Y,
  u,
  fs,
  look,
  label,
  hint,
  tappable,
  running,
  onTap,
}: {
  n: Node
  sim: SimState
  X: (x: number) => number
  Y: (y: number) => number
  u: number
  fs: (k: number) => number
  look: ChapterLook
  label?: string
  hint: boolean
  tappable: boolean
  running: boolean
  onTap: () => void
}) {
  const cx = X(n.x)
  const cy = Y(n.y)
  if (n.kind === 'source')
    return (
      <View pointerEvents="none" style={[styles.center, { left: cx - 0.65 * u, top: cy - 0.74 * u, width: 1.3 * u, height: 0.92 * u }]}>
        <Text style={[styles.supply, { fontSize: fs(0.4) }]}>{fmt(sim.supply[n.id])}</Text>
        <Text style={[styles.rate, { fontSize: fs(0.2) }]}>{fmt(n.rate)} / sec</Text>
      </View>
    )
  if (n.kind === 'bucket') {
    const hit = Math.abs(sim.fill[n.id] - n.target) <= n.tol + 1e-6
    const over = sim.fill[n.id] > n.target + n.tol + 1e-6
    return (
      <View pointerEvents="none" style={[styles.center, { left: cx - 0.85 * u, top: cy + 0.1 * u, width: 1.7 * u, height: (BUCKET_H + 0.9) * u, justifyContent: 'flex-start' }]}>
        <Text style={{ fontSize: fs(0.46), marginTop: 0.32 * u }}>{n.icon}</Text>
        <View style={{ position: 'absolute', top: (BUCKET_H + 0.02) * u, alignItems: 'center' }}>
          <View style={[styles.pill, { backgroundColor: hit ? colors.good : over ? colors.bad : look.dark ? '#0B1828E6' : '#FFFFFFEE' }]}>
            <Text style={[styles.fill, { fontSize: fs(0.27), color: hit || over || look.dark ? '#FFFFFF' : colors.text }]}>
              {hit ? '✓ ' : ''}
              {fmt(sim.fill[n.id])}
              <Text style={{ opacity: 0.7 }}> / {fmt(n.target)}</Text>
            </Text>
          </View>
          <Text style={[styles.name, { fontSize: fs(0.2) }]} numberOfLines={1}>
            {n.name}
          </Text>
        </View>
      </View>
    )
  }
  if (n.kind === 'drain')
    return (
      <Text pointerEvents="none" style={[styles.name, { position: 'absolute', left: cx - 0.7 * u, width: 1.4 * u, top: cy + 0.42 * u, fontSize: fs(0.2) }]}>
        drain
      </Text>
    )
  if (n.kind === 'join') return null
  // Controls: gates, splitters and tank outlets.
  const at = n.kind === 'tank' ? { x: cx, y: cy + 0.75 * u } : { x: cx, y: cy }
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {n.kind === 'tank' && (
        <View pointerEvents="none" style={[styles.center, { left: cx - 1.2 * u, top: cy - 0.7 * u - fs(0.27), width: 2.4 * u }]}>
          <View style={[styles.pill, { backgroundColor: '#FFFFFFF0', flexDirection: 'row', alignItems: 'baseline' }]}>
            <Text style={[styles.fill, { fontSize: fs(0.27), color: colors.text }]}>
              {fmt(sim.fill[n.id])}
              <Text style={{ opacity: 0.6 }}> / {n.cap}</Text>
            </Text>
            <Text style={[styles.rate, { fontSize: fs(0.19), marginTop: 0 }]}> · out {fmt(n.rate)}/s</Text>
          </View>
        </View>
      )}
      {label && (
        <View pointerEvents="none" style={[styles.letter, { left: at.x + 0.24 * u, top: at.y - 0.62 * u, width: 0.44 * u, height: 0.44 * u, borderRadius: 0.22 * u }]}>
          <Text style={[styles.letterText, { fontSize: fs(0.26) }]}>{label}</Text>
        </View>
      )}
      {hint && <Ring x={at.x} y={at.y} r={0.56 * u} color={colors.gold} />}
      {tappable && running && <Ring x={at.x} y={at.y} r={0.5 * u} color={WATER.light} still />}
      <Pressable
        disabled={!tappable}
        onPress={onTap}
        hitSlop={6}
        style={{ position: 'absolute', left: at.x - 0.5 * u, top: at.y - 0.5 * u, width: u, height: u, borderRadius: 0.5 * u }}
      />
    </View>
  )
}

function Badge({ x, y, text, tone, size }: { x: number; y: number; text: string; tone: 'thin' | 'leak' | 'share' | 'off'; size: number }) {
  const bg = tone === 'thin' ? '#FFD23F' : tone === 'leak' ? '#DFF3FF' : tone === 'off' ? '#5B6670' : '#FFFFFF'
  const fg = tone === 'thin' ? '#3A2A00' : tone === 'leak' ? '#0E5A93' : tone === 'off' ? '#E3E8EC' : '#22384D'
  return (
    <View pointerEvents="none" style={[styles.badge, { left: x - 60, top: y - size * 0.75 }]}>
      <Text style={[styles.badgeText, { fontSize: size, backgroundColor: bg, color: fg, borderColor: tone === 'share' ? '#C9962B' : 'transparent' }]}>{text}</Text>
    </View>
  )
}

function Clog({ x, y, u, enabled, onPress }: { x: number; y: number; u: number; enabled: boolean; onPress: () => void }) {
  const s = useSharedValue(1)
  useEffect(() => {
    s.value = withRepeat(withSequence(withTiming(1.18, { duration: 300 }), withTiming(1, { duration: 300 })), -1, true)
  }, [s])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  const size = 0.9 * u
  return (
    <Animated.View style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>
      <Pressable
        disabled={!enabled}
        onPress={onPress}
        hitSlop={10}
        style={{ flex: 1, borderRadius: size / 2, backgroundColor: '#6B3E12', borderWidth: 3, borderColor: '#FFB547', alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ fontSize: size * 0.5 }}>🍂</Text>
      </Pressable>
    </Animated.View>
  )
}

function Ring({ x, y, r, color, still }: { x: number; y: number; r: number; color: string; still?: boolean }) {
  const o = useSharedValue(1)
  useEffect(() => {
    o.value = still
      ? withRepeat(withTiming(0.45, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true)
      : withRepeat(withSequence(withTiming(0.25, { duration: 450 }), withTiming(1, { duration: 450 })), -1, true)
  }, [o, still])
  const style = useAnimatedStyle(() => ({ opacity: o.value }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 3.5, borderColor: color, borderStyle: still ? 'dashed' : 'solid' }, style]}
    />
  )
}

function PipeInfo({ pipe, level, flow, onClose }: { pipe: Pipe; level: Level; flow: number; onClose: () => void }) {
  const name = (id: string) => {
    const n = nodeById(level, id)
    return n.kind === 'bucket'
      ? `${n.icon} ${n.name}`
      : n.kind === 'source'
        ? 'a supply'
        : n.kind === 'tank'
          ? 'a tank'
          : n.kind === 'drain'
            ? 'the drain'
            : n.kind === 'join'
              ? 'a joint'
              : n.kind === 'gate'
                ? 'a valve'
                : 'a splitter'
  }
  const facts = [
    pipe.cap < 6 ? `Thin: carries up to ${fmt(pipe.cap)} a second, or bursts.` : 'Wide: carries anything this level sends.',
    pipe.leak ? `Leaks ${Math.round(pipe.leak * 100)}% of what passes.` : null,
    pipe.clogAt !== undefined ? 'Leaves gather here: it may clog.' : null,
    flow > 0 ? `Flowing now: ${fmt(flow)} a second.` : null,
  ].filter(Boolean)
  return (
    <Pressable onPress={onClose} style={styles.info}>
      <Text style={styles.infoTitle}>
        From {name(pipe.from)} to {name(pipe.to)}
      </Text>
      {facts.map((f) => (
        <Text key={f} style={styles.infoText}>
          {f}
        </Text>
      ))}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  supply: { color: '#0B3A66', fontWeight: '900', fontVariant: ['tabular-nums'] },
  rate: { color: '#1E4468', fontWeight: '800', marginTop: -3 },
  pill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  fill: { fontWeight: '900', fontVariant: ['tabular-nums'] },
  name: { color: '#FFFFFF', fontWeight: '800', textAlign: 'center', marginTop: 1, textShadowColor: '#000000AA', textShadowRadius: 3 },
  letter: { position: 'absolute', backgroundColor: '#16304A', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  letterText: { color: '#FFFFFF', fontWeight: '900' },
  badge: { position: 'absolute', width: 120, alignItems: 'center' },
  badgeText: { fontWeight: '900', paddingHorizontal: 7, paddingVertical: 1, borderRadius: 8, overflow: 'hidden', borderWidth: 1.5 },
  info: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: '#FFFFFFF5', borderRadius: 16, padding: 14, borderWidth: 2, borderColor: colors.gold, gap: 3 },
  infoTitle: { color: colors.text, fontWeight: '900', fontSize: 16 },
  infoText: { color: colors.muted, fontSize: 15 },
})
