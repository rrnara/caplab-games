import { Canvas, Group, Path } from '@shopify/react-native-skia'
import { useEffect, useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated'
import { cellEmoji, garrisonView, PERSONAS, type GameState, type Player } from 'src/common/core/capture'
import { hexCenter, hexPath } from 'src/game/hex'
import { colorOf, colors, TERRAIN_COLOR } from 'src/theme'

interface Props {
  game: GameState
  width: number
  height: number
  size: number
  armies: { x: SharedValue<number>; y: SharedValue<number> }[]
  /** Squares that glow (where the army can march). */
  targets?: number[]
  selected?: number | null
  /** Whose garrisons to show face-up (the person looking at the phone). */
  viewer: Player | null
  activeId?: string
  /** Small labels on squares, e.g. your chance to win an attack there. */
  badges?: Record<number, { text: string; color: string }>
  /** A burst of text over a square (an attack's result); a new id replays it. */
  pop?: { id: string; cell: number; text: string; color: string } | null
  onPick: (cell: number) => void
}

export function HexBoard({ game, width: w, height: h, size, armies, targets = [], selected, viewer, activeId, badges = {}, pop, onPick }: Props) {
  const cells = useMemo(
    () =>
      game.cells.map((c, i) => {
        const pt = hexCenter(c.q, c.r, size, w, h)
        return { c, i, pt, outer: hexPath(pt.x, pt.y, size - 0.6), inner: hexPath(pt.x, pt.y, size - 3.2) }
      }),
    [game.cells, size, w, h],
  )
  const glow = new Set(targets)

  return (
    <View style={{ width: w, height: h }}>
      <Canvas style={StyleSheet.absoluteFill}>
        {cells.map(({ c, i, outer, inner }) => (
          <Group key={i}>
            <Path path={outer} color={TERRAIN_COLOR[c.terrain]} />
            {c.owner ? <Path path={inner} color={colorOf(game, c.owner)} opacity={0.28} /> : null}
            {c.owner ? <Path path={inner} style="stroke" strokeWidth={2.6} color={colorOf(game, c.owner)} /> : null}
          </Group>
        ))}
        {cells
          .filter(({ i }) => glow.has(i))
          .map(({ c, i, outer }) => {
            // Red: something to fight (a rival's square or a peril). White: free to claim or walk to.
            const fight = c.terrain === 'peril' || (!!c.owner && c.owner !== activeId)
            return <Path key={`g${i}`} path={outer} style="stroke" strokeWidth={fight ? 3 : 2.4} color={fight ? '#FF4D5E' : '#FFFFFF'} />
          })}
        {selected !== null && selected !== undefined && cells[selected] ? (
          <Path path={cells[selected].outer} style="stroke" strokeWidth={4} color="#00E5FF" />
        ) : null}
      </Canvas>

      {cells.map(({ c, i, pt }) => {
        const g = garrisonView(c, viewer?.id ?? null)
        const scouted = !!(c.garrison && viewer?.intel[c.garrison.id])
        const dim = targets.length > 0 && !glow.has(i)
        return (
          <Pressable
            key={i}
            onPress={() => onPick(i)}
            style={[styles.cell, { left: pt.x - size * 0.86, top: pt.y - size * 0.86, width: size * 1.72, height: size * 1.72 }]}
          >
            <Text style={[styles.emoji, { fontSize: size * 0.72, opacity: dim ? 0.45 : 1 }]}>{cellEmoji(c)}</Text>
            {g.present ? (
              <Text style={[styles.badge, { fontSize: size * 0.42, left: size * 0.12, top: size * 0.12 }]}>{g.shield || scouted ? '🛡️' : '❔'}</Text>
            ) : null}
            {badges[i] ? (
              <View style={[styles.odds, { bottom: -2, borderColor: badges[i].color }]}>
                <Text style={[styles.oddsText, { color: badges[i].color }]}>{badges[i].text}</Text>
              </View>
            ) : null}
            {c.fort !== undefined ? (
              <View style={[styles.fort, { top: size * 1.08 }]}>
                <Text style={styles.fortText}>{c.fort}</Text>
              </View>
            ) : null}
          </Pressable>
        )
      })}

      {pop && game.cells[pop.cell] ? <Pop key={pop.id} pop={pop} at={cells[pop.cell].pt} size={size} /> : null}
      {armies.map((a, i) => (
        <Army key={i} x={a.x} y={a.y} size={size} player={game.players[i]} color={colorOf(game, game.players[i].id)} active={game.players[i].id === activeId} />
      ))}
    </View>
  )
}

/** Text that bursts up from a square and fades, with a ring. */
function Pop({ pop, at, size }: { pop: { text: string; color: string }; at: { x: number; y: number }; size: number }) {
  const t = useSharedValue(0)
  const ring = useSharedValue(0)
  useEffect(() => {
    t.value = withSequence(withTiming(1, { duration: 350, easing: Easing.out(Easing.back(2)) }), withDelay(900, withTiming(2, { duration: 500 })))
    ring.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) })
  }, [t, ring])
  const text = useAnimatedStyle(() => ({
    opacity: t.value <= 1 ? t.value : 2 - t.value,
    transform: [{ translateY: -size * 0.6 - t.value * size * 0.5 }, { scale: 0.6 + Math.min(1, t.value) * 0.5 }],
  }))
  const ringStyle = useAnimatedStyle(() => ({ opacity: 1 - ring.value, transform: [{ scale: 0.6 + ring.value * 1.2 }] }))
  return (
    <View pointerEvents="none" style={[styles.popWrap, { left: at.x - 80, top: at.y - 20 }]}>
      <Animated.View style={[styles.ring, { width: size * 2, height: size * 2, borderRadius: size, borderColor: pop.color, left: 80 - size, top: 20 - size }, ringStyle]} />
      <Animated.Text style={[styles.popText, { color: pop.color }, text]}>{pop.text}</Animated.Text>
    </View>
  )
}

function Army({ x, y, size, player, color, active }: { x: SharedValue<number>; y: SharedValue<number>; size: number; player: Player; color: string; active: boolean }) {
  const d = Math.max(18, size * 0.95)
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - d / 2 }, { translateY: y.value - d / 2 }] }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.army, { width: d, height: d, borderRadius: d / 2, borderColor: color, backgroundColor: active ? color : colors.bg }, style]}
    >
      <Text style={{ fontSize: d * 0.55 }}>{player.persona ? PERSONAS[player.persona].emoji : '🚩'}</Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  emoji: { textAlign: 'center' },
  badge: { position: 'absolute' },
  fort: { position: 'absolute', backgroundColor: '#000000AA', borderRadius: 6, paddingHorizontal: 4 },
  fortText: { color: colors.gold, fontSize: 10, fontWeight: '900' },
  odds: { position: 'absolute', backgroundColor: '#000000CC', borderRadius: 6, borderWidth: 1, paddingHorizontal: 3 },
  oddsText: { fontSize: 9, fontWeight: '900' },
  popWrap: { position: 'absolute', width: 160, height: 40, alignItems: 'center', justifyContent: 'center' },
  popText: { fontSize: 20, fontWeight: '900', textShadowColor: '#000', textShadowRadius: 6 },
  ring: { position: 'absolute', borderWidth: 3 },
  army: { position: 'absolute', left: 0, top: 0, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
})
