import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Canvas, Circle, Group, LinearGradient, Oval, Path, Rect, useClock, vec } from '@shopify/react-native-skia'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'
import type { Resident } from 'src/common/core/capybara'
import { colors } from 'src/theme'
import { Capybara } from './Critters'
import { Accessory, Guest } from './Guests'
import { Particles, type Season } from './Scenery'

type Clock = SharedValue<number>

/** Full-screen little scenes for shared activities, with a caption to tap away. */
function Frame({ children, caption, onDone }: { children: React.ReactNode; caption: string; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  return (
    <Animated.View entering={FadeIn.duration(500)} exiting={FadeOut.duration(400)} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      <Pressable style={{ flex: 1 }} onPress={onDone}>
        <Canvas style={{ width: W, height: H }}>{children}</Canvas>
      </Pressable>
      <Animated.View entering={FadeIn.delay(1200).duration(600)} style={[styles.caption, { bottom: insets.bottom + 24 }]}>
        <Text style={styles.captionText}>{caption}</Text>
        <Pressable onPress={onDone} style={styles.btn}>
          <Text style={styles.btnText}>Lovely</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  )
}

// ── Hot spring ──────────────────────────────────────────────────────────

// One flat colour so each soaker's waterline blends into the pool.
const POOL: [string, string] = ['#A3D9E2', '#A3D9E2']

export function SoakScene({ herd, monkeys, yuzu, season, onDone }: { herd: Resident[]; monkeys: Resident[]; yuzu: boolean; season: Season; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions()
  const clock = useClock()
  const cx = W / 2
  const cy = H * 0.58
  const pw = W * 1.05
  const ph = H * 0.3
  const spots = [
    { x: W * 0.3, y: cy + ph * 0.02, s: 0.78, flip: false },
    { x: W * 0.72, y: cy - ph * 0.06, s: 0.7, flip: true },
    { x: W * 0.52, y: cy + ph * 0.26, s: 0.92, flip: false },
    { x: W * 0.18, y: cy + ph * 0.3, s: 0.6, flip: true },
  ]
  const soakers = herd.slice(0, spots.length)
  const names = soakers.map((r) => r.name)
  const caption = `♨️ Ahh… ${list(names)} sink into the hot spring${yuzu ? ', a yuzu bobbing alongside' : ''}.`

  return (
    <Frame caption={caption} onDone={onDone}>
      <Rect x={0} y={0} width={W} height={H}>
        <LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={['#3A4A66', '#B9A3A6', '#7E8A8E']} positions={[0, 0.45, 1]} />
      </Rect>
      {/* bamboo silhouettes behind */}
      {Array.from({ length: 9 }, (_, i) => {
        const x = i * (W / 8) - 4
        const top = H * 0.12 + ((i * 37) % 60)
        return (
          <Group key={i} opacity={0.32}>
            <Rect x={x} y={top} width={8} height={H * 0.4} color="#2F4A3F" />
            {[0, 1, 2, 3, 4].map((k) => (
              <Rect key={k} x={x - 1.5} y={top + 30 + k * 48} width={11} height={3} color="#1F332B" />
            ))}
            <Path path={`M ${x + 4} ${top + 20} q 18 -8 26 4 q -14 2 -26 -4`} color="#2F4A3F" />
            <Path path={`M ${x + 4} ${top + 60} q -18 -8 -26 4 q 14 2 26 -4`} color="#2F4A3F" />
          </Group>
        )
      })}
      {/* rocks */}
      <Oval x={cx - pw / 2 - 24} y={cy - ph / 2 - 26} width={pw + 48} height={ph + 60} color="#7D7870" />
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2
        return <Circle key={i} cx={cx + Math.cos(a) * (pw / 2 + 8)} cy={cy + Math.sin(a) * (ph / 2 + 10)} r={18 + ((i * 7) % 10)} color={i % 2 ? '#8F8A82' : '#6F6A62'} />
      })}
      <Oval x={cx - pw / 2} y={cy - ph / 2} width={pw} height={ph}>
        <LinearGradient start={vec(0, cy - ph / 2)} end={vec(0, cy + ph / 2)} colors={POOL} />
      </Oval>
      {monkeys.slice(0, 1).map((m) => (
        <Group key={m.id} transform={[{ translateX: W * 0.86 }, { translateY: cy - ph / 2 - 4 }, { scale: 1.4 }]}>
          <Guest species="snowmonkey" clock={clock} phase={2} />
        </Group>
      ))}
      {soakers.map((r, i) => {
        const sp = spots[i]
        return (
          <Group key={r.id} transform={[{ translateX: sp.x }, { translateY: sp.y }, { scale: sp.s }]}>
            <Capybara clock={clock} phase={i * 1.7} pose="swim" pool sleepy flip={sp.flip} water={POOL} head={r.accessory ? <Accessory kind={r.accessory} /> : undefined} />
          </Group>
        )
      })}
      {(yuzu ? [0, 1, 2, 3, 4] : [0]).map((i) => (
        <Yuzu key={i} clock={clock} x={W * (0.2 + i * 0.15)} y={cy + ph * (i % 2 ? 0.1 : 0.32)} i={i} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <Steam key={i} clock={clock} x={cx - pw / 2 + (pw * (i + 0.5)) / 12} y={cy} i={i} />
      ))}
      <Particles clock={clock} W={W} H={H} season={season} />
    </Frame>
  )
}

function Yuzu({ clock, x, y, i }: { clock: Clock; x: number; y: number; i: number }) {
  const bob = useDerivedValue(() => {
    const t = clock.value / 1000 + i
    return [{ translateX: x + Math.sin(t * 0.4) * 10 }, { translateY: y + Math.sin(t * 1.6) * 2.5 }]
  })
  return (
    <Group transform={bob}>
      <Circle cx={0} cy={0} r={10} color="#F7CE3E" />
      <Circle cx={-3} cy={-3} r={3} color="#FFE68A" />
      <Path path="M 1 -9 C 5 -15 11 -13 12 -10 C 8 -8 4 -8 1 -9 Z" color="#6FA35A" />
    </Group>
  )
}

function Steam({ clock, x, y, i }: { clock: Clock; x: number; y: number; i: number }) {
  const k = (v: number) => {
    'worklet'
    return (((v / 1000) * 0.12 + i / 12) % 1 + 1) % 1
  }
  const tr = useDerivedValue(() => {
    const p = k(clock.value)
    return [{ translateX: x + Math.sin(p * 5 + i) * 14 }, { translateY: y - p * 260 }, { scale: 0.6 + p * 2 }]
  })
  const o = useDerivedValue(() => {
    const p = k(clock.value)
    return Math.min(1, p * 4) * (1 - p) * 0.5
  })
  return (
    <Group transform={tr} opacity={o}>
      <Circle cx={0} cy={0} r={16} color="white" />
    </Group>
  )
}

// ── Stargazing ──────────────────────────────────────────────────────────

/** Star points that trace a capybara in profile, in capybara units. */
const CONSTELLATION = [
  [-82, -44],
  [-58, -90],
  [-12, -102],
  [34, -98],
  [52, -104],
  [60, -116],
  [96, -110],
  [124, -90],
  [124, -64],
  [96, -52],
  [64, -50],
  [62, -16],
  [-50, -16],
  [-78, -26],
]
/** Legs and the eye, drawn after the outline. */
const LEGS = [
  [
    [-50, -16],
    [-52, 8],
  ],
  [
    [62, -16],
    [60, 8],
  ],
]
const EYE = [86, -92]

export function StarScene({ herd, guests, fact, onDone }: { herd: Resident[]; guests: Resident[]; fact: string; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions()
  const clock = useClock()
  const stars = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        x: (i * 97.31) % W,
        y: ((i * 61.7) % (H * 0.62)) + 10,
        r: 0.6 + ((i * 13) % 5) * 0.35,
      })),
    [W, H],
  )
  const ground = H * 0.6
  const k = W / 260
  const ox = W * 0.4
  const oy = H * 0.33
  const at = ([x, y]: number[]) => ({ x: ox + x * k, y: oy + y * k })
  const pts = CONSTELLATION.map(at)
  const legs = LEGS.map(([a, b]) => [at(a), at(b)])
  const eye = at(EYE)
  const lyingDown = herd.slice(0, 3)
  const names = lyingDown.map((r) => r.name)
  const caption = `🌌 You lie back in the grass with ${list(names)} and watch the stars. ${fact}`

  return (
    <Frame caption={caption} onDone={onDone}>
      <Rect x={0} y={0} width={W} height={H}>
        <LinearGradient start={vec(0, 0)} end={vec(0, ground)} colors={['#070B24', '#1A2350', '#33407A']} positions={[0, 0.6, 1]} />
      </Rect>
      <Oval x={-W * 0.2} y={H * 0.05} width={W * 1.4} height={H * 0.3} color="#7F8CD8" opacity={0.08} />
      {stars.map((s, i) => (
        <Twinkle key={i} clock={clock} {...s} i={i} />
      ))}
      {pts.map((p, i) => (
        <ConstellationStar key={i} clock={clock} x={p.x} y={p.y} i={i} />
      ))}
      {legs.map(([, b], i) => (
        <ConstellationStar key={`leg${i}`} clock={clock} x={b.x} y={b.y} i={pts.length + i} />
      ))}
      <ConstellationStar clock={clock} x={eye.x} y={eye.y} i={pts.length + 2} />
      <ConstellationLines clock={clock} pts={pts} legs={legs} />
      <ShootingStar clock={clock} W={W} H={H} />
      {/* the bank, with everyone lying on their backs… well, their bellies */}
      <Path path={`M 0 ${ground} C ${W * 0.3} ${ground - 20} ${W * 0.7} ${ground + 10} ${W} ${ground - 10} L ${W} ${H} L 0 ${H} Z`} color="#1E3326" />
      {lyingDown.map((r, i) => (
        <Group key={r.id} transform={[{ translateX: W * (0.2 + i * 0.3) }, { translateY: ground + 58 + (i % 2) * 22 }, { scale: 0.62 }]}>
          <Capybara clock={clock} phase={i * 2.1} pose="lie" head={r.accessory ? <Accessory kind={r.accessory} /> : undefined} />
        </Group>
      ))}
      {guests.slice(0, 2).map((g, i) => (
        <Group key={g.id} transform={[{ translateX: W * (0.1 + i * 0.78) }, { translateY: ground + 24 }, { scale: 1.1 }]}>
          <Guest species={g.species} clock={clock} phase={i} />
        </Group>
      ))}
      <Rect x={0} y={ground - 30} width={W} height={H - ground + 30} color="#0B1640" opacity={0.3} />
    </Frame>
  )
}

function Twinkle({ clock, x, y, r, i }: { clock: Clock; x: number; y: number; r: number; i: number }) {
  const o = useDerivedValue(() => 0.35 + 0.65 * Math.abs(Math.sin(clock.value / 1100 + i * 1.3)))
  return <Circle cx={x} cy={y} r={r} color="white" opacity={o} />
}

/** Each star of the capybara lights up in turn. */
function ConstellationStar({ clock, x, y, i }: { clock: Clock; x: number; y: number; i: number }) {
  const o = useDerivedValue(() => Math.max(0, Math.min(1, (clock.value - 900 - i * 220) / 300)))
  const glow = useDerivedValue(() => 0.25 + 0.2 * Math.sin(clock.value / 500 + i))
  return (
    <Group opacity={o}>
      <Circle cx={x} cy={y} r={9} color="#FFF3C4" opacity={glow} />
      <Circle cx={x} cy={y} r={3} color="#FFF8E1" />
    </Group>
  )
}

/** Then the lines join up and the shape appears. */
function ConstellationLines({ clock, pts, legs }: { clock: Clock; pts: { x: number; y: number }[]; legs: { x: number; y: number }[][] }) {
  const d = `M ${pts.map((p) => `${p.x} ${p.y}`).join(' L ')} Z ${legs.map(([a, b]) => `M ${a.x} ${a.y} L ${b.x} ${b.y}`).join(' ')}`
  const start = 900 + (pts.length + 3) * 220
  const end = useDerivedValue(() => Math.max(0, Math.min(1, (clock.value - start) / 2200)))
  return <Path path={d} color="#FFF3C4" style="stroke" strokeWidth={1.4} opacity={0.65} end={end} />
}

function ShootingStar({ clock, W, H }: { clock: Clock; W: number; H: number }) {
  const every = 4200
  const tr = useDerivedValue(() => {
    const n = Math.floor(clock.value / every)
    const p = (clock.value % every) / 900
    const sx = ((n * 173) % (W * 0.6)) + W * 0.2
    const sy = ((n * 97) % (H * 0.2)) + H * 0.05
    return [{ translateX: sx + p * 180 }, { translateY: sy + p * 90 }]
  })
  const o = useDerivedValue(() => {
    const p = (clock.value % every) / 900
    return p < 1 ? Math.sin(p * Math.PI) : 0
  })
  return (
    <Group transform={tr} opacity={o}>
      <Path path="M 0 0 L -70 -35" color="white" style="stroke" strokeWidth={2} strokeCap="round" opacity={0.8} />
      <Circle cx={0} cy={0} r={2.6} color="white" />
    </Group>
  )
}

function list(names: string[]) {
  if (names.length <= 1) return names[0] ?? 'everyone'
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

const styles = StyleSheet.create({
  caption: {
    position: 'absolute',
    left: 18,
    right: 18,
    backgroundColor: 'rgba(255,248,236,0.95)',
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  captionText: { fontSize: 16, lineHeight: 22, color: colors.text },
  btn: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8 },
  btnText: { color: 'white', fontWeight: '800', fontSize: 15 },
})
