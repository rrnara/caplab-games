import { useMemo } from 'react'
import { Circle, Group, LinearGradient, Oval, Path, Rect, RoundedRect, vec } from '@shopify/react-native-skia'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'

type Clock = SharedValue<number>
const t = (clock: Clock) => {
  'worklet'
  return clock.value / 1000
}

/** Fallen-over look for decorations a storm knocked down. */
const fallen = (broken: boolean, x: number, y: number) =>
  broken ? [{ translateX: x }, { translateY: y }, { rotate: 0.5 }] : [{ translateX: x }, { translateY: y }]

export function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { scale: s }]} opacity={0.9}>
      <Oval x={0} y={0} width={90} height={26} color="white" />
      <Circle cx={30} cy={2} r={18} color="white" />
      <Circle cx={55} cy={0} r={14} color="white" />
    </Group>
  )
}

export function Twinkle({ clock, x, y, r, i }: { clock: Clock; x: number; y: number; r: number; i: number }) {
  const o = useDerivedValue(() => 0.45 + 0.55 * Math.abs(Math.sin(clock.value / 900 + i * 1.7)))
  return <Circle cx={x} cy={y} r={r} color="white" opacity={o} />
}

export function Ripples({ clock, W, H, shore }: { clock: Clock; W: number; H: number; shore: number }) {
  const lines = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        x: ((i * 131) % (W - 60)) + 10,
        y: shore + 20 + ((i * 89) % (H - shore - 60)),
        w: 30 + ((i * 17) % 40),
      })),
    [W, H, shore],
  )
  const shift = useDerivedValue(() => [{ translateX: Math.sin(clock.value / 2200) * 8 }])
  return (
    <Group transform={shift} opacity={0.35}>
      {lines.map((l, i) => (
        <Path key={i} path={`M ${l.x} ${l.y} q ${l.w / 4} -4 ${l.w / 2} 0 t ${l.w / 2} 0`} color="white" style="stroke" strokeWidth={2} strokeCap="round" />
      ))}
    </Group>
  )
}

export function Reeds({ clock, x, y, color, n = 5, h = 50 }: { clock: Clock; x: number; y: number; color: string; n?: number; h?: number }) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      {Array.from({ length: n }, (_, i) => (
        <Reed key={i} clock={clock} dx={(i - n / 2) * 9} h={h + ((i * 23) % 30)} color={color} i={i + x} />
      ))}
    </Group>
  )
}

function Reed({ clock, dx, h, color, i }: { clock: Clock; dx: number; h: number; color: string; i: number }) {
  const sway = useDerivedValue(() => [{ rotate: Math.sin(clock.value / 1300 + i) * 0.06 }])
  return (
    <Group transform={sway} origin={vec(dx, 0)}>
      <Path path={`M ${dx} 0 Q ${dx + 3} ${-h / 2} ${dx + 1} ${-h}`} color={color} style="stroke" strokeWidth={3} strokeCap="round" />
      {Math.round(i) % 2 === 0 && <Oval x={dx - 2.5} y={-h - 4} width={7} height={18} color="#7A4E2C" />}
    </Group>
  )
}

export function LilyPad({ x, y, color, s = 1, flower = false }: { x: number; y: number; color: string; s?: number; flower?: boolean }) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { scale: s }]}>
      <Path path="M 0 0 L 23.2 -2.3 A 24 9 0 1 0 23.2 2.3 Z" color={color} />
      {flower && (
        <>
          <Circle cx={-4} cy={-4} r={6} color="#F7B6C8" />
          <Circle cx={2} cy={-6} r={5} color="#FBD0DC" />
          <Circle cx={-1} cy={-5} r={2.2} color="#FFE38A" />
        </>
      )}
    </Group>
  )
}

export function Log({ x, y, broken }: { x: number; y: number; broken: boolean }) {
  return (
    <Group transform={[...fallen(broken, x, y), { rotate: -0.12 }]}>
      <RoundedRect x={-38} y={-10} width={76} height={18} r={9} color="#8A5A34" />
      <Path path="M -28 -4 L 20 -5 M -20 3 L 26 2" color="#6E4426" style="stroke" strokeWidth={1.6} strokeCap="round" />
      <Oval x={30} y={-10} width={14} height={18} color="#C79A66" />
      <Oval x={33.5} y={-5} width={7} height={8} color="#A97B4C" />
    </Group>
  )
}

export function Lanterns({ clock, x0, x1, y, night, broken }: { clock: Clock; x0: number; x1: number; y: number; night: boolean; broken: boolean }) {
  const n = 5
  const sway = useDerivedValue(() => [{ rotate: Math.sin(clock.value / 1500) * 0.05 }])
  const sag = (x: number) => y + Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 14
  return (
    <Group opacity={broken ? 0.45 : 1}>
      <Rect x={x0 - 2} y={y - 4} width={4} height={60} color="#6E4426" />
      <Rect x={x1 - 2} y={y - 4} width={4} height={60} color="#6E4426" />
      <Path path={`M ${x0} ${y} Q ${(x0 + x1) / 2} ${y + 28} ${x1} ${y}`} color="#4A3A2A" style="stroke" strokeWidth={1.2} />
      {Array.from({ length: n }, (_, i) => {
        const lx = x0 + ((i + 1) * (x1 - x0)) / (n + 1)
        const ly = sag(lx)
        return (
          <Group key={i} transform={sway} origin={vec(lx, ly)}>
            {night && !broken && <Circle cx={lx} cy={ly + 9} r={14} color="#FFC46B" opacity={0.35} />}
            <RoundedRect x={lx - 5} y={ly + 2} width={10} height={14} r={4} color={i % 2 ? '#F2765B' : '#F7B24A'} />
          </Group>
        )
      })}
    </Group>
  )
}

export function Bridge({ x, y, broken }: { x: number; y: number; broken: boolean }) {
  return (
    <Group transform={fallen(broken, x, y)} opacity={broken ? 0.6 : 1}>
      <Path path="M -60 0 C -50 -46 50 -46 60 0 L 46 0 C 38 -28 -38 -28 -46 0 Z" color="#A9A39A" />
      <Path path="M -46 0 C -38 -28 38 -28 46 0" color="#8C867D" style="stroke" strokeWidth={2} />
      <Path path="M -30 -26 L -26 -34 M 0 -34 L 0 -42 M 30 -26 L 26 -34" color="#8C867D" style="stroke" strokeWidth={2} />
      <Oval x={-48} y={-2} width={96} height={12} color="#ffffff" opacity={0.18} />
    </Group>
  )
}

export function Dock({ x, y, broken }: { x: number; y: number; broken: boolean }) {
  return (
    <Group transform={fallen(broken, x, y)} opacity={broken ? 0.6 : 1}>
      <Rect x={-6} y={-6} width={5} height={26} color="#6E4426" />
      <Rect x={58} y={-30} width={5} height={30} color="#6E4426" />
      <Path path="M 0 0 L 70 -24 L 74 -14 L 4 10 Z" color="#B98A57" />
      <Path path="M 18 -6 L 22 4 M 36 -12 L 40 -2 M 54 -18 L 58 -8" color="#8E6438" style="stroke" strokeWidth={1.5} />
    </Group>
  )
}

export function SwingTree({ clock, x, y, swing, broken }: { clock: Clock; x: number; y: number; swing: boolean; broken: boolean }) {
  const sway = useDerivedValue(() => [{ rotate: Math.sin(t(clock) * 1.1) * 0.18 }])
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      <Path path="M -6 0 L -4 -80 L 4 -80 L 8 0 Z" color="#7A5032" />
      <Path path="M 0 -66 L -40 -78" color="#7A5032" style="stroke" strokeWidth={5} strokeCap="round" />
      <Circle cx={-10} cy={-96} r={30} color="#5E9A49" />
      <Circle cx={16} cy={-90} r={24} color="#6FAE55" />
      <Circle cx={-34} cy={-84} r={20} color="#6FAE55" />
      {swing && (
        <Group transform={broken ? [{ rotate: 0.6 }] : sway} origin={vec(-32, -76)} opacity={broken ? 0.5 : 1}>
          <Path path="M -38 -76 L -38 -26 M -26 -76 L -26 -26" color="#D9C29A" style="stroke" strokeWidth={1.5} />
          <RoundedRect x={-42} y={-28} width={20} height={5} r={2} color="#9C6B3E" />
        </Group>
      )}
    </Group>
  )
}

export function Clover({ x, y, broken }: { x: number; y: number; broken: boolean }) {
  const leaves = [
    [-18, -2],
    [-8, -6],
    [4, -1],
    [14, -5],
    [-2, 4],
    [22, 2],
  ]
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]} opacity={broken ? 0.5 : 1}>
      <Oval x={-28} y={-8} width={60} height={14} color="#5C9A45" opacity={0.6} />
      {leaves.map(([lx, ly], i) => (
        <Group key={i}>
          <Circle cx={lx - 2.5} cy={ly} r={3} color="#3F8A3A" />
          <Circle cx={lx + 2.5} cy={ly} r={3} color="#3F8A3A" />
          <Circle cx={lx} cy={ly - 3.5} r={3} color="#48963F" />
        </Group>
      ))}
    </Group>
  )
}

export function Flowers({ x, y, broken }: { x: number; y: number; broken: boolean }) {
  const cols = ['#F7A1C4', '#FFD166', '#9AD0F5', '#FF8C6B', '#C9A3F2', '#FFFFFF']
  return (
    <Group transform={fallen(broken, x, y)} opacity={broken ? 0.55 : 1}>
      <Oval x={-30} y={-6} width={62} height={12} color="#7A5032" opacity={0.7} />
      {Array.from({ length: 9 }, (_, i) => {
        const fx = -24 + i * 6
        const fy = -10 - ((i * 7) % 3) * 4
        return (
          <Group key={i}>
            <Path path={`M ${fx} -2 L ${fx} ${fy}`} color="#4E8A3E" style="stroke" strokeWidth={1.5} />
            <Circle cx={fx} cy={fy} r={3.6} color={cols[i % cols.length]} />
            <Circle cx={fx} cy={fy} r={1.3} color="#FFE38A" />
          </Group>
        )
      })}
    </Group>
  )
}

export function Post({ x, y, broken }: { x: number; y: number; broken: boolean }) {
  return (
    <Group transform={fallen(broken, x, y)} opacity={broken ? 0.55 : 1}>
      <Rect x={-3} y={-92} width={6} height={92} color="#7A5032" />
      <RoundedRect x={-14} y={-96} width={28} height={6} r={2} color="#9C6B3E" />
      <Path path="M -3 -40 L -14 -10 M 3 -40 L 14 -10" color="#6E4426" style="stroke" strokeWidth={2} />
    </Group>
  )
}

export function Branch({ clock, y, W, broken }: { clock: Clock; y: number; W: number; broken: boolean }) {
  const sway = useDerivedValue(() => [{ rotate: Math.sin(t(clock) * 0.8) * 0.015 }])
  return (
    <Group transform={broken ? [{ rotate: 0.15 }] : sway} origin={vec(0, y)} opacity={broken ? 0.55 : 1}>
      <Path path={`M -10 ${y - 20} C ${W * 0.12} ${y - 10} ${W * 0.2} ${y + 6} ${W * 0.32} ${y + 2}`} color="#6E4426" style="stroke" strokeWidth={7} strokeCap="round" />
      <Circle cx={W * 0.08} cy={y - 26} r={14} color="#5E9A49" />
      <Circle cx={W * 0.2} cy={y - 8} r={10} color="#6FAE55" />
      <Circle cx={W * 0.3} cy={y - 6} r={8} color="#5E9A49" />
    </Group>
  )
}

export function Stones({ x, y, broken }: { x: number; y: number; broken: boolean }) {
  const st = [
    [0, 0, 22],
    [30, -12, 18],
    [56, -26, 20],
    [84, -34, 16],
  ]
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]} opacity={broken ? 0.5 : 1}>
      {st.map(([sx, sy, w], i) => (
        <Group key={i}>
          <Oval x={sx - w / 2} y={sy - 5} width={w} height={10} color="#A39C92" />
          <Oval x={sx - w / 2 + 3} y={sy - 5} width={w - 8} height={5} color="#C4BDB2" />
        </Group>
      ))}
    </Group>
  )
}

/** A rock-rimmed hot spring with drifting steam; the straw mat sits beside it. */
export function HotSpring({ clock, x, y, mat, matBroken }: { clock: Clock; x: number; y: number; mat: boolean; matBroken: boolean }) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      {mat && (
        <Group opacity={matBroken ? 0.5 : 1} transform={matBroken ? [{ rotate: 0.3 }] : []}>
          <RoundedRect x={-86} y={2} width={36} height={12} r={3} color="#D9B56E" />
          <Path path="M -82 8 L -54 8" color="#B8924E" style="stroke" strokeWidth={1.4} />
        </Group>
      )}
      <Oval x={-62} y={-18} width={124} height={38} color="#8E8A82" />
      <Oval x={-55} y={-14} width={110} height={30}>
        <LinearGradient start={vec(0, -14)} end={vec(0, 16)} colors={['#BDE7EC', '#8CCAD4']} />
      </Oval>
      {[0, 1, 2, 3].map((i) => (
        <Steam key={i} clock={clock} i={i} />
      ))}
    </Group>
  )
}

function Steam({ clock, i }: { clock: Clock; i: number }) {
  const p = (v: number) => {
    'worklet'
    return (((v * 0.18 + i / 4) % 1) + 1) % 1
  }
  const tr = useDerivedValue(() => {
    const k = p(t(clock))
    return [{ translateX: -30 + i * 20 + Math.sin(k * 6 + i) * 6 }, { translateY: -8 - k * 50 }, { scale: 0.6 + k }]
  })
  const o = useDerivedValue(() => {
    const k = p(t(clock))
    return Math.min(1, k * 5) * (1 - k) * 0.6
  })
  return (
    <Group transform={tr} opacity={o}>
      <Circle cx={0} cy={0} r={9} color="white" />
    </Group>
  )
}

/** Bamboo stalks rising behind the far bank. */
export function Bamboo({ clock, x0, x1, base, top }: { clock: Clock; x0: number; x1: number; base: number; top: number }) {
  const n = 7
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Stalk key={i} clock={clock} x={x0 + ((x1 - x0) * i) / (n - 1)} base={base} top={top + ((i * 37) % 40)} i={i} />
      ))}
    </>
  )
}

function Stalk({ clock, x, base, top, i }: { clock: Clock; x: number; base: number; top: number; i: number }) {
  const sway = useDerivedValue(() => [{ rotate: Math.sin(t(clock) * 0.6 + i) * 0.025 }])
  const joints = Math.floor((base - top) / 26)
  return (
    <Group transform={sway} origin={vec(x, base)}>
      <Rect x={x - 3.5} y={top} width={7} height={base - top} color={i % 2 ? '#7DB55A' : '#6AA34C'} />
      {Array.from({ length: joints }, (_, k) => (
        <Rect key={k} x={x - 4.5} y={top + 20 + k * 26} width={9} height={2.5} color="#4F8A3A" />
      ))}
      <Path path={`M ${x} ${top + 10} q 14 -6 20 4 q -12 2 -20 -4`} color="#5E9A49" />
      <Path path={`M ${x} ${top + 30} q -14 -6 -20 4 q 12 2 20 -4`} color="#5E9A49" />
    </Group>
  )
}

/** A waterfall tumbling off the hills, over the far bank and into the pond. */
export function Waterfall({ clock, x, top, bottom }: { clock: Clock; x: number; top: number; bottom: number }) {
  const flow = useDerivedValue(() => [{ translateY: (t(clock) * 46) % 18 }])
  const h = bottom - top
  const fall = `M ${x - 10} ${top} C ${x - 12} ${top + h * 0.4} ${x - 16} ${top + h * 0.8} ${x - 20} ${bottom} L ${x + 20} ${bottom} C ${x + 16} ${top + h * 0.8} ${x + 12} ${top + h * 0.4} ${x + 10} ${top} Z`
  return (
    <Group>
      <Path path={fall}>
        <LinearGradient start={vec(0, top)} end={vec(0, bottom)} colors={['#CDEFF600', '#CDEFF6', '#8FD0E2']} positions={[0, 0.25, 1]} />
      </Path>
      <Group clip={fall} opacity={0.9}>
        <Group transform={flow}>
          {Array.from({ length: Math.ceil(h / 18) + 2 }, (_, k) => (
            <Path
              key={k}
              path={`M ${x - 8} ${top - 18 + k * 18} l -1 8 M ${x + 2} ${top - 12 + k * 18} l 0 9 M ${x + 9} ${top - 16 + k * 18} l 1 7`}
              color="white"
              style="stroke"
              strokeWidth={1.8}
              strokeCap="round"
              opacity={0.75}
            />
          ))}
        </Group>
      </Group>
      <Oval x={x - 34} y={bottom - 7} width={68} height={14} color="white" opacity={0.8} />
      <Circle cx={x - 14} cy={bottom - 4} r={6} color="white" opacity={0.7} />
      <Circle cx={x + 16} cy={bottom - 5} r={7} color="white" opacity={0.7} />
    </Group>
  )
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

/** Falling snow, blossom petals or leaves, depending on the season. */
export function Particles({ clock, W, H, season }: { clock: Clock; W: number; H: number; season: Season }) {
  if (season === 'summer') return null
  return (
    <>
      {Array.from({ length: season === 'winter' ? 26 : 12 }, (_, i) => (
        <Flake key={i} clock={clock} i={i} W={W} H={H} season={season} />
      ))}
    </>
  )
}

function Flake({ clock, i, W, H, season }: { clock: Clock; i: number; W: number; H: number; season: Season }) {
  const speed = season === 'winter' ? 26 + (i % 5) * 6 : 18 + (i % 4) * 5
  const tr = useDerivedValue(() => {
    const s = t(clock)
    const y = ((s * speed + i * 97) % (H + 40)) - 20
    const x = ((i * 61) % W) + Math.sin(s * 0.8 + i) * 18
    return [{ translateX: x }, { translateY: y }, { rotate: s * (i % 2 ? 1 : -1) }]
  })
  if (season === 'winter') return <Group transform={tr}><Circle cx={0} cy={0} r={1.6 + (i % 3) * 0.7} color="white" opacity={0.9} /></Group>
  const color = season === 'spring' ? (i % 2 ? '#F9C6D3' : '#F4A9BE') : i % 2 ? '#E8893A' : '#D06A2C'
  return (
    <Group transform={tr}>
      <Oval x={-4} y={-2.5} width={8} height={5} color={color} />
    </Group>
  )
}

export function Fireflies({ clock, W, H }: { clock: Clock; W: number; H: number }) {
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => (
        <Firefly key={i} clock={clock} i={i} W={W} H={H} />
      ))}
    </>
  )
}

function Firefly({ clock, i, W, H }: { clock: Clock; i: number; W: number; H: number }) {
  const cx = useDerivedValue(() => ((i * 71) % W) + Math.sin(clock.value / 1700 + i) * 18)
  const cy = useDerivedValue(() => H * 0.42 + ((i * 113) % (H * 0.5)) + Math.cos(clock.value / 1300 + i * 2) * 12)
  const o = useDerivedValue(() => Math.max(0, Math.sin(clock.value / 600 + i * 1.9)))
  return <Circle cx={cx} cy={cy} r={2.4} color="#FFF3A0" opacity={o} />
}
