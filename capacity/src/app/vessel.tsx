// Measuring and Canal Locks: turn-based. Each pour, fill, empty, valve or boat move is one move;
// three stars for matching the fewest possible (par). Undo is free; a hint shows the next best move.
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown, SlideInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  applyMove,
  describeMove,
  goalMet,
  solveVessels,
  startVessels,
  vesselLevelById,
  vesselLevelsIn,
  vesselPar,
  vesselStars,
  type VesselLevel,
  type VesselMove,
  type VesselState,
} from 'src/common/core/capacity'
import { Button, Stars } from 'src/components/ui'
import { VesselBoard, type Flash } from 'src/components/VesselBoard'
import { levelOpen, useProgress } from 'src/game/progress'
import { colors } from 'src/theme'

export default function VesselScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const level = vesselLevelById(id ?? '')
  if (!level) return null
  return <Game key={level.id} level={level} />
}

function Game({ level }: { level: VesselLevel }) {
  const { progress, record } = useProgress()
  const { width: winW, height: winH } = useWindowDimensions()
  const locks = level.chapter === 5
  const par = useMemo(() => vesselPar(level), [level])
  const [history, setHistory] = useState<VesselState[]>(() => [startVessels(level)])
  const [selected, setSelected] = useState<string | null>(null)
  const [hints, setHints] = useState(0)
  const [hint, setHint] = useState<{ move: VesselMove | null; text: string } | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [flash, setFlash] = useState<Flash>(null)
  const [stars, setStars] = useState<number | null>(null)
  const [showResult, setShowResult] = useState(false)

  const state = history[history.length - 1]
  const moves = history.length - 1
  const done = stars !== null
  const boardW = winW - 16
  const boardH = Math.max(320, winH - 300)

  // Locks: where the boat could go right now.
  const boatTargets = useMemo(
    () => (state.boat ? level.vessels.filter((v) => v.kind === 'chamber' && applyMove(level, state, { kind: 'boat', to: v.id })).map((v) => v.id) : []),
    [level, state],
  )

  const play = (m: VesselMove, failNote: string) => {
    if (done) return
    const next = applyMove(level, state, m)
    setSelected(null)
    if (!next) {
      setNote(failNote)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
      return
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setNote(null)
    setHint(null)
    setFlash({ move: m, n: history.length })
    setHistory((h) => [...h, next])
    if (goalMet(level, next)) {
      const s = vesselStars(level, history.length, hints)
      setStars(s)
      record(level.id, s)
      setTimeout(() => {
        setShowResult(true)
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      }, 800)
    }
  }

  const tapVessel = (id: string) => {
    if (done) return
    if (locks) {
      if (boatTargets.includes(id)) play({ kind: 'boat', to: id }, '')
      else if (state.boat === id) setNote('The boat moves when a lock next to it is level with this one. Open valves to even them out.')
      else if (level.vessels.find((v) => v.id === id)?.kind === 'basin') setNote('Side ponds fill and empty through their valve.')
      else setNote('The boat can only move into the next lock once both are level.')
      return
    }
    if (!selected) {
      setSelected(id)
      setNote(null)
    } else if (selected === id) setSelected(null)
    else play({ kind: 'pour', from: selected, to: id }, state.amounts[selected] === 0 ? 'That jug is empty.' : 'That jug is already full.')
  }

  const tapValve = (id: string) => play({ kind: 'valve', id }, 'Nothing would flow: the water on both sides is already as level as it gets.')

  const undo = () => {
    if (history.length < 2 || done) return
    setHistory((h) => h.slice(0, -1))
    setSelected(null)
    setFlash(null)
    setNote(null)
    setHint(null)
  }
  const reset = () => {
    setHistory([startVessels(level)])
    setSelected(null)
    setFlash(null)
    setNote(null)
    setHint(null)
    setStars(null)
    setShowResult(false)
  }
  const askHint = () => {
    if (done) return
    const path = solveVessels(level, state)
    if (!path || !path.length) {
      setHint({ move: null, text: 'No way to finish from here. Undo a few moves, or start again.' })
      return
    }
    setHints((n) => n + 1)
    setHint({ move: path[0], text: `${describeMove(level, path[0])} (${path.length} move${path.length > 1 ? 's' : ''} to go)` })
    setSelected(null)
    Haptics.selectionAsync()
  }

  const inCh = vesselLevelsIn(level.chapter)
  const next = inCh[inCh.findIndex((l) => l.id === level.id) + 1]
  const nextOpen = next && stars && levelOpen({ ...progress, stars: { ...progress.stars, [level.id]: Math.max(stars, progress.stars[level.id] ?? 0) } }, next.id)
  const twoStar = par + Math.max(2, Math.ceil(par / 4))

  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
      <View style={styles.head}>
        <Text style={styles.back} onPress={() => router.back()} suppressHighlighting>
          ‹
        </Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {level.id} · {level.name}
          </Text>
          <Text style={[styles.tip, (hint || note) && { color: colors.text }]} numberOfLines={3}>
            {hint ? `💡 ${hint.text}` : note ?? level.tip}
          </Text>
        </View>
        <Stars n={progress.stars[level.id] ?? 0} size={15} />
      </View>

      <View style={{ alignItems: 'center' }}>
        <VesselBoard
          level={level}
          state={state}
          width={boardW}
          height={boardH}
          selected={selected}
          hint={hint?.move ?? null}
          flash={flash}
          boatTargets={done ? [] : boatTargets}
          onVessel={tapVessel}
          onValve={tapValve}
        />
      </View>

      <View style={styles.counter}>
        <Text style={[styles.moves, moves > par && { color: moves > twoStar ? colors.bad : colors.warn }]}>Moves {moves}</Text>
        <Text style={styles.par}>
          ⭐⭐⭐ in {par} · ⭐⭐ in {twoStar}
        </Text>
      </View>

      <View style={styles.bar}>
        {selected && (level.tap || level.drain) ? (
          <>
            {level.tap && <Button tone="primary" label="🚰 Fill" onPress={() => play({ kind: 'fill', to: selected }, 'It’s already full.')} style={{ flex: 1 }} />}
            {level.drain && <Button tone="plain" label="⤓ Empty" onPress={() => play({ kind: 'empty', from: selected }, 'It’s already empty.')} style={{ flex: 1 }} />}
            <Button tone="quiet" label="✕" onPress={() => setSelected(null)} />
          </>
        ) : (
          <>
            <Button tone="plain" label="↶ Undo" disabled={moves === 0 || done} onPress={undo} style={{ flex: 1 }} />
            <Button tone="plain" label="Reset" disabled={moves === 0} onPress={reset} />
            <Button tone="plain" label={`💡${hints ? ` ${hints}` : ''}`} onPress={askHint} disabled={done} />
          </>
        )}
      </View>
      {!locks && !selected && !done && <Text style={styles.help}>Tap a jug, then tap another to pour.{level.tap ? ' Or tap a jug to fill or empty it.' : ''}</Text>}
      {locks && !done && <Text style={styles.help}>Tap a valve wheel to let water level out. Tap ⛵› to move the boat.</Text>}

      {showResult && stars !== null && (
        <Animated.View entering={SlideInDown.springify().damping(18)} style={styles.result}>
          <Animated.View entering={FadeInDown.delay(150)} style={{ alignItems: 'center', gap: 4 }}>
            <Stars n={stars} size={44} />
            <Text style={styles.resultTitle}>{moves <= par ? (locks ? 'Made it to the top!' : 'Measured to perfection!') : stars >= 2 ? 'Done, nearly the shortest way.' : 'Done! There’s a shorter way.'}</Text>
            <Text style={styles.resultSmall}>
              {moves} moves · par {par}
              {hints ? `  ·  💡 ${hints} hint${hints > 1 ? 's' : ''} (−${hints}⭐)` : ''}
            </Text>
          </Animated.View>
          <View style={styles.resultButtons}>
            <Button tone="plain" label="↻ Retry" onPress={reset} style={{ flex: 1 }} />
            {nextOpen ? (
              <Button tone="good" label="Next ›" onPress={() => router.replace(`/vessel?id=${next.id}`)} style={{ flex: 1 }} />
            ) : (
              <Button label="Levels" onPress={() => router.back()} style={{ flex: 1 }} />
            )}
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, minHeight: 78 },
  back: { fontSize: 34, color: colors.waterDeep, fontWeight: '700', marginTop: -6, paddingRight: 6 },
  title: { color: colors.text, fontSize: 20, fontWeight: '900' },
  tip: { color: colors.muted, fontSize: 15, marginTop: 2, lineHeight: 19 },
  counter: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 10 },
  moves: { fontSize: 22, fontWeight: '900', color: colors.text, fontVariant: ['tabular-nums'] },
  par: { fontSize: 14, color: colors.muted, fontWeight: '800' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 8, minHeight: 60 },
  help: { textAlign: 'center', color: colors.muted, fontSize: 14, paddingHorizontal: 16, paddingTop: 6 },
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
  resultSmall: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  resultButtons: { flexDirection: 'row', gap: 8 },
})
