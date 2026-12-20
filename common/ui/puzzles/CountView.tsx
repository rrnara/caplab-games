import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming, ZoomIn } from 'react-native-reanimated'
import { Canvas, Path } from '@shopify/react-native-skia'
import { COUNT_ROUNDS, countHintOut, countMatches, makeCount } from '../../core/puzzles'
import { makeStyleHook, SPOT_COLOR_NAMES, useSkin } from './skin'
import { Hex, hexPath, SQ3 } from './SpotView'
import type { PuzzleViewProps } from './PuzzleHost'

type Outcome = 'hit' | 'wrong' | 'late'

/** Count: three rounds. How many of this emoji (or this colour) are on the board? Pick the right number before the clock runs out. */
export function CountView({ seed, difficulty, size, onReady, onFinish, locked, hints }: PuzzleViewProps) {
  const skin = useSkin()
  const colors = skin.colors
  const styles = useStyles()
  const p = useMemo(() => makeCount(seed, difficulty), [seed, difficulty])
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

  // A new round: fill the round's own clock bar and wait for an answer.
  useEffect(() => {
    if (round >= COUNT_ROUNDS) return
    busy.current = false
    setPicked(null)
    setReveal(false)
    timer.value = 1
    timer.value = withTiming(0, { duration: p.roundMs, easing: Easing.linear })
    const id = setTimeout(() => settle('late', null), p.roundMs)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])

  // A hint rules out two wrong answers for this round.
  const lastHints = useRef(0)
  useEffect(() => {
    if (hints > lastHints.current) setHintRound(round)
    lastHints.current = hints
  }, [hints, round])

  const settle = (outcome: Outcome, choice: number | null) => {
    if (busy.current || done.current) return
    busy.current = true
    cancelAnimation(timer)
    setPicked(choice)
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
          if (next.length >= COUNT_ROUNDS) {
            done.current = true
            onFinish({ solved: true, hits: next.filter((o) => o === 'hit').length })
          } else setRound(next.length)
        },
        outcome === 'hit' ? 700 : 1300,
      )
      return next
    })
  }

  const r = p.rounds[Math.min(round, COUNT_ROUNDS - 1)]
  const ruledOut = hintRound === round && !reveal ? countHintOut(r) : []
  const answer = (o: number) => {
    if (locked || busy.current || round >= COUNT_ROUNDS || ruledOut.includes(o)) return
    settle(o === r.answer ? 'hit' : 'wrong', o)
  }

  const across = 2 * p.radius + 1
  const s = Math.min((size - 8) / (across * SQ3), 32)
  const w = across * SQ3 * s
  const h = (3 * p.radius + 2) * s
  const cx = w / 2
  const cy = h / 2
  const pos = p.cells.map(({ q, r: row }) => ({ x: cx + s * SQ3 * (q + row / 2), y: cy + s * 1.5 * row }))
  const ask = r.ask
  const sample = ask.kind === 'sym' ? { sym: ask.sym } : ask.kind === 'col' ? { col: ask.col } : { sym: ask.sym, col: ask.col }
  const question =
    ask.kind === 'sym'
      ? `How many ${skin.spot.symbols[ask.sym]}?`
      : ask.kind === 'col'
        ? `How many ${SPOT_COLOR_NAMES[ask.col]} ${skin.count.noun}?`
        : `How many ${skin.spot.symbols[ask.sym]} on ${SPOT_COLOR_NAMES[ask.col]}?`

  const bar = useAnimatedStyle(() => ({
    width: `${timer.value * 100}%`,
    backgroundColor: timer.value > 0.5 ? colors.good : timer.value > 0.25 ? colors.warn : colors.bad,
  }))
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))

  return (
    <View style={{ alignItems: 'center', gap: 10, width: size }}>
      <View style={styles.top}>
        <Animated.View key={round} entering={ZoomIn.springify()}>
          <Hex size={26} tile={sample} />
        </Animated.View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.question}>{question}</Text>
          <View style={styles.row}>
            <View style={styles.track}>
              <Animated.View style={[styles.bar, bar]} />
            </View>
            <View style={styles.dots}>
              {Array.from({ length: COUNT_ROUNDS }, (_, i) => (
                <Text key={i} style={styles.dot}>
                  {results[i] === 'hit' ? '✅' : results[i] ? '❌' : i === round ? '🧮' : '⚪'}
                </Text>
              ))}
            </View>
          </View>
        </View>
      </View>

      <Animated.View style={[{ width: w, height: h }, shakeStyle]}>
        <Canvas style={{ width: w, height: h, position: 'absolute' }}>
          {pos.map((c, i) => {
            const t = r.tiles[i]
            const hit = countMatches(ask, t)
            return <Path key={i} path={hexPath(c.x, c.y, s - 1.5)} color={skin.spot.colors[t.col]} opacity={reveal && !hit ? 0.3 : 1} />
          })}
          {reveal &&
            pos.map((c, i) =>
              countMatches(ask, r.tiles[i]) ? <Path key={`o${i}`} path={hexPath(c.x, c.y, s - 1)} color={colors.good} style="stroke" strokeWidth={3} /> : null,
            )}
        </Canvas>
        {pos.map((c, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={{ position: 'absolute', left: c.x - s * 0.86, top: c.y - s * 0.86, width: s * 1.72, height: s * 1.72, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: s * 0.9, opacity: reveal && !countMatches(ask, r.tiles[i]) ? 0.3 : 1 }}>{skin.spot.symbols[r.tiles[i].sym]}</Text>
          </View>
        ))}
      </Animated.View>

      <View style={styles.options}>
        {r.options.map((o) => {
          const out = ruledOut.includes(o)
          const right = reveal && o === r.answer
          const wrong = reveal && o === picked && o !== r.answer
          return (
            <Pressable
              key={`${round}-${o}`}
              onPress={() => answer(o)}
              disabled={out || reveal}
              style={[styles.option, right && { borderColor: colors.good, backgroundColor: colors.good + '33' }, wrong && { borderColor: colors.bad, backgroundColor: colors.bad + '33' }, out && { opacity: 0.25 }]}
            >
              <Text style={[styles.optionText, out && { textDecorationLine: 'line-through' }]}>{o}</Text>
            </Pressable>
          )
        })}
      </View>
      <Text style={styles.hint}>
        {reveal && results[round] === 'late'
          ? `Too slow. There were ${r.answer}.`
          : reveal && results[round] === 'wrong'
            ? `Not quite. There were ${r.answer}.`
            : reveal
              ? `Yes, ${r.answer}!`
              : `Round ${Math.min(round + 1, COUNT_ROUNDS)} of ${COUNT_ROUNDS}`}
      </Text>
    </View>
  )
}

const useStyles = makeStyleHook((c) =>
  StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%' },
    question: { color: c.text, fontSize: 17, fontWeight: '900' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    dots: { flexDirection: 'row', gap: 4 },
    dot: { fontSize: 15 },
    track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: c.border, overflow: 'hidden' },
    bar: { height: 6, borderRadius: 3 },
    options: { flexDirection: 'row', gap: 10, width: '100%' },
    option: { flex: 1, paddingVertical: 12, borderRadius: 14, borderWidth: 2, borderColor: c.border, backgroundColor: c.panelHi, alignItems: 'center' },
    optionText: { color: c.text, fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
    hint: { color: c.muted, fontSize: 13 },
  }),
)
