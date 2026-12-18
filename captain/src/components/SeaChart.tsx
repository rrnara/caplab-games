import { Canvas, Circle, DashPathEffect, Group, LinearGradient, Path, RadialGradient, Rect, vec } from '@shopify/react-native-skia'
import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import type { GameState } from 'src/common/core/captain'
import { labelAbove, portPoint, routePoint, routeSvg } from 'src/game/chart'
import { colors, colorOf } from 'src/theme'

interface Props {
  game: GameState
  width: number
  height: number
  ships: { x: SharedValue<number>; y: SharedValue<number> }[]
  /** Ports you can set course for right now (glow and tap). */
  courseOptions?: string[]
  onPickPort?: (portId: string) => void
  /** Cargo destinations to badge: port id → emojis. */
  destinations?: Record<string, string>
  /** Whose ship to ring. */
  activeId?: string
}

export function SeaChart({ game, width: w, height: h, ships, courseOptions = [], onPickPort, destinations = {}, activeId }: Props) {
  const routes = useMemo(
    () =>
      game.routes.map((r) => ({
        r,
        svg: routeSvg(game, r, w, h),
        cells: r.cells
          .map((kind, i) => ({ kind, i, pt: routePoint(game, r, i, w, h) }))
          .filter((c) => c.i > 0 && c.i < r.length),
      })),
    [game.routes, w, h, game],
  )
  const ports = useMemo(() => game.ports.map((p) => ({ p, pt: portPoint(p, w, h) })), [game.ports, w, h])

  return (
    <View style={{ width: w, height: h, borderRadius: 18, overflow: 'hidden' }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={w} height={h}>
          <LinearGradient start={vec(0, 0)} end={vec(0, h)} colors={['#0D4A72', colors.seaDeep]} />
        </Rect>
        {/* Soft light patches on the water */}
        <Circle cx={w * 0.3} cy={h * 0.3} r={w * 0.5} opacity={0.25}>
          <RadialGradient c={vec(w * 0.3, h * 0.3)} r={w * 0.5} colors={['#3FA7D6', 'transparent']} />
        </Circle>
        <Circle cx={w * 0.8} cy={h * 0.75} r={w * 0.45} opacity={0.2}>
          <RadialGradient c={vec(w * 0.8, h * 0.75)} r={w * 0.45} colors={['#3FA7D6', 'transparent']} />
        </Circle>
        {routes.map(({ r, svg }) => (
          <Path key={r.id} path={svg} style="stroke" strokeWidth={r.rough ? 3 : 2.5} color={r.rough ? colors.rough : colors.calm} opacity={0.55}>
            {r.rough ? <DashPathEffect intervals={[8, 6]} /> : null}
          </Path>
        ))}
        {routes.map(({ r, cells }) =>
          cells.map((c) =>
            c.kind === 'event' ? (
              <Group key={`${r.id}-${c.i}`}>
                <Circle cx={c.pt.x} cy={c.pt.y} r={6} color={colors.seaDeep} />
                <Circle cx={c.pt.x} cy={c.pt.y} r={4.5} color={r.rough ? colors.rough : colors.gold} />
              </Group>
            ) : (
              <Circle key={`${r.id}-${c.i}`} cx={c.pt.x} cy={c.pt.y} r={2.2} color="#CFE9F7" opacity={0.7} />
            ),
          ),
        )}
        {/* Islands */}
        {ports.map(({ p, pt }) => (
          <Group key={p.id}>
            <Circle cx={pt.x} cy={pt.y} r={20} color="#C9B27A" opacity={0.35} />
            <Circle cx={pt.x} cy={pt.y} r={15} color={colors.sand} />
            <Circle cx={pt.x - 3} cy={pt.y - 3} r={8} color="#4E9F5B" />
          </Group>
        ))}
        {courseOptions.map((id) => {
          const pt = portPoint(game.ports.find((p) => p.id === id)!, w, h)
          return <Circle key={id} cx={pt.x} cy={pt.y} r={23} style="stroke" strokeWidth={3} color={colors.gold} />
        })}
      </Canvas>

      {ports.map(({ p, pt }) => {
        const pickable = courseOptions.includes(p.id)
        const above = labelAbove(pt, h)
        return (
          <Pressable
            key={p.id}
            disabled={!pickable}
            onPress={() => onPickPort?.(p.id)}
            hitSlop={10}
            style={[styles.port, { left: pt.x - 48, top: above ? pt.y - 42 : pt.y + 22 }]}
          >
            <Text style={[styles.portName, pickable && { color: colors.gold }]} numberOfLines={1}>
              {p.name}
            </Text>
            {destinations[p.id] ? <Text style={styles.dest}>{destinations[p.id]}</Text> : null}
          </Pressable>
        )
      })}

      {ships.map((s, i) => (
        <Ship key={i} x={s.x} y={s.y} color={colorOf(game, game.players[i].id)} active={game.players[i].id === activeId} />
      ))}
    </View>
  )
}

function Ship({ x, y, color, active }: { x: SharedValue<number>; y: SharedValue<number>; color: string; active: boolean }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - 14 }, { translateY: y.value - 14 }] }))
  return (
    <Animated.View style={[styles.ship, { borderColor: color, backgroundColor: active ? color : colors.bg }, style]}>
      <Text style={styles.shipEmoji}>⛵</Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  port: { position: 'absolute', width: 96, alignItems: 'center' },
  portName: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
    textShadowColor: '#000',
    textShadowRadius: 4,
  },
  dest: { fontSize: 12, marginTop: 1 },
  ship: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shipEmoji: { fontSize: 15 },
})
