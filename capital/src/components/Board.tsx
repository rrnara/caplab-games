import { BlurMask, Canvas, Circle, Path } from '@shopify/react-native-skia'
import { useMemo, type ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import type { GameState, SquareKind } from 'src/common/core/capital'
import { colors, playerColors, squareStyle } from 'src/theme'

interface Props {
  game: GameState
  size: number
  /** Per player: unwrapped square index (keeps increasing across laps); fractional while hopping. */
  progress: SharedValue<number>[]
  /** Square to glow (where the current player just landed). */
  highlight: number | null
  /** Square colors (board theme). */
  palette?: Record<SquareKind, string>
  children?: ReactNode
}

const deg = (d: number) => (d * Math.PI) / 180

function arcPath(cx: number, cy: number, r: number, startDeg: number, sweepDeg: number) {
  const x1 = cx + r * Math.cos(deg(startDeg))
  const y1 = cy + r * Math.sin(deg(startDeg))
  const x2 = cx + r * Math.cos(deg(startDeg + sweepDeg))
  const y2 = cy + r * Math.sin(deg(startDeg + sweepDeg))
  return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`
}

export function Board({ game, size, progress, highlight, palette, children }: Props) {
  const n = game.board.length
  const ring = size * 0.14
  const r = size / 2 - ring / 2 - 10 // margin so the landing glow isn't clipped
  const c = size / 2
  const step = 360 / n
  const gap = 1.6

  const segments = useMemo(
    () =>
      game.board.map((kind, i) => {
        const center = -90 + i * step
        return {
          kind,
          path: arcPath(c, c, r, center - step / 2 + gap / 2, step - gap),
          x: c + r * Math.cos(deg(center)),
          y: c + r * Math.sin(deg(center)),
        }
      }),
    [game.board, c, r, step],
  )

  const inner = (r - ring / 2) * 2 - 8

  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Circle cx={c} cy={c} r={size / 2 - 2} color={colors.panel} />
        {segments.map((s, i) => (
          <Path key={i} path={s.path} style="stroke" strokeWidth={ring} color={(palette ?? {})[s.kind] ?? squareStyle[s.kind].color} opacity={0.85} />
        ))}
        {highlight !== null && (
          <Path path={segments[highlight].path} style="stroke" strokeWidth={ring + 4} color="white" opacity={0.55}>
            <BlurMask blur={5} style="solid" />
          </Path>
        )}
        <Circle cx={c} cy={c} r={r - ring / 2 - 2} color={colors.bg} />
      </Canvas>

      {segments.map((s, i) => (
        <Text key={i} style={[styles.icon, { left: s.x - 12, top: s.y - 12 }]}>
          {squareStyle[s.kind].emoji}
        </Text>
      ))}

      {game.players.map((p, i) => (
        <Token
          key={p.id}
          progress={progress[i]}
          n={n}
          center={c}
          radius={r - ring / 2 - 14}
          offsetDeg={(i - (game.players.length - 1) / 2) * 5}
          color={playerColors[i]}
          dimmed={p.status === 'bankrupt'}
        />
      ))}

      <View style={[styles.center, { width: inner, height: inner, left: c - inner / 2, top: c - inner / 2 }]}>
        {children}
      </View>
    </View>
  )
}

interface TokenProps {
  progress: SharedValue<number>
  n: number
  center: number
  radius: number
  offsetDeg: number
  color: string
  dimmed: boolean
}

const TOKEN = 20

function Token({ progress, n, center, radius, offsetDeg, color, dimmed }: TokenProps) {
  const style = useAnimatedStyle(() => {
    const t = progress.value
    const idx = ((t % n) + n) % n
    const a = ((-90 + idx * (360 / n) + offsetDeg) * Math.PI) / 180
    const frac = t - Math.floor(t)
    const hop = Math.sin(frac * Math.PI) * 16
    return {
      transform: [
        { translateX: center + radius * Math.cos(a) - TOKEN / 2 },
        { translateY: center + radius * Math.sin(a) - TOKEN / 2 - hop },
        { scale: 1 + Math.sin(frac * Math.PI) * 0.25 },
      ],
    }
  })
  return <Animated.View style={[styles.token, { backgroundColor: color, opacity: dimmed ? 0.3 : 1 }, style]} />
}

const styles = StyleSheet.create({
  icon: { position: 'absolute', width: 24, height: 24, fontSize: 17, textAlign: 'center', lineHeight: 24 },
  token: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: TOKEN,
    height: TOKEN,
    borderRadius: TOKEN / 2,
    borderWidth: 3,
    borderColor: colors.bg,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
})
