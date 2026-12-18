import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { makePairs } from '../../core/puzzles'
import { makeStyleHook, useSkin } from './skin'
import type { PuzzleViewProps } from './PuzzleHost'

export function PairsView({ seed, difficulty, size, onReady, onFinish, locked, hints }: PuzzleViewProps) {
  const skin = useSkin()
  const colors = skin.colors
  const styles = useStyles()
  const p = useMemo(() => makePairs(seed, difficulty), [seed, difficulty])
  const [open, setOpen] = useState<number[]>([])
  const [found, setFound] = useState<Set<number>>(() => new Set())
  const [misses, setMisses] = useState(0)
  const done = useRef(false)

  useEffect(onReady, [onReady])

  // Hint: flash one pair that hasn't been found yet.
  const [peek, setPeek] = useState<number[]>([])
  const foundRef = useRef(found)
  foundRef.current = found
  useEffect(() => {
    if (!hints) return
    const f = foundRef.current
    const a = p.cards.findIndex((_, i) => !f.has(i))
    if (a < 0) return
    const b = p.cards.findIndex((sym, i) => i !== a && sym === p.cards[a])
    setPeek([a, b])
    const t = setTimeout(() => setPeek([]), 1400)
    return () => clearTimeout(t)
  }, [hints, p])

  const tap = (i: number) => {
    if (locked || done.current || open.length >= 2 || open.includes(i) || found.has(i)) return
    Haptics.selectionAsync()
    const now = [...open, i]
    setOpen(now)
    if (now.length < 2) return
    const [a, b] = now
    if (p.cards[a] === p.cards[b]) {
      const f = new Set(found).add(a).add(b)
      setTimeout(() => {
        setFound(f)
        setOpen([])
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        if (f.size === p.cards.length) {
          done.current = true
          onFinish({ solved: true, mistakes: misses })
        }
      }, 250)
    } else {
      setTimeout(() => {
        setOpen([])
        setMisses((m) => m + 1)
      }, 700)
    }
  }

  const gap = 8
  const cell = Math.floor(Math.min((size - gap * (p.cols - 1)) / p.cols, 76))

  return (
    <View style={{ alignItems: 'center', gap: 12, width: size }}>
      <Text style={styles.hint}>
        Wrong guesses: <Text style={{ color: misses > p.critMisses ? colors.bad : colors.text }}>{misses}</Text> · {p.critMisses} or fewer for a
        critical
      </Text>
      <View style={{ width: cell * p.cols + gap * (p.cols - 1), flexDirection: 'row', flexWrap: 'wrap', gap }}>
        {p.cards.map((sym, i) => (
          <Tile key={i} size={cell} symbol={skin.pairs.symbols[sym]} faceUp={open.includes(i) || found.has(i) || peek.includes(i)} found={found.has(i)} peeked={peek.includes(i) && !open.includes(i)} onPress={() => tap(i)} />
        ))}
      </View>
    </View>
  )
}

function Tile({ size, symbol, faceUp, found, peeked, onPress }: { size: number; symbol: string; faceUp: boolean; found: boolean; peeked: boolean; onPress: () => void }) {
  const { pairs } = useSkin()
  const styles = useStyles()
  const flip = useSharedValue(0)
  useEffect(() => {
    flip.value = withTiming(faceUp ? 1 : 0, { duration: 180 })
  }, [faceUp, flip])
  const back = useAnimatedStyle(() => ({ opacity: flip.value < 0.5 ? 1 : 0, transform: [{ perspective: 400 }, { rotateY: `${flip.value * 180}deg` }] }))
  const front = useAnimatedStyle(() => ({ opacity: flip.value >= 0.5 ? 1 : 0, transform: [{ perspective: 400 }, { rotateY: `${flip.value * 180 - 180}deg` }] }))
  const box = { width: size, height: size * 1.15, borderRadius: 10 }
  return (
    <Pressable onPress={onPress} style={box}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.back, box, back]}>
        <Text style={{ fontSize: size * 0.36 }}>{pairs.back}</Text>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.front, box, found && styles.found, peeked && styles.peeked, front]}>
        <Text style={{ fontSize: size * 0.5 }}>{symbol}</Text>
      </Animated.View>
    </Pressable>
  )
}

const useStyles = makeStyleHook((c, skin) =>
  StyleSheet.create({
  hint: { color: c.muted, fontSize: 13 },
  back: { backgroundColor: skin.pairs.backColor, borderWidth: 2, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
  front: { backgroundColor: skin.pairs.frontColor, borderWidth: 2, borderColor: c.gold, alignItems: 'center', justifyContent: 'center' },
  found: { backgroundColor: '#CFEFD9', borderColor: c.good },
  peeked: { borderColor: c.gold, borderWidth: 3, backgroundColor: '#FFF3C4' },
}),
)
