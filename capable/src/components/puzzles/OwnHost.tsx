// Frame for Capable's own puzzles: title, timer bar, free hints, and the result. Mirrors the shared
// PuzzleHost so every puzzle in the app looks and behaves the same.
import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated'
import { gradeOwn, OWN_TIMES, type Difficulty, type OwnKind, type Quality } from 'src/common/core/capable'
import { QUALITY_LABEL } from 'src/common/ui/puzzles/PuzzleHost'
import { PUZZLE_INFO } from 'src/game/puzzles'
import { colors } from 'src/theme'
import { ChoicePuzzle } from './ChoicePuzzle'
import { GridView } from './GridView'
import { JumbleView } from './JumbleView'
import { LightsView } from './LightsView'
import { OrderView } from './OrderView'
import { FlawView, KolamView, MirrorView, PetalsView } from './RangoliViews'
import { TargetView } from './TargetView'

export interface OwnFinish {
  solved: boolean
  mistakes: number
}

export interface OwnViewProps {
  seed: number
  difficulty: Difficulty
  size: number
  /** Hints asked for so far: each increase asks the board for one more. */
  hints: number
  /** Stop taking input (time ran out or result shown). */
  locked: boolean
  /** Start the clock (after any opening flash). */
  onReady: () => void
  onFinish: (f: OwnFinish) => void
}

/** Mistakes still allowed for a Solid. */
const OK_MISTAKES: Partial<Record<OwnKind, number>> = { grid: 2, order: 2, jumble: 2, mirror: 2, petals: 2 }

const CRIT_TEXT: Partial<Record<OwnKind, string>> = {
  lights: 'Fewest taps',
  grid: 'No wrong taps',
  target: 'Hit it',
  kolam: 'Never stuck',
  petals: 'No clashes',
}

interface Props {
  kind: OwnKind
  difficulty: Difficulty
  seed: number
  size: number
  onDone: (q: Quality, hints: number) => void
}

export function OwnHost({ kind, difficulty, seed, size, onDone }: Props) {
  const times = OWN_TIMES[kind][difficulty]
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [result, setResult] = useState<Quality | null>(null)
  const [left, setLeft] = useState(times.limit)
  const [hints, setHints] = useState(0)
  const hintsRef = useRef(0)
  const doneRef = useRef(false)
  const bar = useSharedValue(1)

  const finish = useCallback(
    (q: Quality) => {
      if (doneRef.current) return
      doneRef.current = true
      cancelAnimation(bar)
      setResult(q)
      Haptics.notificationAsync(q === 'miss' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success)
      setTimeout(() => onDone(q, hintsRef.current), 1300)
    },
    [onDone, bar],
  )

  const onReady = useCallback(() => {
    setStartedAt((t) => t ?? Date.now())
    bar.value = withTiming(0, { duration: times.limit * 1000, easing: Easing.linear })
  }, [bar, times.limit])

  useEffect(() => {
    if (startedAt === null || result) return
    const id = setInterval(() => {
      const secs = (Date.now() - startedAt) / 1000
      setLeft(Math.max(0, Math.ceil(times.limit - secs)))
      if (secs >= times.limit) finish('miss')
    }, 200)
    return () => clearInterval(id)
  }, [startedAt, result, times.limit, finish])

  const onFinish = useCallback(
    (f: OwnFinish) => {
      const seconds = startedAt ? (Date.now() - startedAt) / 1000 : times.limit
      finish(gradeOwn(kind, difficulty, { seconds, solved: f.solved, mistakes: f.mistakes, hints: hintsRef.current, okMistakes: OK_MISTAKES[kind] }))
    },
    [kind, difficulty, startedAt, times.limit, finish],
  )

  const barStyle = useAnimatedStyle(() => ({
    width: `${bar.value * 100}%`,
    backgroundColor: bar.value > 0.5 ? colors.good : bar.value > 0.2 ? colors.warn : colors.bad,
  }))
  const info = PUZZLE_INFO[kind]
  const canHint = !!startedAt && !result && left > 0 && hints < 3
  const askHint = () => {
    if (!canHint) return
    Haptics.selectionAsync()
    hintsRef.current = hints + 1
    setHints(hints + 1)
  }
  const ok = OK_MISTAKES[kind] ?? 1
  const view: OwnViewProps = { seed, difficulty, size, hints, locked: !!result || left <= 0, onReady, onFinish }

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>
          {info.emoji} {info.name} {'★'.repeat(difficulty)}
        </Text>
        <Text style={styles.timer}>{startedAt ? `${left}s` : ''}</Text>
      </View>
      <Text style={styles.how}>{info.how}</Text>
      <Text style={styles.how}>
        {CRIT_TEXT[kind] ?? 'No mistakes'} in {times.crit}s for a critical · {ok} mistake{ok > 1 ? 's' : ''} still counts
      </Text>
      <View style={styles.track}>
        <Animated.View style={[styles.bar, barStyle]} />
      </View>
      <View style={styles.hintRow}>
        <Text style={styles.how}>{hints ? `💡 ${hints} hint${hints > 1 ? 's' : ''}: best grade now ✅` : 'Hints are free, but cap you at ✅'}</Text>
        <Pressable onPress={askHint} disabled={!canHint} style={[styles.hintBtn, !canHint && { opacity: 0.35 }]}>
          <Text style={styles.hintText}>💡 Hint{hints ? ` (${3 - hints} left)` : ''}</Text>
        </Pressable>
      </View>
      <View style={{ alignItems: 'center' }}>
        {kind === 'target' ? (
          <TargetView {...view} />
        ) : kind === 'jumble' ? (
          <JumbleView {...view} />
        ) : kind === 'order' ? (
          <OrderView {...view} />
        ) : kind === 'lights' ? (
          <LightsView {...view} />
        ) : kind === 'grid' ? (
          <GridView {...view} />
        ) : kind === 'mirror' ? (
          <MirrorView {...view} />
        ) : kind === 'flaw' ? (
          <FlawView {...view} />
        ) : kind === 'kolam' ? (
          <KolamView {...view} />
        ) : kind === 'petals' ? (
          <PetalsView {...view} />
        ) : (
          <ChoicePuzzle kind={kind} {...view} />
        )}
        {result ? (
          <Animated.View entering={ZoomIn.springify()} style={styles.result}>
            <Text style={styles.resultEmoji}>{QUALITY_LABEL[result].emoji}</Text>
            <Text style={[styles.resultText, { color: QUALITY_LABEL[result].color }]}>{QUALITY_LABEL[result].text}</Text>
          </Animated.View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 18, fontWeight: '900', flexShrink: 1 },
  timer: { color: colors.gold, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  how: { color: colors.muted, fontSize: 13, flexShrink: 1 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden', marginVertical: 6 },
  bar: { height: 8, borderRadius: 4 },
  hintRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  hintBtn: { backgroundColor: colors.panelHi, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: colors.gold },
  hintText: { color: colors.gold, fontSize: 13, fontWeight: '800' },
  result: {
    position: 'absolute',
    top: '30%',
    alignSelf: 'center',
    backgroundColor: colors.bg + 'E6',
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border,
  },
  resultEmoji: { fontSize: 40 },
  resultText: { fontSize: 28, fontWeight: '900', marginTop: 4 },
})
