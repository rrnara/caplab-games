// Grid Recall: a pattern lights up, then goes dark. Tap every square that was lit.
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { makeGrid } from 'src/common/core/capable'
import { colors } from 'src/theme'
import type { OwnViewProps } from './OwnHost'

/** Third wrong tap ends the puzzle. */
const MAX_WRONG = 3

export function GridView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const p = useMemo(() => makeGrid(seed, difficulty), [seed, difficulty])
  const [showing, setShowing] = useState(true)
  const [found, setFound] = useState<number[]>([])
  const [wrong, setWrong] = useState<number[]>([])
  /** A hint shows the pattern again, briefly. */
  const [peek, setPeek] = useState(false)

  // Show the pattern, then start the clock.
  useEffect(() => {
    const t = setTimeout(() => {
      setShowing(false)
      onReady()
    }, p.flash)
    return () => clearTimeout(t)
  }, [p, onReady])

  useEffect(() => {
    if (!hints) return
    setPeek(true)
    const t = setTimeout(() => setPeek(false), 700)
    return () => clearTimeout(t)
  }, [hints])

  const tap = (i: number) => {
    if (locked || showing || peek || found.includes(i) || wrong.includes(i)) return
    if (p.lit.includes(i)) {
      Haptics.selectionAsync()
      const f = [...found, i]
      setFound(f)
      if (f.length === p.lit.length) onFinish({ solved: true, mistakes: wrong.length })
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
      const w = [...wrong, i]
      setWrong(w)
      if (w.length >= MAX_WRONG) onFinish({ solved: false, mistakes: w.length })
    }
  }

  const cell = Math.min(64, (size - 16) / p.n)
  return (
    <View style={{ width: size, alignItems: 'center', gap: 12 }}>
      <Text style={styles.status}>
        {showing ? '👀 Remember the pattern…' : `Found ${found.length} / ${p.lit.length}${wrong.length ? `  ·  ${wrong.length} wrong (${MAX_WRONG} ends it)` : ''}`}
      </Text>
      <View style={[styles.board, { width: cell * p.n + 14 }]}>
        {Array.from({ length: p.n * p.n }, (_, i) => {
          const lit = ((showing || peek) && p.lit.includes(i)) || found.includes(i)
          return (
            <Pressable key={i} onPress={() => tap(i)} style={{ width: cell, height: cell, padding: 4 }}>
              <View style={[styles.cell, lit && styles.lit, found.includes(i) && styles.found, wrong.includes(i) && styles.wrong]} />
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  status: { color: colors.muted, fontSize: 14, fontWeight: '800' },
  board: { flexDirection: 'row', flexWrap: 'wrap', padding: 6, borderRadius: 16, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border },
  cell: { flex: 1, borderRadius: 10, backgroundColor: colors.panelHi, borderWidth: 1, borderColor: colors.border },
  lit: { backgroundColor: '#7C6CFF', borderColor: '#B4AAFF' },
  found: { backgroundColor: colors.good, borderColor: colors.good },
  wrong: { backgroundColor: colors.bad, borderColor: colors.bad },
})
