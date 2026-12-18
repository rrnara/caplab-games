// The multiple-choice puzzles: Gut Check, One Odd Word, Speed Round, What's Next, Match the Turn.
// Each is a few rounds of "look at this, pick one"; only the prompt and option faces differ.
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import {
  makeEstimate,
  makeOddWord,
  makeQuiz,
  makeSequence,
  makeTurn,
  type ChoiceRound,
  type EstimatePrompt,
  type OddPrompt,
  type SequencePrompt,
  type TurnPrompt,
} from 'src/common/core/capable'
import { recentQuiz, rememberQuiz } from 'src/game/storage'
import { colors } from 'src/theme'
import type { OwnViewProps } from './OwnHost'

type ChoiceKind = 'estimate' | 'oddword' | 'quiz' | 'sequence' | 'turn'

export function ChoicePuzzle({ kind, ...p }: OwnViewProps & { kind: string }) {
  const k = kind as ChoiceKind
  const rounds = useMemo((): ChoiceRound<unknown>[] => {
    switch (k) {
      case 'estimate':
        return makeEstimate(p.seed, p.difficulty)
      case 'oddword':
        return makeOddWord(p.seed, p.difficulty)
      case 'quiz': {
        const qs = makeQuiz(p.seed, p.difficulty, recentQuiz())
        rememberQuiz(qs.map((r) => r.prompt.q))
        return qs
      }
      case 'sequence':
        return makeSequence(p.seed, p.difficulty)
      case 'turn':
        return makeTurn(p.seed, p.difficulty)
    }
  }, [k, p.seed, p.difficulty])
  return <Choice {...p} kind={k} rounds={rounds} />
}

function Choice({ kind, rounds, size, hints, locked, onReady, onFinish }: OwnViewProps & { kind: ChoiceKind; rounds: ChoiceRound<unknown>[] }) {
  const [i, setI] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  // Wrong options removed by hints, per round.
  const [gone, setGone] = useState<number[]>([])
  const [hintsUsed, setHintsUsed] = useState(0)
  const round = rounds[i]

  useEffect(() => onReady(), [onReady])

  // Each new hint removes one wrong option from the current round (keeping at least two options).
  useEffect(() => {
    if (hints <= hintsUsed) return
    setHintsUsed(hints)
    const wrong = round.options.map((_, j) => j).filter((j) => j !== round.answer && !gone.includes(j))
    if (wrong.length > 1) setGone([...gone, wrong[0]])
  }, [hints, hintsUsed, round, gone])

  const choose = (j: number) => {
    if (locked || picked !== null) return
    const right = j === round.answer
    Haptics.notificationAsync(right ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning)
    setPicked(j)
    const m = mistakes + (right ? 0 : 1)
    setMistakes(m)
    setTimeout(
      () => {
        if (i + 1 >= rounds.length) return onFinish({ solved: true, mistakes: m })
        setI(i + 1)
        setPicked(null)
        setGone([])
      },
      right ? 450 : 1100,
    )
  }

  const twoCols = kind === 'turn' || kind === 'estimate' || kind === 'sequence'
  return (
    <View style={{ width: size, gap: 12 }}>
      <Text style={styles.count}>
        {i + 1} / {rounds.length}
        {mistakes ? `  ·  ${mistakes} wrong` : ''}
      </Text>
      <Animated.View key={i} entering={FadeInDown} style={{ gap: 12 }}>
        <Prompt kind={kind} prompt={round.prompt} size={size} answered={picked !== null} />
        <View style={[styles.options, twoCols && styles.grid]}>
          {round.options.map((o, j) => {
            if (gone.includes(j)) return <View key={j} style={[styles.option, twoCols && styles.half, { opacity: 0.15 }]} />
            const show = picked !== null && (j === round.answer || j === picked)
            const bg = !show ? colors.panelHi : j === round.answer ? colors.good : colors.bad
            return (
              <Pressable
                key={j}
                onPress={() => choose(j)}
                style={({ pressed }) => [styles.option, twoCols && styles.half, { backgroundColor: bg, opacity: pressed ? 0.8 : 1 }]}
              >
                <OptionFace kind={kind} value={o} size={size} dark={show} />
              </Pressable>
            )
          })}
        </View>
      </Animated.View>
    </View>
  )
}

function Prompt({ kind, prompt, size, answered }: { kind: ChoiceKind; prompt: unknown; size: number; answered: boolean }) {
  switch (kind) {
    case 'estimate':
      return <Dots prompt={prompt as EstimatePrompt} size={size} />
    case 'oddword':
      return (
        <Text style={styles.question}>
          Which one doesn’t belong?{answered ? <Text style={styles.reveal}>{`\nThe others are: ${(prompt as OddPrompt).link}`}</Text> : null}
        </Text>
      )
    case 'quiz':
      return <Text style={styles.question}>{(prompt as { q: string }).q}</Text>
    case 'sequence': {
      const s = prompt as SequencePrompt
      return (
        <View style={{ gap: 6 }}>
          <Text style={styles.sequence}>{[...s.shown, '?'].join('  ·  ')}</Text>
          {answered ? <Text style={styles.reveal}>Rule: {s.rule}</Text> : null}
        </View>
      )
    }
    case 'turn':
      return (
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Shape cells={(prompt as TurnPrompt).shape} cell={Math.min(26, size / 9)} color={colors.gold} />
          <Text style={styles.reveal}>Which is this shape, only turned?</Text>
        </View>
      )
  }
}

function OptionFace({ kind, value, size, dark }: { kind: ChoiceKind; value: string; size: number; dark: boolean }) {
  if (kind === 'turn') return <Shape cells={JSON.parse(value)} cell={Math.min(18, size / 14)} color={dark ? colors.bg : colors.text} />
  return <Text style={[styles.optionText, dark && { color: colors.bg }, kind === 'estimate' || kind === 'sequence' ? { fontSize: 22 } : null]}>{value}</Text>
}

/** Dots that show for a moment, then hide. */
function Dots({ prompt, size }: { prompt: EstimatePrompt; size: number }) {
  const [show, setShow] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setShow(false), prompt.flash)
    return () => clearTimeout(t)
  }, [prompt])
  const box = Math.min(size, 300)
  return (
    <View style={[styles.dots, { width: box, height: box * 0.75, alignSelf: 'center' }]}>
      {show ? (
        prompt.dots.map((d, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: d.x * box - d.r * box,
              top: d.y * box * 0.75 - d.r * box,
              width: d.r * 2 * box,
              height: d.r * 2 * box,
              borderRadius: d.r * box,
              backgroundColor: colors.gold,
            }}
          />
        ))
      ) : (
        <Animated.Text entering={FadeIn} style={styles.howMany}>
          How many?
        </Animated.Text>
      )}
    </View>
  )
}

export function Shape({ cells, cell, color }: { cells: [number, number][]; cell: number; color: string }): ReactNode {
  const rows = Math.max(...cells.map((c) => c[0])) + 1
  const cols = Math.max(...cells.map((c) => c[1])) + 1
  return (
    <View style={{ width: cols * cell, height: rows * cell }}>
      {cells.map(([r, c]) => (
        <View
          key={`${r}-${c}`}
          style={{ position: 'absolute', left: c * cell, top: r * cell, width: cell - 2, height: cell - 2, borderRadius: 3, backgroundColor: color }}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  count: { color: colors.muted, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  question: { color: colors.text, fontSize: 19, fontWeight: '800', textAlign: 'center', lineHeight: 26 },
  reveal: { color: colors.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  sequence: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center', fontVariant: ['tabular-nums'] },
  options: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  option: { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, minHeight: 54 },
  half: { width: '48.5%', minHeight: 70 },
  optionText: { color: colors.text, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  dots: { backgroundColor: colors.panel, borderRadius: 16, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  howMany: { color: colors.muted, fontSize: 20, fontWeight: '800' },
})
