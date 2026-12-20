import { memo, useEffect, useMemo } from 'react'
import { Canvas, Circle, Group, LinearGradient, Path, Rect, useClock, vec } from '@shopify/react-native-skia'
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { hasDecor, type PondState } from 'src/common/core/capybara'
import type { CapyPlace, Scene } from 'src/game/layout'
import { Capybara } from './Critters'
import { Accessory, Guest } from './Guests'
import {
  Bamboo,
  Branch,
  Bridge,
  Clover,
  Cloud,
  Dock,
  Fireflies,
  Flowers,
  HotSpring,
  Lanterns,
  LilyPad,
  Log,
  Particles,
  Post,
  Reeds,
  Ripples,
  Stones,
  SwingTree,
  Twinkle,
  Waterfall,
  type Season,
} from './Scenery'

export type Mood = 'day' | 'dusk' | 'night'

/** Time of day from the real clock. */
export function moodAt(date: Date): Mood {
  const h = date.getHours()
  if (h >= 7 && h < 17) return 'day'
  if ((h >= 17 && h < 19) || (h >= 5 && h < 7)) return 'dusk'
  return 'night'
}

/** Season from the real calendar (northern hemisphere). */
export function seasonAt(date: Date): Season {
  const m = date.getMonth()
  if (m === 11 || m <= 1) return 'winter'
  if (m <= 4) return 'spring'
  if (m <= 7) return 'summer'
  return 'autumn'
}

const SKY: Record<Mood, { sky: [string, string]; sun: string; tint: string; tintOpacity: number }> = {
  day: { sky: ['#8FD3EE', '#E4F5F4'], sun: '#FFE38A', tint: '#000000', tintOpacity: 0 },
  dusk: { sky: ['#F29F7A', '#FCDDA8'], sun: '#FFD07A', tint: '#FF8A4C', tintOpacity: 0.12 },
  night: { sky: ['#141B38', '#34416F'], sun: '#F4F1DC', tint: '#0B1640', tintOpacity: 0.4 },
}

type Land = { hills: [string, string]; grass: [string, string]; water: [string, string]; reed: string; pad: string }
const LAND: Record<Season, Land> = {
  spring: { hills: ['#A6D394', '#7FB874'], grass: ['#94CE6B', '#66A84D'], water: ['#79C6D2', '#3F8FA7'], reed: '#5B8F3E', pad: '#5FA04A' },
  summer: { hills: ['#9CCB8E', '#76AE6E'], grass: ['#86C063', '#5F9E48'], water: ['#79C6D2', '#3F8FA7'], reed: '#5B8F3E', pad: '#5FA04A' },
  autumn: { hills: ['#D3A46A', '#B5844F'], grass: ['#C2B25A', '#998A40'], water: ['#7DBAC4', '#45869C'], reed: '#94783C', pad: '#7E9A45' },
  winter: { hills: ['#E4ECF1', '#C8D5DE'], grass: ['#E6EFE8', '#C6D8CB'], water: ['#8DBCCF', '#4F7E9B'], reed: '#8A9A7E', pad: '#6E9466' },
}

function mix(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k)
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`
}

const SPRING_WATER: [string, string] = ['#BDE7EC', '#8CCAD4']
export const PADDLE_MS = 6500

/** A capybara paddling right across the pond with a duckling in its wake. */
function Paddler({ clock, start, W, y, water, accessory }: { clock: SharedValue<number>; start: SharedValue<number>; W: number; y: number; water: [string, string]; accessory?: string }) {
  const tr = useDerivedValue(() => {
    const p = start.value < 0 ? 2 : (clock.value - start.value) / PADDLE_MS
    const x = p > 1 ? -9999 : -140 + (W + 280) * p
    return [{ translateX: x }, { translateY: y }, { scale: 0.62 }]
  })
  const wake = useDerivedValue(() => 0.25 + 0.2 * Math.sin(clock.value / 200))
  return (
    <Group transform={tr}>
      <Path path="M -100 -40 Q -160 -30 -230 -20 M -100 -52 Q -170 -60 -240 -70" color="white" style="stroke" strokeWidth={3} strokeCap="round" opacity={wake} />
      <Group transform={[{ translateX: -150 }, { translateY: -44 }, { scale: 1.5 }]}>
        <Guest species="duckling" clock={clock} phase={3} />
      </Group>
      <Capybara clock={clock} phase={7} pose="swim" water={water} head={accessory ? <Accessory kind={accessory} /> : undefined} />
    </Group>
  )
}

export const Pond = memo(function Pond({
  pond,
  scene,
  mood,
  season,
  paddle,
}: {
  pond: PondState
  scene: Scene
  mood: Mood
  season: Season
  /** Bumped each time the player goes paddling: a capybara swims across. */
  paddle?: number
}) {
  const clock = useClock()
  const paddleStart = useSharedValue(-1)
  useEffect(() => {
    if (paddle) paddleStart.value = clock.value
  }, [paddle, clock, paddleStart])
  const { W, H, horizon, shore } = scene
  const sky = SKY[mood]
  const land = LAND[season]
  const waterAt = (y: number) => mix(land.water[0], land.water[1], Math.max(0, Math.min(1, (y - shore) / (H - shore))))
  const night = mood === 'night'
  const broken = (d: keyof PondState['decor']) => !!pond.decor[d]?.broken
  const has = (d: keyof PondState['decor']) => !!pond.decor[d]

  const shapes = useMemo(() => {
    const far = `M 0 ${horizon + 10} C ${W * 0.25} ${horizon - 40} ${W * 0.45} ${horizon - 10} ${W * 0.62} ${horizon - 30} C ${W * 0.8} ${horizon - 48} ${W * 0.95} ${horizon - 10} ${W} ${horizon} L ${W} ${shore} L 0 ${shore} Z`
    const snow = `M ${W * 0.5} ${horizon - 16} C ${W * 0.56} ${horizon - 30} ${W * 0.66} ${horizon - 40} ${W * 0.76} ${horizon - 40} C ${W * 0.84} ${horizon - 38} ${W * 0.88} ${horizon - 28} ${W * 0.84} ${horizon - 24} C ${W * 0.74} ${horizon - 30} ${W * 0.62} ${horizon - 20} ${W * 0.5} ${horizon - 16} Z`
    const near = `M 0 ${horizon + 20} C ${W * 0.3} ${horizon - 6} ${W * 0.6} ${horizon + 26} ${W} ${horizon + 6} L ${W} ${shore} L 0 ${shore} Z`
    const bank = `M 0 ${horizon + 34} C ${W * 0.3} ${horizon + 26} ${W * 0.7} ${horizon + 40} ${W} ${horizon + 30} L ${W} ${shore - 6} C ${W * 0.7} ${shore + 14} ${W * 0.3} ${shore - 16} 0 ${shore + 6} Z`
    const front = `M ${W * 0.18} ${H} C ${W * 0.2} ${H * 0.85} ${W * 0.45} ${H * 0.8} ${W * 0.7} ${H * 0.81} C ${W * 0.9} ${H * 0.815} ${W} ${H * 0.79} ${W} ${H * 0.77} L ${W} ${H} Z`
    return { far, snow, near, bank, front }
  }, [W, H, horizon, shore])

  const cloud = useDerivedValue(() => [{ translateX: (((clock.value / 1000) * 6) % (W + 200)) - 120 }])
  const stars = useMemo(
    () => Array.from({ length: 40 }, (_, i) => ({ x: (i * 97.3) % W, y: ((i * 53.7) % (horizon - 30)) + 8, r: 0.6 + ((i * 7) % 3) * 0.4 })),
    [W, horizon],
  )

  const far = scene.capys.filter((c) => c.y < shore + 10)
  const water = scene.capys.filter((c) => c.y >= shore + 10 && c.y < H * 0.82 && c.pose === 'swim')
  const near = scene.capys.filter((c) => !far.includes(c) && !water.includes(c)).sort((a, b) => a.y - b.y)
  const looseWater = scene.loose.filter((l) => l.r.species === 'koi' || l.r.species === 'frog')
  const looseLand = scene.loose.filter((l) => !looseWater.includes(l))

  const capy = (c: CapyPlace) => (
    <Group key={c.r.id} transform={[{ translateX: c.x }, { translateY: c.y }, { scale: c.scale }]}>
      <Capybara
        clock={clock}
        phase={c.r.id * 1.37}
        pose={c.pose}
        flip={c.flip}
        pool={!!c.spring}
        sleepy={c.r.personality === 'sleepy' || c.pose === 'lie' || (night && c.r.id % 2 === 0)}
        water={c.spring ? SPRING_WATER : [waterAt(c.y - 48 * c.scale), waterAt(c.y + 22 * c.scale)]}
        back={c.riders.map((rd, i) => (
          <Guest key={rd.r.id} species={rd.r.species} clock={clock} phase={rd.r.id * 0.83 + i} x={rd.x} y={rd.y} />
        ))}
        head={
          <>
            {c.r.accessory && <Accessory kind={c.r.accessory} />}
            {c.headRider && <Guest species={c.headRider.species} clock={clock} phase={c.headRider.id} x={80} y={c.r.accessory ? -118 : -111} />}
          </>
        }
      />
    </Group>
  )

  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      {/* sky */}
      <Rect x={0} y={0} width={W} height={shore}>
        <LinearGradient start={vec(0, 0)} end={vec(0, horizon)} colors={sky.sky} />
      </Rect>
      {night && stars.map((s, i) => <Twinkle key={i} clock={clock} {...s} i={i} />)}
      <Circle cx={W * 0.78} cy={horizon * 0.42} r={night ? 22 : 30} color={sky.sun} opacity={0.95} />
      {night && <Circle cx={W * 0.78 + 9} cy={horizon * 0.42 - 6} r={19} color={sky.sky[0]} />}
      {!night && (
        <Group transform={cloud}>
          <Cloud x={0} y={horizon * 0.28} />
          <Cloud x={W * 0.55} y={horizon * 0.55} s={0.7} />
        </Group>
      )}

      {/* hills */}
      <Path path={shapes.far} color={land.hills[1]} />
      {season === 'winter' && <Path path={shapes.snow} color="white" opacity={0.9} />}
      <Path path={shapes.near} color={land.hills[0]} />
      {pond.biomes >= 3 && <Bamboo clock={clock} x0={W * 0.02} x1={W * 0.3} base={horizon + 40} top={horizon - 90} />}

      {/* water */}
      <Rect x={0} y={shore - 20} width={W} height={H - shore + 20}>
        <LinearGradient start={vec(0, shore)} end={vec(0, H)} colors={land.water} />
      </Rect>
      <Ripples clock={clock} W={W} H={H} shore={shore} />

      {/* far bank */}
      <Path path={shapes.bank}>
        <LinearGradient start={vec(0, horizon + 26)} end={vec(0, shore + 10)} colors={land.grass} />
      </Path>
      {pond.biomes >= 5 && <Waterfall clock={clock} x={W * 0.66} top={horizon - 44} bottom={shore + 6} />}
      {has('post') && <Post x={W * 0.4} y={shore - 10} broken={broken('post')} />}
      <SwingTree clock={clock} x={W * 0.93} y={shore - 6} swing={has('swing')} broken={broken('swing')} />
      {has('clover') && <Clover x={W * 0.47} y={shore - 6} broken={broken('clover')} />}
      {has('flowers') && <Flowers x={W * 0.57} y={shore - 6} broken={broken('flowers')} />}
      {has('lanterns') && <Lanterns clock={clock} x0={W * 0.06} x1={W * 0.42} y={horizon + 4} night={night} broken={broken('lanterns')} />}
      {pond.biomes >= 4 && <HotSpring clock={clock} x={W * 0.84} y={shore - 14} mat={has('mat')} matBroken={broken('mat')} />}
      <Reeds clock={clock} x={W * 0.06} y={shore + 4} color={land.reed} />
      {pond.biomes >= 2 && <Reeds clock={clock} x={W * 0.2} y={shore} color={land.reed} n={3} h={40} />}
      <Reeds clock={clock} x={W * 0.86} y={shore - 2} color={land.reed} n={4} />

      {far.map(capy)}

      {/* in the water */}
      {(has('lilypads') ? scene.pads : scene.pads.slice(1, 2)).map((p, i) => (
        <LilyPad key={i} x={p.x} y={p.y} s={p.s} flower={p.flower} color={land.pad} />
      ))}
      {has('log') && <Log x={W * 0.2} y={shore + 30} broken={broken('log')} />}
      {has('stones') && <Stones x={W * 0.06} y={H * 0.86} broken={broken('stones')} />}
      {pond.biomes >= 2 && <Reeds clock={clock} x={W * 0.04} y={H * 0.8} color={land.reed} n={4} h={44} />}
      {looseWater.map((l) => (
        <Group key={l.r.id} transform={[{ translateX: l.x }, { translateY: l.y }, { scale: l.scale }]}>
          <Guest species={l.r.species} clock={clock} phase={l.r.id} />
        </Group>
      ))}
      {water.map(capy)}
      {has('bridge') && <Bridge x={W * 0.84} y={H * 0.63} broken={broken('bridge')} />}
      {has('branch') && <Branch clock={clock} y={H * 0.56} W={W} broken={broken('branch')} />}

      <Paddler clock={clock} start={paddleStart} W={W} y={H * 0.75} water={[waterAt(H * 0.75 - 40), waterAt(H * 0.75 + 18)]} accessory={pond.residents.find((r) => r.species === 'capybara')?.accessory} />

      {/* near bank */}
      <Path path={shapes.front}>
        <LinearGradient start={vec(0, H * 0.82)} end={vec(0, H)} colors={land.grass} />
      </Path>
      {has('dock') && <Dock x={W * 0.24} y={H * 0.9} broken={broken('dock')} />}
      {pond.biomes >= 2 && <Reeds clock={clock} x={W * 0.97} y={H * 0.82} color={land.reed} n={3} h={46} />}
      {near.map(capy)}
      {looseLand.map((l) => (
        <Group key={l.r.id} transform={[{ translateX: l.x }, { translateY: l.y }, { scale: l.scale }]}>
          <Guest species={l.r.species} clock={clock} phase={l.r.id} />
        </Group>
      ))}

      {scene.visitor && (
        <Group transform={[{ translateX: scene.visitor.x }, { translateY: scene.visitor.y }, { scale: scene.visitor.scale }]}>
          <Guest species={scene.visitor.species} clock={clock} phase={5} />
        </Group>
      )}

      {sky.tintOpacity > 0 && <Rect x={0} y={0} width={W} height={H} color={sky.tint} opacity={sky.tintOpacity} />}
      {night && hasDecor(pond, 'lanterns') && <Lanterns clock={clock} x0={W * 0.06} x1={W * 0.42} y={horizon + 4} night broken={false} />}
      <Particles clock={clock} W={W} H={H} season={season} />
      {mood !== 'day' && <Fireflies clock={clock} W={W} H={H} />}
    </Canvas>
  )
})
