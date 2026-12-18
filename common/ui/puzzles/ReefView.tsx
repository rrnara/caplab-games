import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { makeReef, reefHint, slide, type Dir } from '../../core/puzzles'
import { makeStyleHook, useSkin } from './skin'
import type { PuzzleViewProps } from './PuzzleHost'

export function ReefView({ seed, difficulty, size, onReady, onFinish, locked, hints }: PuzzleViewProps) {
  const styles = useStyles()
  const { reef } = useSkin()
  const p = useMemo(() => makeReef(seed, difficulty), [seed, difficulty])
  const [pos, setPos] = useState(p.start)
  const [moves, setMoves] = useState(0)
  const done = useRef(false)
  const cell = Math.floor(Math.min((size - 8) / p.w, 52))
  const x = useSharedValue((p.start % p.w) * cell)
  const y = useSharedValue(Math.floor(p.start / p.w) * cell)

  useEffect(onReady, [onReady])

  // Hint: light up the best next move from where the ship is now (cleared by any move).
  const [hint, setHint] = useState<Dir | null>(null)
  const posRef = useRef(pos)
  posRef.current = pos
  useEffect(() => {
    if (hints) setHint(reefHint(p, posRef.current))
  }, [hints, p])

  const move = (d: Dir) => {
    if (locked || done.current) return
    const next = slide(p, pos, d)
    if (next === pos) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
      return
    }
    const dist = Math.abs((next % p.w) - (pos % p.w)) + Math.abs(Math.floor(next / p.w) - Math.floor(pos / p.w))
    const duration = 90 + dist * 55
    x.value = withTiming((next % p.w) * cell, { duration })
    y.value = withTiming(Math.floor(next / p.w) * cell, { duration })
    Haptics.selectionAsync()
    setHint(null)
    const n = moves + 1
    setMoves(n)
    setPos(next)
    if (next === p.goal) {
      done.current = true
      setTimeout(() => onFinish({ solved: true, atPar: n <= p.par }), duration + 150)
    }
  }

  const reset = () => {
    if (locked || done.current) return
    setPos(p.start)
    setHint(null)
    x.value = withTiming((p.start % p.w) * cell, { duration: 200 })
    y.value = withTiming(Math.floor(p.start / p.w) * cell, { duration: 200 })
  }

  const swipe = Gesture.Pan()
    .minDistance(14)
    .onEnd((e) => {
      const ax = Math.abs(e.translationX)
      const ay = Math.abs(e.translationY)
      const d: Dir = ax > ay ? (e.translationX > 0 ? 1 : 3) : e.translationY > 0 ? 2 : 0
      scheduleOnRN(move, d)
    })

  const shipStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }))

  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <GestureDetector gesture={swipe}>
        <View style={[styles.grid, { width: cell * p.w, height: cell * p.h }]}>
          {p.rocks.map((rock, i) => (
            <View key={i} style={[styles.cell, { width: cell, height: cell }, rock && styles.rockCell]}>
              {rock ? <Text style={{ fontSize: cell * 0.55 }}>{reef.block}</Text> : i === p.goal ? <Text style={{ fontSize: cell * 0.55 }}>{reef.goal}</Text> : null}
            </View>
          ))}
          <Animated.View style={[styles.ship, { width: cell, height: cell }, shipStyle]}>
            <Text style={{ fontSize: cell * 0.6 }}>{reef.mover}</Text>
            {hint !== null ? <Text style={[styles.shipHint, { fontSize: cell * 0.4 }]}>{['⬆️', '➡️', '⬇️', '⬅️'][hint]}</Text> : null}
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={styles.controls}>
        <Text style={styles.moves}>
          Moves {moves} · best {p.par}
        </Text>
        <View style={styles.pad}>
          <Arrow label="◀" lit={hint === 3} onPress={() => move(3)} />
          <View style={{ gap: 6 }}>
            <Arrow label="▲" lit={hint === 0} onPress={() => move(0)} />
            <Arrow label="▼" lit={hint === 2} onPress={() => move(2)} />
          </View>
          <Arrow label="▶" lit={hint === 1} onPress={() => move(1)} />
        </View>
        <Pressable onPress={reset} hitSlop={8}>
          <Text style={styles.reset}>↺ Restart</Text>
        </Pressable>
      </View>
    </View>
  )
}

function Arrow({ label, lit, onPress }: { label: string; lit?: boolean; onPress: () => void }) {
  const styles = useStyles()
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.arrow, lit && styles.arrowLit, pressed && { opacity: 0.6 }]}>
      <Text style={[styles.arrowText, lit && { color: '#1A1A1A' }]}>{label}</Text>
    </Pressable>
  )
}

const useStyles = makeStyleHook((c, skin) =>
  StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: skin.reef.water, borderRadius: 10, overflow: 'hidden' },
  cell: { alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: skin.reef.line },
  rockCell: { backgroundColor: skin.reef.blockCell },
  ship: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  shipHint: { position: 'absolute', top: -2, right: -2 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  moves: { color: c.muted, fontSize: 13, width: 96 },
  pad: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrow: { width: 42, height: 36, borderRadius: 10, backgroundColor: c.panelHi, alignItems: 'center', justifyContent: 'center' },
  arrowLit: { backgroundColor: c.gold },
  arrowText: { color: c.text, fontSize: 16, fontWeight: '900' },
  reset: { color: c.gold, fontWeight: '800', width: 70 },
}),
)
