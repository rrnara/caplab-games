import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated'
import { flagsQuality, gradeSolve, gunnerQuality, makePairs, pairsQuality, PUZZLE_NAMES, PUZZLE_TIMES, type Difficulty, type PuzzleKind, type Quality } from 'src/common/core/captain'
import { colors } from 'src/theme'
import { FlagsView } from './FlagsView'
import { FuseView } from './FuseView'
import { GunnerView } from './GunnerView'
import { PairsView } from './PairsView'
import { ReefView } from './ReefView'

export interface FinishInfo {
  solved: boolean
  /** Reef: reached the goal in the fewest moves. */
  atPar?: boolean
  /** Flags: wrong taps. Pairs: wrong guesses. */
  mistakes?: number
  /** Gunner: shots on target. */
  hits?: number
}

export interface PuzzleViewProps {
  seed: number
  difficulty: Difficulty
  size: number
  onReady: () => void
  onFinish: (info: FinishInfo) => void
  /** Stop taking input (time ran out or result shown). */
  locked: boolean
  /** Hints asked for so far: each increase asks the board for one more. */
  hints: number
}

interface Props {
  kind: PuzzleKind
  difficulty: Difficulty
  seed: number
  /** Width available for the board. */
  size: number
  /** What the result means here, e.g. "Cannon Volley ×1.3". */
  stakes?: string
  /** Gold per hint; 0 is free (practice). */
  hintCost?: number
  /** Most hints allowed (what the captain can afford). */
  hintBudget?: number
  onDone: (q: Quality, hints: number) => void
}

export const QUALITY_LABEL: Record<Quality, { text: string; color: string; emoji: string }> = {
  crit: { text: 'CRITICAL!', color: colors.gold, emoji: '🌟' },
  ok: { text: 'Solid', color: colors.good, emoji: '✅' },
  miss: { text: 'Fumbled', color: colors.bad, emoji: '💢' },
}

export function PuzzleHost({ kind, difficulty, seed, size, stakes, hintCost = 0, hintBudget = 3, onDone }: Props) {
  const times = PUZZLE_TIMES[kind][difficulty]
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
      Haptics.notificationAsync(
        q === 'crit' ? Haptics.NotificationFeedbackType.Success : q === 'ok' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      )
      setTimeout(() => onDone(q, hintsRef.current), 1300)
    },
    [onDone, bar],
  )

  const onReady = useCallback(() => {
    setStartedAt(Date.now())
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
    (info: FinishInfo) => {
      const secs = startedAt ? (Date.now() - startedAt) / 1000 : times.limit
      if (kind === 'flags') return finish(flagsQuality(info.mistakes ?? 0, info.solved))
      if (kind === 'gunner') return finish(gunnerQuality(info.hits ?? 0, info.solved))
      if (kind === 'pairs') return finish(pairsQuality(makePairs(seed, difficulty), info.mistakes ?? 0, info.solved))
      finish(gradeSolve(kind, difficulty, secs, info.solved, info.atPar ?? true))
    },
    [kind, difficulty, seed, startedAt, times.limit, finish],
  )

  const barStyle = useAnimatedStyle(() => ({
    width: `${bar.value * 100}%`,
    backgroundColor: bar.value > 0.5 ? colors.good : bar.value > 0.2 ? colors.warn : colors.bad,
  }))
  const info = PUZZLE_NAMES[kind]
  const critHint =
    kind === 'flags'
      ? 'No mistakes for a critical.'
      : kind === 'reef'
        ? `Fewest moves in ${times.crit}s for a critical.`
        : kind === 'gunner'
          ? 'Three hits for a critical.'
          : kind === 'pairs'
            ? `Few wrong guesses for a critical. ${times.limit}s to finish.`
            : `Under ${times.crit}s for a critical.`
  const viewProps: PuzzleViewProps = { seed, difficulty, size, onReady, onFinish, locked: !!result || left <= 0, hints }
  const canHint = !!startedAt && !result && left > 0 && hints < hintBudget
  const askHint = () => {
    if (!canHint) return
    Haptics.selectionAsync()
    hintsRef.current = hints + 1
    setHints(hints + 1)
  }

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
        {critHint}
        {stakes ? `  ·  ${stakes}` : ''}
      </Text>
      <View style={styles.track}>
        <Animated.View style={[styles.bar, barStyle]} />
      </View>
      <View style={styles.hintRow}>
        <Text style={styles.how}>{hints ? `💡 ${hints} hint${hints > 1 ? 's' : ''} used${hintCost ? ` · −${hints * hintCost}g` : ''}` : ' '}</Text>
        <Pressable onPress={askHint} disabled={!canHint} style={[styles.hintBtn, !canHint && { opacity: 0.35 }]}>
          <Text style={styles.hintText}>
            💡 Hint {hintCost ? `· ${hintCost}g` : '· free'}
            {hintBudget - hints < 3 ? ` (${Math.max(0, hintBudget - hints)} left)` : ''}
          </Text>
        </Pressable>
      </View>
      <View style={{ alignItems: 'center' }}>
        {kind === 'fuse' ? (
          <FuseView {...viewProps} />
        ) : kind === 'reef' ? (
          <ReefView {...viewProps} />
        ) : kind === 'gunner' ? (
          <GunnerView {...viewProps} />
        ) : kind === 'pairs' ? (
          <PairsView {...viewProps} />
        ) : (
          <FlagsView {...viewProps} />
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
  title: { color: colors.text, fontSize: 18, fontWeight: '900' },
  timer: { color: colors.gold, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  how: { color: colors.muted, fontSize: 13 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden', marginVertical: 6 },
  bar: { height: 8, borderRadius: 4 },
  hintRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hintBtn: { backgroundColor: colors.panelHi, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: colors.gold },
  hintText: { color: colors.gold, fontSize: 13, fontWeight: '800' },
  result: {
    position: 'absolute',
    top: '30%',
    alignSelf: 'center',
    backgroundColor: '#071A2CE6',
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
