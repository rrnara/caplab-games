// Switch It Off: tapping a light flips it and its four neighbours. Turn every light off.
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { lightsRemaining, makeLights, pressLight } from 'src/common/core/capable'
import { colors } from 'src/theme'
import type { OwnViewProps } from './OwnHost'

export function LightsView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const p = useMemo(() => makeLights(seed, difficulty), [seed, difficulty])
  const [on, setOn] = useState(p.on)
  const [taps, setTaps] = useState<number[]>([])

  useEffect(() => onReady(), [onReady])

  const tap = (i: number) => {
    if (locked) return
    Haptics.selectionAsync()
    const next = pressLight(p.n, on, i)
    const t = [...taps, i]
    setOn(next)
    setTaps(t)
    // Over the board's own number of presses counts as one mistake: still Solid.
    if (next.every((x) => !x)) onFinish({ solved: true, mistakes: t.length > p.presses.length ? 1 : 0 })
  }
  const reset = () => {
    if (locked) return
    setOn(p.on)
    setTaps([])
  }
  const hinted = hints ? lightsRemaining(p, taps).slice(0, hints) : []
  const cell = Math.min(72, (size - 16) / p.n)

  return (
    <View style={{ width: size, alignItems: 'center', gap: 12 }}>
      <Text style={styles.moves}>
        Taps {taps.length} · can be done in {p.presses.length}
      </Text>
      <View style={[styles.board, { width: cell * p.n + 14 }]}>
        {on.map((lit, i) => (
          <Pressable key={i} onPress={() => tap(i)} style={{ width: cell, height: cell, padding: 4 }}>
            <View style={[styles.light, lit ? styles.on : styles.off, hinted.includes(i) && styles.hint]} />
          </Pressable>
        ))}
      </View>
      <Pressable onPress={reset} style={styles.small}>
        <Text style={styles.smallText}>⟲ Start over</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  moves: { color: colors.muted, fontSize: 13, fontWeight: '800' },
  board: { flexDirection: 'row', flexWrap: 'wrap', padding: 6, borderRadius: 16, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border },
  light: { flex: 1, borderRadius: 12, borderWidth: 2 },
  on: { backgroundColor: colors.gold, borderColor: '#FFF0B0', shadowColor: colors.gold, shadowOpacity: 0.7, shadowRadius: 8 },
  off: { backgroundColor: colors.panelHi, borderColor: colors.border },
  hint: { borderColor: colors.good, borderWidth: 4 },
  small: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.panel },
  smallText: { color: colors.muted, fontSize: 14, fontWeight: '800' },
})
