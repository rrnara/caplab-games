import { Circle, Group, Oval, Path, Rect, vec } from '@shopify/react-native-skia'
import { useDerivedValue, type SharedValue } from 'react-native-reanimated'
import type { SpeciesId } from 'src/common/core/capybara'
import { Duckling, Egret, Turtle } from './Critters'
import { fur } from 'src/theme'

type Clock = SharedValue<number>
type P = { clock: Clock; phase?: number; x?: number; y?: number }

const secs = (clock: Clock, phase: number) => {
  'worklet'
  return clock.value / 1000 + phase
}
const pulse = (t: number, every: number, dur: number) => {
  'worklet'
  const local = ((t % every) + every) % every
  return local < dur ? Math.sin((Math.PI * local) / dur) : 0
}
const at = (x = 0, y = 0) => [{ translateX: x }, { translateY: y }]

/** A frog sitting on its haunches, throat pulsing, with the odd little hop. */
export function Frog({ clock, phase = 0, x, y }: P) {
  const hop = useDerivedValue(() => [{ translateY: -pulse(secs(clock, phase), 7, 0.45) * 8 }])
  const throat = useDerivedValue(() => [{ scale: 1 + Math.max(0, Math.sin(secs(clock, phase) * 5)) * 0.25 }])
  return (
    <Group transform={at(x, y)}>
      <Group transform={hop}>
        <Oval x={-13} y={-7} width={10} height={7} color="#4F9440" />
        <Oval x={4} y={-7} width={10} height={7} color="#4F9440" />
        <Oval x={-10} y={-16} width={20} height={16} color="#6DB359" />
        <Group transform={throat} origin={vec(1, -4)}>
          <Oval x={-5} y={-8} width={12} height={7} color="#BFE3A0" />
        </Group>
        <Circle cx={-4} cy={-16} r={4.2} color="#6DB359" />
        <Circle cx={6} cy={-16} r={4.2} color="#6DB359" />
        <Circle cx={-3.4} cy={-16.6} r={2} color={fur.nose} />
        <Circle cx={6.6} cy={-16.6} r={2} color={fur.nose} />
        <Path path="M -4 -10 Q 1 -7 7 -10" color="#2F5E26" style="stroke" strokeWidth={1.2} strokeCap="round" />
      </Group>
    </Group>
  )
}

/** A butterfly drifting around an anchor point, wings flapping. */
export function Butterfly({ clock, phase = 0, x = 0, y = 0, range = 26 }: P & { range?: number }) {
  const drift = useDerivedValue(() => {
    const t = secs(clock, phase)
    return [{ translateX: x + Math.sin(t * 0.7) * range }, { translateY: y + Math.sin(t * 1.3) * range * 0.4 }]
  })
  const flap = useDerivedValue(() => [{ scaleX: 0.25 + 0.75 * Math.abs(Math.sin(secs(clock, phase) * 9)) }])
  return (
    <Group transform={drift}>
      <Group transform={flap} origin={vec(0, 0)}>
        <Oval x={-11} y={-10} width={11} height={10} color="#F39C3D" />
        <Oval x={0} y={-10} width={11} height={10} color="#F39C3D" />
        <Oval x={-9} y={-1} width={8} height={7} color="#E07A2C" />
        <Oval x={1} y={-1} width={8} height={7} color="#E07A2C" />
        <Circle cx={-6} cy={-6} r={1.6} color="#FFF3D6" />
        <Circle cx={6} cy={-6} r={1.6} color="#FFF3D6" />
      </Group>
      <Rect x={-0.9} y={-9} width={1.8} height={14} color="#3B2414" />
    </Group>
  )
}

/** A koi gliding back and forth just under the surface. */
export function Koi({ clock, phase = 0, x = 0, y = 0, range = 40 }: P & { range?: number }) {
  const swim = useDerivedValue(() => {
    const t = secs(clock, phase) * 0.35
    return [{ translateX: x + Math.sin(t) * range }, { translateY: y + Math.sin(t * 2) * 4 }, { scaleX: Math.cos(t) >= 0 ? 1 : -1 }]
  })
  const tail = useDerivedValue(() => [{ rotate: Math.sin(secs(clock, phase) * 6) * 0.3 }])
  return (
    <Group transform={swim} opacity={0.88}>
      <Group transform={tail} origin={vec(-12, 0)}>
        <Path path="M -12 0 L -22 -7 L -20 0 L -22 7 Z" color="#F7F1E8" />
      </Group>
      <Oval x={-14} y={-6} width={30} height={12} color="#F7F1E8" />
      <Oval x={-4} y={-6} width={12} height={8} color="#F2762E" />
      <Oval x={-12} y={-3} width={7} height={6} color="#F2762E" />
      <Circle cx={11} cy={-1.5} r={1.2} color={fur.nose} />
    </Group>
  )
}

/** A rabbit sitting up, nose wiggling, ears twitching now and then. */
export function Rabbit({ clock, phase = 0, x, y }: P) {
  const ear = useDerivedValue(() => [{ rotate: -pulse(secs(clock, phase), 5.2, 0.35) * 0.4 }])
  const nose = useDerivedValue(() => [{ translateY: Math.sin(secs(clock, phase) * 12) * 0.6 }])
  return (
    <Group transform={at(x, y)}>
      <Circle cx={-13} cy={-8} r={5} color="#F7F3EE" />
      <Oval x={-14} y={-20} width={26} height={20} color="#C9B29B" />
      <Oval x={-4} y={-4} width={10} height={5} color="#B59A80" />
      <Group transform={ear} origin={vec(6, -30)}>
        <Oval x={1} y={-50} width={7} height={22} color="#C9B29B" />
        <Oval x={3} y={-46} width={3} height={15} color="#EFB7B0" />
      </Group>
      <Oval x={8} y={-49} width={7} height={22} color="#BFA68D" />
      <Circle cx={10} cy={-28} r={10} color="#C9B29B" />
      <Circle cx={13} cy={-30} r={1.6} color={fur.nose} />
      <Group transform={nose}>
        <Circle cx={19.5} cy={-26} r={1.6} color="#E88E8E" />
      </Group>
    </Group>
  )
}

type MonkeyLook = { body: string; face: string; cap: string; tail: boolean }
const CAPUCHIN: MonkeyLook = { body: '#5B3A26', face: '#F1D9B5', cap: '#3A2416', tail: true }
const SNOWMONKEY: MonkeyLook = { body: '#C2B39E', face: '#E8968A', cap: '#AE9E88', tail: false }

/** A monkey sitting with its arms round its knees. */
export function Monkey({ clock, phase = 0, x, y, look = CAPUCHIN }: P & { look?: MonkeyLook }) {
  const tilt = useDerivedValue(() => [{ rotate: Math.sin(secs(clock, phase) * 0.9) * 0.1 }])
  const tail = useDerivedValue(() => [{ rotate: Math.sin(secs(clock, phase) * 1.3) * 0.15 }])
  return (
    <Group transform={at(x, y)}>
      {look.tail && (
        <Group transform={tail} origin={vec(-8, -6)}>
          <Path path="M -8 -6 C -24 -4 -26 -22 -16 -26" color={look.body} style="stroke" strokeWidth={3.5} strokeCap="round" />
        </Group>
      )}
      <Oval x={-11} y={-24} width={22} height={24} color={look.body} />
      <Oval x={-6} y={-6} width={14} height={7} color={look.body} />
      <Group transform={tilt} origin={vec(1, -26)}>
        <Circle cx={-9} cy={-33} r={4} color={look.body} />
        <Circle cx={11} cy={-33} r={4} color={look.body} />
        <Circle cx={1} cy={-33} r={10.5} color={look.body} />
        <Oval x={-6} y={-36} width={14} height={12} color={look.face} />
        <Oval x={-6} y={-44} width={14} height={7} color={look.cap} />
        <Circle cx={-2} cy={-31} r={1.5} color={fur.nose} />
        <Circle cx={4} cy={-31} r={1.5} color={fur.nose} />
        <Path path="M -1 -27 Q 1 -25.5 3 -27" color={fur.nose} style="stroke" strokeWidth={1} strokeCap="round" />
      </Group>
    </Group>
  )
}

/** A ginger cat curled into a loaf, eyes closed, breathing slowly. */
export function Cat({ clock, phase = 0, x, y }: P) {
  const breathe = useDerivedValue(() => [{ scaleY: 1 + Math.sin(secs(clock, phase) * 1.2) * 0.04 }])
  const tail = useDerivedValue(() => [{ rotate: pulse(secs(clock, phase), 4, 0.8) * 0.25 }])
  return (
    <Group transform={at(x, y)}>
      <Group transform={tail} origin={vec(-16, -4)}>
        <Path path="M -16 -4 C -26 -2 -24 6 -12 3" color="#D9883E" style="stroke" strokeWidth={4} strokeCap="round" />
      </Group>
      <Group transform={breathe} origin={vec(0, 0)}>
        <Oval x={-18} y={-16} width={34} height={17} color="#E8A25A" />
        <Path path="M -8 -15 L -6 -6 M -1 -16 L 0 -6 M 6 -15 L 5 -7" color="#C97A33" style="stroke" strokeWidth={2} strokeCap="round" />
        <Path path="M 6 -20 L 8 -30 L 13 -22 Z M 16 -22 L 21 -30 L 22 -19 Z" color="#E8A25A" />
        <Circle cx={14} cy={-16} r={8.5} color="#E8A25A" />
        <Path path="M 9.5 -17 Q 11.5 -15.5 13.5 -17 M 15.5 -17 Q 17.5 -15.5 19.5 -17" color={fur.nose} style="stroke" strokeWidth={1.2} strokeCap="round" />
        <Circle cx={14.5} cy={-13.5} r={1.1} color="#E88E8E" />
      </Group>
    </Group>
  )
}

type BirdLook = { body: string; belly: string; head: string; face?: string; beak: string; beakLen: number }
const KINGFISHER: BirdLook = { body: '#2E8FD0', belly: '#F08A3C', head: '#2E8FD0', beak: '#2B2B2B', beakLen: 11 }
const CARACARA: BirdLook = { body: '#7A5434', belly: '#F1E2C4', head: '#F1E2C4', face: '#F29A4A', beak: '#E3C27A', beakLen: 6 }

/** A small perching bird that bobs its head and pecks now and then. */
export function Bird({ clock, phase = 0, x, y, look = KINGFISHER }: P & { look?: BirdLook }) {
  const peck = useDerivedValue(() => {
    const t = secs(clock, phase)
    return [{ rotate: pulse(t, 3.4, 0.5) * 0.7 + Math.sin(t * 1.1) * 0.06 }]
  })
  const big = look === CARACARA ? 1.25 : 1
  return (
    <Group transform={[...at(x, y), { scale: big }]}>
      <Path path="M -1 0 L 0 -6 M 3 0 L 3 -6" color="#F2C14E" style="stroke" strokeWidth={1.6} strokeCap="round" />
      <Path path="M -12 -12 L -20 -8 L -11 -8 Z" color={look.body} />
      <Oval x={-12} y={-18} width={20} height={13} color={look.body} />
      <Oval x={-4} y={-14} width={11} height={8} color={look.belly} />
      <Group transform={peck} origin={vec(4, -16)}>
        <Circle cx={6} cy={-20} r={6} color={look.head} />
        {look.face && <Oval x={7} y={-22} width={6} height={5} color={look.face} />}
        <Path path={`M 11 -21.5 L ${11 + look.beakLen} -19.5 L 11 -18 Z`} color={look.beak} />
        <Circle cx={8} cy={-21.5} r={1.3} color={fur.nose} />
      </Group>
    </Group>
  )
}

/** Any guest species, drawn standing on (x, y). */
export function Guest({ species, clock, phase = 0, x = 0, y = 0 }: P & { species: SpeciesId }) {
  switch (species) {
    case 'duckling':
      return <Duckling clock={clock} phase={phase} x={x} y={y} />
    case 'turtle':
      return <Turtle clock={clock} phase={phase} x={x} y={y} />
    case 'egret':
      return <Egret clock={clock} phase={phase} x={x} y={y} />
    case 'frog':
      return <Frog clock={clock} phase={phase} x={x} y={y} />
    case 'butterfly':
      return <Butterfly clock={clock} phase={phase} x={x} y={y - 20} range={8} />
    case 'koi':
      return <Koi clock={clock} phase={phase} x={x} y={y - 4} range={10} />
    case 'rabbit':
      return <Rabbit clock={clock} phase={phase} x={x} y={y} />
    case 'capuchin':
      return <Monkey clock={clock} phase={phase} x={x} y={y} />
    case 'snowmonkey':
      return <Monkey clock={clock} phase={phase} x={x} y={y} look={SNOWMONKEY} />
    case 'cat':
      return <Cat clock={clock} phase={phase} x={x} y={y} />
    case 'kingfisher':
      return <Bird clock={clock} phase={phase} x={x} y={y} />
    case 'caracara':
      return <Bird clock={clock} phase={phase} x={x} y={y} look={CARACARA} />
    default:
      return null
  }
}

/** Little things a capybara can wear, drawn in its head's coordinates. */
export function Accessory({ kind }: { kind: string }) {
  switch (kind) {
    case 'flower crown':
    case 'daisy chain': {
      const daisy = kind === 'daisy chain'
      const cols = daisy ? ['#FFFFFF'] : ['#F7A1C4', '#FFD166', '#9AD0F5', '#F7A1C4', '#FFB37A']
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const cx = 58 + i * 10
            const cy = -108 - Math.sin((i / 4) * Math.PI) * 5
            return (
              <Group key={i}>
                <Circle cx={cx} cy={cy} r={4.2} color={cols[i % cols.length]} />
                <Circle cx={cx} cy={cy} r={1.6} color={daisy ? '#FFD166' : '#FFF6E0'} />
              </Group>
            )
          })}
        </>
      )
    }
    case 'leaf hat':
      return (
        <>
          <Path path="M 66 -110 C 70 -128 96 -130 100 -112 C 90 -116 76 -116 66 -110 Z" color="#6FA35A" />
          <Path path="M 70 -112 C 80 -120 92 -121 98 -113" color="#4E7F3E" style="stroke" strokeWidth={1.4} />
        </>
      )
    case 'tiny scarf':
      return (
        <>
          <Path path="M 44 -78 C 52 -66 64 -60 74 -58" color="#E5564B" style="stroke" strokeWidth={9} strokeCap="round" />
          <Path path="M 52 -68 L 46 -50 L 55 -52 Z" color="#C9443B" />
        </>
      )
    case 'yuzu hat':
      return (
        <>
          <Circle cx={82} cy={-117} r={9} color="#F7CE3E" />
          <Circle cx={79} cy={-120} r={2} color="#FFE68A" />
          <Path path="M 83 -126 C 88 -132 94 -130 95 -127 C 90 -125 86 -125 83 -126 Z" color="#6FA35A" />
        </>
      )
    case 'acorn cap':
      return (
        <>
          <Path path="M 68 -110 C 70 -124 96 -124 98 -110 Z" color="#8A5A2E" />
          <Path path="M 72 -114 L 94 -114 M 70 -110.5 L 96 -110.5" color="#6E4524" style="stroke" strokeWidth={1.2} />
          <Rect x={81.5} y={-128} width={3} height={6} color="#6E4524" />
        </>
      )
    default:
      return null
  }
}

/** Size class for riding on a capybara's back: small things fit three abreast. */
export const RIDER_SIZE: Partial<Record<SpeciesId, number>> = {
  duckling: 1,
  kingfisher: 1,
  turtle: 1.5,
  egret: 1.5,
  caracara: 1.5,
  capuchin: 2,
  cat: 2,
  snowmonkey: 2,
}
