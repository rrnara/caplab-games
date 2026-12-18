import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'
import { makeFlags } from '../../core/puzzles'
import { makeStyleHook, useSkin } from './skin'
import type { PuzzleViewProps } from './PuzzleHost'

const SHOW_MS = 800
const GAP_MS = 220

export function FlagsView({ seed, difficulty, size, onReady, onFinish, locked, hints }: PuzzleViewProps) {
  const skin = useSkin()
  const colors = skin.colors
  const styles = useStyles()
  const p = useMemo(() => makeFlags(seed, difficulty), [seed, difficulty])
  const [showing, setShowing] = useState<number | null>(-1)
  const [index, setIndex] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const done = useRef(false)
  const shake = useSharedValue(0)
  // Hint: glow the next flag to tap (until it's tapped).
  const [hinted, setHinted] = useState<number | null>(null)
  const indexRef = useRef(index)
  indexRef.current = index
  useEffect(() => {
    if (hints) setHinted(p.sequence[indexRef.current] ?? null)
  }, [hints, p])

  // The lookout signals each flag in turn, then it's your go.
  useEffect(() => {
    let i = 0
    let t: ReturnType<typeof setTimeout>
    const step = () => {
      if (i >= p.sequence.length) {
        setShowing(null)
        onReady()
        return
      }
      setShowing(i)
      t = setTimeout(() => {
        setShowing(-1)
        i++
        t = setTimeout(step, GAP_MS)
      }, SHOW_MS)
    }
    t = setTimeout(step, 500)
    return () => clearTimeout(t)
  }, [p, onReady])

  const tap = (f: number) => {
    if (locked || done.current || showing !== null) return
    if (f === p.sequence[index]) {
      Haptics.selectionAsync()
      setHinted(null)
      const n = index + 1
      setIndex(n)
      if (n === p.sequence.length) {
        done.current = true
        setTimeout(() => onFinish({ solved: true, mistakes }), 200)
      }
      return
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    shake.value = withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 50 }), withTiming(0, { duration: 50 }))
    const m = mistakes + 1
    setMistakes(m)
    if (m >= 2) {
      done.current = true
      onFinish({ solved: false, mistakes: m })
    }
  }

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))
  const big = Math.min(size * 0.42, 150)
  const btn = Math.min((size - 40) / (p.flags.length > 4 ? 3 : 4), 84)

  return (
    <View style={{ alignItems: 'center', gap: 14, width: size }}>
      <View style={[styles.stage, { height: big * 0.75 + 30 }]}>
        {showing !== null ? (
          showing >= 0 ? (
            <Animated.View key={showing} entering={FadeIn.duration(120)} exiting={FadeOut.duration(120)} style={{ alignItems: 'center' }}>
              <Flag id={p.sequence[showing]} size={big} />
              <Text style={styles.count}>
                {showing + 1} / {p.sequence.length}
              </Text>
            </Animated.View>
          ) : (
            <Text style={styles.watch}>{skin.flags.watch}</Text>
          )
        ) : (
          <Animated.View style={[styles.progress, shakeStyle]}>
            {p.sequence.map((f, i) => (
              <View key={i} style={[styles.slot, i < index && { borderColor: colors.good }]}>
                {i < index ? <Flag id={f} size={30} /> : <Text style={styles.q}>?</Text>}
              </View>
            ))}
          </Animated.View>
        )}
      </View>
      {showing === null ? (
        <Text style={styles.hint}>
          Repeat the signal{mistakes ? ` · ${mistakes} mistake${mistakes > 1 ? 's' : ''}` : ''}
        </Text>
      ) : null}
      <View style={[styles.buttons, { opacity: showing === null ? 1 : 0.35 }]}>
        {p.flags.map((f) => (
          <Pressable key={f} onPress={() => tap(f)} style={({ pressed }) => [styles.flagBtn, hinted === f && styles.flagHint, pressed && { transform: [{ scale: 0.94 }] }]}>
            <Flag id={f} size={btn} />
          </Pressable>
        ))}
      </View>
    </View>
  )
}

/** Stock tickers for the 'ticker' skin: eight distinct colours and symbols. */
const TICKERS: { sym: string; bg: string; fg: string; arrow: string }[] = [
  { sym: 'BOLT', bg: '#E53935', fg: '#FFFFFF', arrow: '▼' },
  { sym: 'NOVA', bg: '#1E5BD8', fg: '#FFFFFF', arrow: '▲' },
  { sym: 'ZEST', bg: '#FFD000', fg: '#111111', arrow: '▲' },
  { sym: 'PIXL', bg: '#2E9E4F', fg: '#FFFFFF', arrow: '▲' },
  { sym: 'ORCA', bg: '#6A3FD1', fg: '#FFFFFF', arrow: '▼' },
  { sym: 'GRID', bg: '#FF8A00', fg: '#111111', arrow: '▲' },
  { sym: 'MINT', bg: '#18B7A8', fg: '#0B2B28', arrow: '▼' },
  { sym: 'APEX', bg: '#151515', fg: '#FFD25A', arrow: '▲' },
]

/** Plain colour tiles for the 'colors' skin, each with its own shape. */
const COLOR_TILES: { bg: string; shape: string }[] = [
  { bg: '#E53935', shape: '●' },
  { bg: '#1E5BD8', shape: '■' },
  { bg: '#E0A800', shape: '▲' },
  { bg: '#2E9E4F', shape: '◆' },
  { bg: '#6A3FD1', shape: '★' },
  { bg: '#FF8A00', shape: '✚' },
  { bg: '#18B7A8', shape: '♥' },
  { bg: '#555555', shape: '☾' },
]

/** One symbol of the sequence: a signal flag or a ticker, depending on the skin. */
export function Flag({ id, size }: { id: number; size: number }) {
  const skin = useSkin()
  if (skin.flags.style === 'colors') {
    // Colour plus a shape, so it works without colour vision too.
    const c = COLOR_TILES[id % COLOR_TILES.length]
    return (
      <View style={{ width: size, height: size * 0.72, borderRadius: 10, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: size * 0.34 }}>{c.shape}</Text>
      </View>
    )
  }
  if (skin.flags.style === 'ticker') {
    const t = TICKERS[id % TICKERS.length]
    return (
      <View style={{ width: size, height: size * 0.72, borderRadius: 6, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.fg, fontWeight: '900', fontSize: size * 0.24, letterSpacing: 0.5 }}>{t.sym}</Text>
        <Text style={{ color: t.fg, fontWeight: '900', fontSize: size * 0.16 }}>{t.arrow}</Text>
      </View>
    )
  }
  return <SignalFlag id={id} size={size} />
}

/** Eight simple, distinct flag designs. */
function SignalFlag({ id, size }: { id: number; size: number }) {
  const w = size
  const h = size * 0.72
  const box = { width: w, height: h, borderRadius: 4, overflow: 'hidden' as const, borderWidth: 1, borderColor: '#00000055' }
  const band = (color: string, flex = 1) => <View style={{ flex, backgroundColor: color }} />
  switch (id) {
    case 0:
      return <View style={box}>{band('#E53935')}{band('#FFFFFF')}</View>
    case 1:
      return (
        <View style={[box, { backgroundColor: '#1E5BD8', alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ width: w * 0.36, height: h * 0.44, backgroundColor: '#FFFFFF' }} />
        </View>
      )
    case 2:
      return (
        <View style={box}>
          <View style={{ flex: 1, flexDirection: 'row' }}>{band('#FFD000')}{band('#111111')}</View>
          <View style={{ flex: 1, flexDirection: 'row' }}>{band('#111111')}{band('#FFD000')}</View>
        </View>
      )
    case 3:
      return <View style={[box, { flexDirection: 'row' }]}>{band('#2E9E4F')}{band('#FFFFFF')}{band('#2E9E4F')}</View>
    case 4:
      return <View style={box}>{band('#1E5BD8')}{band('#FFD000')}{band('#1E5BD8')}</View>
    case 5:
      return (
        <View style={[box, { backgroundColor: '#E53935', alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ position: 'absolute', width: w, height: h * 0.2, backgroundColor: '#FFFFFF' }} />
          <View style={{ position: 'absolute', width: w * 0.16, height: h, backgroundColor: '#FFFFFF' }} />
        </View>
      )
    case 6:
      return (
        <View style={[box, { backgroundColor: '#151515', alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ width: h * 0.5, height: h * 0.5, borderRadius: h, backgroundColor: '#FFFFFF' }} />
        </View>
      )
    default:
      return <View style={[box, { flexDirection: 'row' }]}>{band('#FF8A00')}{band('#1E5BD8')}</View>
  }
}

const useStyles = makeStyleHook((c) =>
  StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center', width: '100%' },
  count: { color: c.muted, marginTop: 6, fontWeight: '700' },
  watch: { color: c.muted, fontSize: 16, fontWeight: '700' },
  progress: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' },
  slot: {
    width: 38,
    height: 34,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.panel,
  },
  q: { color: c.muted, fontWeight: '900' },
  hint: { color: c.muted, fontSize: 13 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  flagHint: { borderWidth: 3, borderColor: c.gold, borderRadius: 8, backgroundColor: '#3A3A1A' },
  flagBtn: { padding: 6, borderRadius: 10, backgroundColor: c.panelHi },
}),
)
