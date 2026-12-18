// Hit the Target: tap a number, an operator, then another number to combine them. Reach the target.
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { applyOp, makeTarget, type Op } from 'src/common/core/capable'
import { colors } from 'src/theme'
import type { OwnViewProps } from './OwnHost'

interface Tile {
  id: number
  value: number
}

export function TargetView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const puzzle = useMemo(() => makeTarget(seed, difficulty), [seed, difficulty])
  const start = useMemo(() => puzzle.numbers.map((value, id) => ({ id, value })), [puzzle])
  const [tiles, setTiles] = useState<Tile[]>(start)
  const [history, setHistory] = useState<Tile[][]>([])
  const [first, setFirst] = useState<number | null>(null)
  const [op, setOp] = useState<Op | null>(null)
  const [nextId, setNextId] = useState(start.length)
  const [steps, setSteps] = useState<string[]>([])

  useEffect(() => onReady(), [onReady])

  const tapNumber = (t: Tile) => {
    if (locked) return
    Haptics.selectionAsync()
    if (first === null || op === null || first === t.id) {
      setFirst(first === t.id ? null : t.id)
      setOp(null)
      return
    }
    const a = tiles.find((x) => x.id === first)!
    const value = applyOp(a.value, op, t.value)
    if (value <= 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
      return
    }
    const made = { id: nextId, value }
    const next = [...tiles.filter((x) => x.id !== a.id && x.id !== t.id), made]
    setHistory([...history, tiles])
    setTiles(next)
    setSteps([...steps, `${a.value} ${op} ${t.value} = ${value}`])
    setNextId(nextId + 1)
    setFirst(made.id)
    setOp(null)
    if (value === puzzle.target) onFinish({ solved: true, mistakes: 0 })
  }

  const undo = () => {
    if (locked || !history.length) return
    setTiles(history[history.length - 1])
    setHistory(history.slice(0, -1))
    setSteps(steps.slice(0, -1))
    setFirst(null)
    setOp(null)
  }
  const reset = () => {
    if (locked) return
    setTiles(start)
    setHistory([])
    setSteps([])
    setFirst(null)
    setOp(null)
  }

  const tileW = Math.min(76, (size - 5 * 8) / Math.max(4, Math.min(6, tiles.length)))
  return (
    <View style={{ width: size, gap: 14, alignItems: 'center' }}>
      <View style={styles.targetBox}>
        <Text style={styles.targetLabel}>TARGET</Text>
        <Text style={styles.target}>{puzzle.target}</Text>
      </View>
      <View style={styles.row}>
        {tiles.map((t) => (
          <Animated.View key={t.id} entering={ZoomIn}>
            <Pressable onPress={() => tapNumber(t)} style={[styles.tile, { width: tileW }, first === t.id && styles.selected]}>
              <Text style={[styles.tileText, first === t.id && { color: colors.bg }]}>{t.value}</Text>
            </Pressable>
          </Animated.View>
        ))}
      </View>
      <View style={styles.row}>
        {(['+', '−', '×'] as Op[]).map((o) => (
          <Pressable
            key={o}
            disabled={first === null}
            onPress={() => {
              Haptics.selectionAsync()
              setOp(op === o ? null : o)
            }}
            style={[styles.op, op === o && styles.selected, first === null && { opacity: 0.35 }]}
          >
            <Text style={[styles.opText, op === o && { color: colors.bg }]}>{o}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.status}>{first === null ? 'Tap a number' : op === null ? 'Now an operator' : 'Now another number'}</Text>
      {steps.length ? <Text style={styles.steps}>{steps.join('   ·   ')}</Text> : null}
      {hints ? (
        <Text style={styles.hint}>
          💡 {puzzle.solution.slice(0, hints).map((s) => `${s.a} ${s.op} ${s.b} = ${s.result}`).join('  →  ')}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Pressable onPress={undo} style={styles.small}>
          <Text style={styles.smallText}>↩ Undo</Text>
        </Pressable>
        <Pressable onPress={reset} style={styles.small}>
          <Text style={styles.smallText}>⟲ Start over</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  targetBox: { backgroundColor: colors.panel, borderRadius: 16, paddingHorizontal: 28, paddingVertical: 8, alignItems: 'center', borderWidth: 2, borderColor: colors.gold },
  targetLabel: { color: colors.muted, fontSize: 11, fontWeight: '900', letterSpacing: 2 },
  target: { color: colors.gold, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  tile: { height: 62, borderRadius: 14, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  tileText: { color: colors.text, fontSize: 24, fontWeight: '900' },
  selected: { backgroundColor: colors.gold, borderColor: colors.gold },
  op: { width: 64, height: 52, borderRadius: 14, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  opText: { color: colors.text, fontSize: 26, fontWeight: '900' },
  status: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  steps: { color: colors.text, fontSize: 13, textAlign: 'center' },
  hint: { color: colors.gold, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  small: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.panel },
  smallText: { color: colors.muted, fontSize: 14, fontWeight: '800' },
})
