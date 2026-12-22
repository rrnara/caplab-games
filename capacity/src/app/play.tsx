import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, SlideInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  act,
  buckets,
  controlLabels,
  DT,
  grade,
  hintFor,
  interactive,
  isControl,
  levelById,
  makeDaily,
  nextLevel,
  nodeById,
  replay,
  settingCount,
  startSettings,
  startSim,
  step,
  type Action,
  type Grade,
  type Level,
  type SimState,
} from 'src/common/core/capacity'
import { amount, Board, boardHeight } from 'src/components/Board'
import { Button, Stars } from 'src/components/ui'
import { levelOpen, todayKey, useProgress } from 'src/game/progress'
import { colors } from 'src/theme'

const dailyCache = new Map<string, Level>()

export default function Play() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const level = useMemo(() => {
    if (id !== 'daily') return levelById(id ?? '')
    const key = todayKey()
    if (!dailyCache.has(key)) dailyCache.set(key, makeDaily(key))
    return dailyCache.get(key)
  }, [id])
  if (!level) return null
  return <Game key={level.id} level={level} />
}

type Phase = 'plan' | 'count' | 'run' | 'done'
const SPEEDS = [0.5, 1, 2]

function Game({ level }: { level: Level }) {
  const { progress, record, setSpeed } = useProgress()
  const { width: winW, height: winH } = useWindowDimensions()
  const boardW = Math.min(winW - 16, ((winH - 270) / 10.6) * 6.4)
  const labels = useMemo(() => controlLabels(level), [level])
  const live = interactive(level)
  const isDaily = level.id.startsWith('daily-')

  const [phase, setPhase] = useState<Phase>(level.planning ? 'plan' : 'count')
  const [setting, setSetting] = useState(() => startSettings(level))
  const [history, setHistory] = useState<Record<string, number>[]>([])
  const [sim, setSim] = useState<SimState>(() => startSim(level))
  const [count, setCount] = useState(3)
  const [hints, setHints] = useState(0)
  const [liveHint, setLiveHint] = useState(0)
  const [hint, setHint] = useState<{ id?: string; text: string } | null>(null)
  const [result, setResult] = useState<Grade | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  const [showResult, setShowResult] = useState(true)
  const simRef = useRef(sim)
  const actions = useRef<Action[]>([])
  const runSetting = useRef(setting)
  const speedRef = useRef(progress.speed)
  speedRef.current = progress.speed
  const hintsRef = useRef(0)
  hintsRef.current = hints

  const planSim = useMemo(() => startSim(level, setting), [level, setting])

  const finish = useCallback(
    (s: SimState) => {
      const g = grade(level, s, hintsRef.current)
      setResult(g)
      setShowResult(true)
      setPhase('done')
      record(level.id, g.stars)
      Haptics.notificationAsync(g.stars ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error)
    },
    [level, record],
  )

  const begin = useCallback(
    (from: Record<string, number>) => {
      runSetting.current = from
      actions.current = []
      const s = startSim(level, from)
      simRef.current = s
      setSim(s)
      setPhase('run')
    },
    [level],
  )

  // Live levels count down, then start with the level's own settings.
  useEffect(() => {
    if (phase !== 'count') return
    setCount(3)
    let n = 3
    const id = setInterval(() => {
      n -= 1
      if (n <= 0) {
        clearInterval(id)
        begin(startSettings(level))
      } else setCount(n)
    }, 650)
    return () => clearInterval(id)
  }, [phase, begin, level])

  // The run: step the water in real time (times the speed setting).
  useEffect(() => {
    if (phase !== 'run') return
    let raf = 0
    let last = Date.now()
    let acc = 0
    let still = 0
    const frame = () => {
      const now = Date.now()
      acc += (now - last) * speedRef.current
      last = now
      let s = simRef.current
      let n = 0
      let settled = false
      while (acc >= DT * 1000 && !s.done && n < 12) {
        s = step(level, s)
        acc -= DT * 1000
        n++
        // Interactive runs finish by themselves once every bucket is on its line and the water has stopped.
        if (live) {
          still = !s.moving && s.clogged.length === 0 ? still + 1 : 0
          if (still >= 30 && buckets(level).every((b) => Math.abs(s.fill[b.id] - b.target) <= b.tol + 1e-6)) settled = true
        }
      }
      if (n >= 12) acc = 0
      simRef.current = s
      setSim(s)
      if (s.done || settled) finish(s)
      else raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [phase, level, live, finish])

  const tapControl = (id: string) => {
    Haptics.selectionAsync()
    if (phase === 'plan') {
      const c = nodeById(level, id)
      if (!isControl(c)) return
      setHistory((h) => [...h, setting])
      setSetting({ ...setting, [id]: (setting[id] + 1) % settingCount(c) })
      if (hint?.id === id) setHint(null)
      return
    }
    if (phase !== 'run') return
    const s = act(level, simRef.current, { kind: 'toggle', id })
    actions.current.push({ tick: s.tick, kind: 'toggle', id })
    simRef.current = s
    setSim(s)
    if (hint?.id === id) setHint(null)
  }
  const clearClog = (pipeId: string) => {
    if (phase !== 'run') return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    const s = act(level, simRef.current, { kind: 'clear', id: pipeId })
    actions.current.push({ tick: s.tick, kind: 'clear', id: pipeId })
    simRef.current = s
    setSim(s)
  }
  const canTap = (id: string) => {
    if (phase === 'plan') {
      const n = level.nodes.find((x) => x.id === id)
      return !!n && isControl(n) && !n.fixed
    }
    if (phase !== 'run') return false
    const n = level.nodes.find((x) => x.id === id)
    if (!n) return sim.clogged.includes(id)
    return isControl(n) && !!n.live
  }

  const askHint = () => {
    const h =
      phase === 'plan'
        ? hintFor(level, setting, 0)
        : hintFor(level, { ...startSettings(level), ...level.solution.set }, liveHint)
    if (!h) {
      setHint({ text: phase === 'plan' ? 'Your setup matches. Press Go!' : 'Nothing more to tell: you’ve got this.' })
      return
    }
    if (phase !== 'plan') setLiveHint((i) => i + 1)
    setHints((n) => n + 1)
    setHint(h)
    Haptics.selectionAsync()
  }

  const retry = () => {
    setResult(null)
    setScrub(null)
    setHint(null)
    setLiveHint(0)
    const s = startSim(level, runSetting.current)
    simRef.current = s
    setSim(s)
    if (level.planning) {
      setSetting(runSetting.current)
      setPhase('plan')
    } else setPhase('count')
  }

  const next = isDaily ? undefined : nextLevel(level.id)
  const replaySim = useMemo(() => (scrub === null ? null : replay(level, runSetting.current, actions.current, scrub)), [scrub, level])
  const shown = replaySim ?? (phase === 'plan' ? planSim : sim)
  const endTick = sim.tick

  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {isDaily ? '📅 Daily' : level.id} · {level.name}
          </Text>
          <Text style={styles.tip} numberOfLines={3}>
            {hint ? `💡 ${hint.text}` : level.tip}
          </Text>
        </View>
        <Stars n={isDaily ? (progress.daily[level.id.slice(6)] ?? 0) : (progress.stars[level.id] ?? 0)} size={15} />
      </View>

      <View style={{ alignItems: 'center' }}>
        <Board
          level={level}
          sim={shown}
          width={boardW}
          labels={labels}
          canTap={canTap}
          onTap={tapControl}
          onClear={clearClog}
          hintId={hint?.id}
          running={phase === 'run'}
        />
        {phase === 'count' && (
          <Animated.View entering={FadeIn} style={[styles.countWrap, { height: boardHeight(boardW) }]} pointerEvents="none">
            <Text style={styles.count}>{count}</Text>
            <Text style={styles.countText}>Water’s coming!</Text>
          </Animated.View>
        )}
      </View>

      <View style={styles.bar}>
        {phase === 'plan' && (
          <>
            <Button tone="plain" label="↶" disabled={!history.length} onPress={() => (setSetting(history[history.length - 1]), setHistory((h) => h.slice(0, -1)))} />
            <Button tone="plain" label="Reset" disabled={!history.length} onPress={() => (setHistory((h) => [...h, setting]), setSetting(startSettings(level)))} />
            <Button tone="plain" label={`💡${hints ? ` ${hints}` : ''}`} onPress={askHint} />
            <Button label="▶  Go" tone="good" onPress={() => (setHint(null), begin(setting))} style={{ flex: 1 }} />
          </>
        )}
        {(phase === 'run' || phase === 'count') && (
          <>
            <View style={styles.speeds}>
              {SPEEDS.map((v) => (
                <Pressable key={v} onPress={() => setSpeed(v)} style={[styles.speed, progress.speed === v && styles.speedOn]}>
                  <Text style={[styles.speedText, progress.speed === v && { color: '#FFF' }]}>{v === 0.5 ? '½×' : `${v}×`}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.spill}>💦 {amount(sim.waste)}</Text>
            {live && <Button tone="plain" label={`💡${hints ? ` ${hints}` : ''}`} onPress={askHint} />}
            {live && <Button label="Done" onPress={() => phase === 'run' && finish(simRef.current)} style={{ minWidth: 76 }} />}
          </>
        )}
        {phase === 'done' && !showResult && (
          <Scrubber
            tick={scrub ?? endTick}
            end={endTick}
            onChange={setScrub}
            onClose={() => (setScrub(null), setShowResult(true))}
          />
        )}
      </View>

      {phase === 'done' && result && showResult && (
        <Animated.View entering={SlideInDown.springify().damping(18)} style={styles.result}>
          <Animated.View entering={FadeInDown.delay(150)} style={{ alignItems: 'center', gap: 4 }}>
            <Stars n={result.stars} size={44} />
            <Text style={styles.resultTitle}>{verdict(result)}</Text>
            <Text style={styles.resultLine}>
              {buckets(level)
                .map((b) => `${result.hits[b.id] ? '✅' : '❌'} ${b.icon} ${amount(sim.fill[b.id])}/${amount(b.target)}`)
                .join('   ')}
            </Text>
            <Text style={styles.resultSmall}>
              💦 Spilled {amount(result.waste)}
              {result.bursts ? `  ·  💥 ${result.bursts} burst` : ''}
              {hints ? `  ·  💡 ${hints} hint${hints > 1 ? 's' : ''} (−${hints}⭐)` : ''}
            </Text>
          </Animated.View>
          <View style={styles.resultButtons}>
            <Button tone="plain" label="⏪ Rewind" onPress={() => (setShowResult(false), setScrub(endTick))} />
            <Button tone="plain" label="↻ Retry" onPress={retry} style={{ flex: 1 }} />
            {next && result.stars > 0 && levelOpen({ ...progress, stars: { ...progress.stars, [level.id]: Math.max(result.stars, progress.stars[level.id] ?? 0) } }, next.id) ? (
              <Button tone="good" label="Next ›" onPress={() => router.replace(`/play?id=${next.id}`)} style={{ flex: 1 }} />
            ) : (
              <Button label="Levels" onPress={() => router.back()} style={{ flex: 1 }} />
            )}
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  )
}

function verdict(g: Grade) {
  if (!g.solved) return 'Not quite. Every bucket needs to hit its line.'
  if (g.bursts) return 'Filled, but a pipe burst!'
  if (g.stars === 3) return 'Perfect flow!'
  if (g.stars === 2) return 'Nicely done. A little spilled.'
  return 'Filled, with water to spare. Try spilling less.'
}

/** Drag through the finished run to see what happened when. */
function Scrubber({ tick, end, onChange, onClose }: { tick: number; end: number; onChange: (t: number) => void; onClose: () => void }) {
  const [w, setW] = useState(1)
  const at = (x: number) => onChange(Math.round(Math.max(0, Math.min(1, x / w)) * end))
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text style={styles.scrubTime}>{(tick * DT).toFixed(1)}s</Text>
      <View
        style={styles.scrubTrack}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => at(e.nativeEvent.locationX)}
        onResponderMove={(e) => at(e.nativeEvent.locationX)}
      >
        <View pointerEvents="none" style={[styles.scrubFill, { width: `${(tick / Math.max(1, end)) * 100}%` }]} />
        <View pointerEvents="none" style={[styles.scrubKnob, { left: `${(tick / Math.max(1, end)) * 100}%` }]} />
      </View>
      <Button tone="plain" label="✕" onPress={onClose} />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  back: { fontSize: 34, color: colors.waterDeep, fontWeight: '700', marginTop: -6 },
  title: { color: colors.text, fontSize: 20, fontWeight: '900' },
  tip: { color: colors.muted, fontSize: 15, marginTop: 2, lineHeight: 19 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10, minHeight: 62 },
  speeds: { flexDirection: 'row', backgroundColor: colors.panelHi, borderRadius: 12, padding: 3 },
  speed: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 9 },
  speedOn: { backgroundColor: colors.waterDeep },
  speedText: { fontWeight: '900', color: colors.text, fontSize: 16 },
  spill: { flex: 1, color: colors.muted, fontWeight: '900', textAlign: 'center', fontSize: 17 },
  countWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 96, fontWeight: '900', color: colors.waterDeep, textShadowColor: '#FFFFFF', textShadowRadius: 12 },
  countText: { fontSize: 18, fontWeight: '900', color: colors.text },
  result: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 24,
    backgroundColor: colors.panel,
    borderRadius: 22,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
  resultTitle: { fontSize: 23, fontWeight: '900', color: colors.text, textAlign: 'center' },
  resultLine: { fontSize: 16, color: colors.text, fontWeight: '800', textAlign: 'center', lineHeight: 24 },
  resultSmall: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  resultButtons: { flexDirection: 'row', gap: 8 },
  scrubTime: { width: 44, fontWeight: '900', color: colors.text, fontVariant: ['tabular-nums'] },
  scrubTrack: { flex: 1, height: 28, justifyContent: 'center' },
  scrubFill: { position: 'absolute', left: 0, height: 6, borderRadius: 3, backgroundColor: colors.water },
  scrubKnob: { position: 'absolute', width: 22, height: 22, marginLeft: -11, borderRadius: 11, backgroundColor: colors.waterDeep, borderWidth: 3, borderColor: '#FFF' },
})
