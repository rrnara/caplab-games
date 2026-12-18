// Runs a session: the Daily Climb, a Quick Mix, or practice for one Capability. Every result is
// saved as it happens, so leaving midway loses nothing (the Daily Climb resumes where you stopped).
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  CAPABILITIES,
  currentStreak,
  dailyPlan,
  finishDaily,
  levelOf,
  mixPlan,
  practicePlan,
  recordResult,
  type Capability,
  type Profile,
  type Quality,
  type SessionPuzzle,
} from 'src/common/core/capable'
import { QUALITY_LABEL } from 'src/common/ui/puzzles/PuzzleHost'
import { CapPuzzle } from 'src/components/puzzles/CapPuzzle'
import { Button, Card } from 'src/components/ui'
import { PUZZLE_INFO } from 'src/game/puzzles'
import { loadDailyRun, loadProfile, saveDailyRun, saveProfile, todayKey } from 'src/game/storage'
import { CAP_STYLE, colors } from 'src/theme'

type Mode = 'daily' | 'mix' | 'practice'

interface Outcome {
  puzzle: SessionPuzzle
  quality: Quality
  gained: number
  levelUp: number | null
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 32)

export default function Play() {
  const params = useLocalSearchParams<{ mode?: string; cap?: string }>()
  const mode = (params.mode ?? 'mix') as Mode
  const cap = (CAPABILITIES as string[]).includes(params.cap ?? '') ? (params.cap as Capability) : 'logic'
  const { width } = useWindowDimensions()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [plan, setPlan] = useState<SessionPuzzle[]>([])
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<'intro' | 'play' | 'result' | 'done'>('intro')
  const [outcomes, setOutcomes] = useState<Outcome[]>([])
  const today = todayKey()

  useEffect(() => {
    ;(async () => {
      const p = await loadProfile()
      setProfile(p)
      if (mode === 'daily') {
        const run = await loadDailyRun(today)
        setPlan(dailyPlan(p, today))
        setIndex(run.grades.length)
        if (run.grades.length >= 6 || p.daily[today]) setPhase('done')
      } else if (mode === 'practice') setPlan(practicePlan(p, cap, randomSeed()))
      else setPlan(mixPlan(p, randomSeed()))
    })()
  }, [mode, cap, today])

  if (!profile || !plan.length) return <SafeAreaView style={styles.safe} />
  const current = plan[index]

  const onDone = async (quality: Quality) => {
    const r = recordResult(profile, current.capability, quality, current.difficulty)
    let p = r.profile
    if (mode === 'daily') {
      const run = await loadDailyRun(today)
      const grades = [...run.grades, quality]
      await saveDailyRun({ date: today, grades })
      if (grades.length >= plan.length) p = finishDaily(p, today, grades)
    }
    await saveProfile(p)
    setProfile(p)
    setOutcomes([...outcomes, { puzzle: current, quality, gained: r.gained, levelUp: r.levelUp }])
    setPhase('result')
  }

  const next = () => {
    if (index + 1 >= plan.length) return setPhase('done')
    setIndex(index + 1)
    setPhase('intro')
  }

  const title = mode === 'daily' ? '🧗 Daily Climb' : mode === 'mix' ? '🎲 Quick Mix' : `${CAP_STYLE[cap].emoji} ${CAP_STYLE[cap].name} practice`
  const last = outcomes.at(-1)

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.close}>✕</Text>
        </Pressable>
        <Text style={styles.topTitle}>{title}</Text>
        <Text style={styles.step}>{phase === 'done' ? '' : `${index + 1} / ${plan.length}`}</Text>
      </View>
      <View style={styles.dots}>
        {plan.map((x, i) => {
          const o = mode === 'daily' ? null : outcomes[i]
          return <View key={i} style={[styles.dot, { backgroundColor: i < index || phase === 'done' || (i === index && phase === 'result') ? (o ? QUALITY_LABEL[o.quality].color : CAP_STYLE[x.capability].color) : colors.border }]} />
        })}
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {phase === 'intro' ? (
          <Intro key={index} puzzle={current} onStart={() => setPhase('play')} />
        ) : phase === 'play' ? (
          <Animated.View entering={FadeIn} style={styles.board}>
            <CapPuzzle key={index} kind={current.kind} difficulty={current.difficulty} seed={current.seed} size={width - 56} onDone={onDone} />
          </Animated.View>
        ) : phase === 'result' && last ? (
          <Result outcome={last} profile={profile} last={index + 1 >= plan.length} onNext={next} />
        ) : (
          <Summary mode={mode} outcomes={outcomes} profile={profile} today={today} />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function Intro({ puzzle, onStart }: { puzzle: SessionPuzzle; onStart: () => void }) {
  const info = PUZZLE_INFO[puzzle.kind]
  const s = CAP_STYLE[puzzle.capability]
  return (
    <Animated.View entering={FadeInDown.springify()} style={{ gap: 14 }}>
      <Card style={[styles.intro, { borderColor: s.color }]}>
        <Text style={[styles.capTag, { color: s.color }]}>
          {s.emoji} {s.name.toUpperCase()}
        </Text>
        <Text style={styles.introEmoji}>{info.emoji}</Text>
        <Text style={styles.introName}>
          {info.name} <Text style={styles.stars}>{'★'.repeat(puzzle.difficulty)}</Text>
        </Text>
        <Text style={styles.introHow}>{info.how}</Text>
      </Card>
      <Button big label="Start ▶" onPress={onStart} />
    </Animated.View>
  )
}

function Result({ outcome, profile, last, onNext }: { outcome: Outcome; profile: Profile; last: boolean; onNext: () => void }) {
  const q = QUALITY_LABEL[outcome.quality]
  const s = CAP_STYLE[outcome.puzzle.capability]
  const lv = levelOf(profile.xp[outcome.puzzle.capability])
  return (
    <Animated.View entering={ZoomIn.springify()} style={{ gap: 14 }}>
      <Card style={[styles.result, { borderColor: q.color }]}>
        <Text style={styles.resultEmoji}>{q.emoji}</Text>
        <Text style={[styles.resultText, { color: q.color }]}>{q.text}</Text>
        <Text style={styles.xp}>
          +{outcome.gained} XP {s.emoji} {s.name}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${(lv.into / lv.need) * 100}%`, backgroundColor: s.color }]} />
        </View>
        <Text style={styles.small}>
          Level {lv.level} · {lv.need - lv.into} XP to level {lv.level + 1}
        </Text>
        {outcome.levelUp ? (
          <Animated.Text entering={ZoomIn.delay(250)} style={styles.levelUp}>
            🎉 {s.name} level {outcome.levelUp}!
          </Animated.Text>
        ) : null}
      </Card>
      <Button big label={last ? 'See results' : 'Next puzzle →'} onPress={onNext} />
    </Animated.View>
  )
}

function Summary({ mode, outcomes, profile, today }: { mode: Mode; outcomes: Outcome[]; profile: Profile; today: string }) {
  const daily = profile.daily[today]
  const xp = outcomes.reduce((n, o) => n + o.gained, 0)
  const grades = mode === 'daily' && daily ? daily.grades : outcomes.map((o) => o.quality)
  const streak = currentStreak(profile, today)
  return (
    <Animated.View entering={FadeInDown.springify()} style={{ gap: 14 }}>
      <Card style={styles.summary}>
        <Text style={styles.summaryTitle}>{mode === 'daily' ? '🧗 Climb complete!' : '🏁 Session complete'}</Text>
        <Text style={styles.grades}>{grades.map((g) => QUALITY_LABEL[g].emoji).join(' ')}</Text>
        {xp ? <Text style={styles.xp}>+{xp} XP</Text> : null}
        {mode === 'daily' ? <Text style={styles.streak}>🔥 {streak}-day streak{streak === profile.streak.best && streak > 1 ? ' · your best yet!' : ''}</Text> : null}
        {outcomes.map((o, i) => (
          <View key={i} style={styles.line}>
            <Text style={styles.lineText}>
              {CAP_STYLE[o.puzzle.capability].emoji} {PUZZLE_INFO[o.puzzle.kind].name}
            </Text>
            <Text style={[styles.lineText, { color: QUALITY_LABEL[o.quality].color }]}>
              {QUALITY_LABEL[o.quality].emoji} +{o.gained}
            </Text>
          </View>
        ))}
      </Card>
      {mode !== 'daily' ? <Button big label="Play again" onPress={() => router.replace(`/play?mode=${mode}${mode === 'practice' ? `&cap=${outcomes[0]?.puzzle.capability ?? 'logic'}` : ''}`)} /> : null}
      <Button label="Home" color={colors.panelHi} onPress={() => router.back()} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 6 },
  close: { color: colors.muted, fontSize: 22, fontWeight: '800' },
  topTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  step: { color: colors.muted, fontSize: 14, fontWeight: '800', minWidth: 30, textAlign: 'right' },
  dots: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingVertical: 10 },
  dot: { flex: 1, height: 5, borderRadius: 3 },
  content: { padding: 16, paddingBottom: 40 },
  board: { backgroundColor: colors.panel, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: colors.border },
  intro: { alignItems: 'center', gap: 8, borderWidth: 2, paddingVertical: 24 },
  capTag: { fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
  introEmoji: { fontSize: 64 },
  introName: { color: colors.text, fontSize: 24, fontWeight: '900' },
  stars: { color: colors.gold, fontSize: 18 },
  introHow: { color: colors.muted, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  result: { alignItems: 'center', gap: 8, borderWidth: 2, paddingVertical: 24 },
  resultEmoji: { fontSize: 56 },
  resultText: { fontSize: 30, fontWeight: '900' },
  xp: { color: colors.gold, fontSize: 18, fontWeight: '900' },
  track: { alignSelf: 'stretch', height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden', marginHorizontal: 12 },
  fill: { height: 8, borderRadius: 4 },
  small: { color: colors.muted, fontSize: 13 },
  levelUp: { color: colors.good, fontSize: 20, fontWeight: '900', marginTop: 6 },
  summary: { gap: 10, alignItems: 'stretch' },
  summaryTitle: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  grades: { fontSize: 28, textAlign: 'center', letterSpacing: 3 },
  streak: { color: colors.warn, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineText: { color: colors.text, fontSize: 15, fontWeight: '700' },
})
