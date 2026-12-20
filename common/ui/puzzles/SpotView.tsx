import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming, ZoomIn } from 'react-native-reanimated'
import { Canvas, Path } from '@shopify/react-native-skia'
import { makeSpot, SPOT_ROUNDS } from '../../core/puzzles'
import { makeStyleHook, useSkin } from './skin'
import type { PuzzleViewProps } from './PuzzleHost'

export const SQ3 = Math.sqrt(3)

/** A pointy-top hexagon centred on (x, y) with corner radius s. */
export function hexPath(x: number, y: number, s: number) {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30)
    return `${(x + s * Math.cos(a)).toFixed(1)} ${(y + s * Math.sin(a)).toFixed(1)}`
  })
  return `M ${pts.join(' L ')} Z`
}

type Outcome = 'hit' | 'wrong' | 'late'

/** Spot it: three rounds. Find the one tile with this symbol on this colour before the round's clock runs out. */
export function SpotView({ seed, difficulty, size, onReady, onFinish, locked, hints }: PuzzleViewProps) {
  const skin = useSkin()
  const colors = skin.colors
  const styles = useStyles()
  const p = useMemo(() => makeSpot(seed, difficulty), [seed, difficulty])
  const [round, setRound] = useState(0)
  const [results, setResults] = useState<Outcome[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [reveal, setReveal] = useState(false)
  const [hintRound, setHintRound] = useState(-1)
  const timer = useSharedValue(1)
  const shake = useSharedValue(0)
  const busy = useRef(false)
  const done = useRef(false)

  useEffect(onReady, [onReady])

  // A new round: fill the round's own clock bar and wait for a tap.
  useEffect(() => {
    if (round >= SPOT_ROUNDS) return
    busy.current = false
    setPicked(null)
    setReveal(false)
    timer.value = 1
    timer.value = withTiming(0, { duration: p.roundMs, easing: Easing.linear })
    const id = setTimeout(() => settle('late', null), p.roundMs)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])

  // A hint narrows this round to the half of the board the target is in.
  const lastHints = useRef(0)
  useEffect(() => {
    if (hints > lastHints.current) setHintRound(round)
    lastHints.current = hints
  }, [hints, round])

  const settle = (outcome: Outcome, tapped: number | null) => {
    if (busy.current || done.current) return
    busy.current = true
    cancelAnimation(timer)
    setPicked(tapped)
    setReveal(true)
    if (outcome === 'hit') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      shake.value = withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 70 }), withTiming(0, { duration: 50 }))
    }
    setResults((rs) => {
      const next = [...rs, outcome]
      setTimeout(
        () => {
          if (next.length >= SPOT_ROUNDS) {
            done.current = true
            onFinish({ solved: true, hits: next.filter((o) => o === 'hit').length })
          } else setRound(next.length)
        },
        outcome === 'hit' ? 550 : 900,
      )
      return next
    })
  }

  const tap = (i: number) => {
    if (locked || busy.current || round >= SPOT_ROUNDS) return
    settle(i === p.rounds[round].target ? 'hit' : 'wrong', i)
  }

  const r = p.rounds[Math.min(round, SPOT_ROUNDS - 1)]
  const want = r.tiles[r.target]
  // Fit the board: (2R+1) hexes across.
  const across = 2 * p.radius + 1
  const s = Math.min((size - 8) / (across * SQ3), 34)
  const w = across * SQ3 * s
  const h = (3 * p.radius + 2) * s
  const cx = w / 2
  const cy = h / 2
  const pos = p.cells.map(({ q, r: row }) => ({ x: cx + s * SQ3 * (q + row / 2), y: cy + s * 1.5 * row }))
  const targetSide = pos[r.target].x < cx ? -1 : 1
  const dimmed = (i: number) => hintRound === round && !reveal && (pos[i].x - cx) * targetSide < -s * 0.5

  const bar = useAnimatedStyle(() => ({
    width: `${timer.value * 100}%`,
    backgroundColor: timer.value > 0.5 ? colors.good : timer.value > 0.25 ? colors.warn : colors.bad,
  }))
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))

  return (
    <View style={{ alignItems: 'center', gap: 10, width: size }}>
      <View style={styles.top}>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text style={styles.find}>{skin.spot.find}</Text>
          <Animated.View key={round} entering={ZoomIn.springify()}>
            <Hex size={30} tile={want} />
          </Animated.View>
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <View style={styles.dots}>
            {Array.from({ length: SPOT_ROUNDS }, (_, i) => (
              <Text key={i} style={styles.dot}>
                {results[i] === 'hit' ? '✅' : results[i] ? '❌' : i === round ? '🔎' : '⚪'}
              </Text>
            ))}
          </View>
          <View style={styles.track}>
            <Animated.View style={[styles.bar, bar]} />
          </View>
          <Text style={styles.hint}>
            {reveal && results[round] === 'late' ? 'Too slow, it was here.' : reveal && results[round] === 'wrong' ? 'Not that one. Here it is.' : `Round ${Math.min(round + 1, SPOT_ROUNDS)} of ${SPOT_ROUNDS}`}
          </Text>
        </View>
      </View>

      <Animated.View style={[{ width: w, height: h }, shakeStyle]}>
        <Canvas style={{ width: w, height: h, position: 'absolute' }}>
          {pos.map((c, i) => {
            const t = r.tiles[i]
            const isTarget = i === r.target
            return (
              <Path
                key={i}
                path={hexPath(c.x, c.y, s - 1.5)}
                color={skin.spot.colors[t.col]}
                opacity={dimmed(i) ? 0.18 : reveal && !isTarget && i !== picked ? 0.45 : 1}
              />
            )
          })}
          {reveal && <Path path={hexPath(pos[r.target].x, pos[r.target].y, s - 1)} color={colors.good} style="stroke" strokeWidth={4} />}
          {reveal && picked !== null && picked !== r.target && (
            <Path path={hexPath(pos[picked].x, pos[picked].y, s - 1)} color={colors.bad} style="stroke" strokeWidth={4} />
          )}
        </Canvas>
        {pos.map((c, i) => (
          <Pressable
            key={i}
            onPress={() => tap(i)}
            style={{ position: 'absolute', left: c.x - s * 0.86, top: c.y - s * 0.86, width: s * 1.72, height: s * 1.72, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: s * 0.9, opacity: dimmed(i) ? 0.2 : 1 }}>{skin.spot.symbols[r.tiles[i].sym]}</Text>
          </Pressable>
        ))}
      </Animated.View>
    </View>
  )
}

/** One tile on its own, for showing the target. A tile without a symbol is a plain colour swatch. */
export function Hex({ size, tile }: { size: number; tile: { sym?: number; col?: number } }) {
  const skin = useSkin()
  const w = size * SQ3
  const h = size * 2
  return (
    <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas style={{ width: w, height: h, position: 'absolute' }}>
        <Path path={hexPath(w / 2, h / 2, size - 1)} color={tile.col === undefined ? skin.colors.panelHi : skin.spot.colors[tile.col]} />
        <Path path={hexPath(w / 2, h / 2, size - 1.5)} color={skin.colors.gold} style="stroke" strokeWidth={3} />
      </Canvas>
      {tile.sym !== undefined && <Text style={{ fontSize: size * 0.95 }}>{skin.spot.symbols[tile.sym]}</Text>}
    </View>
  )
}

const useStyles = makeStyleHook((c) =>
  StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', gap: 14, width: '100%' },
    find: { color: c.text, fontSize: 13, fontWeight: '800' },
    dots: { flexDirection: 'row', gap: 6 },
    dot: { fontSize: 18 },
    track: { height: 6, borderRadius: 3, backgroundColor: c.border, overflow: 'hidden' },
    bar: { height: 6, borderRadius: 3 },
    hint: { color: c.muted, fontSize: 13 },
  }),
)
