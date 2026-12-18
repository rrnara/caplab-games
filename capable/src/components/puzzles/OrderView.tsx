// Put It in Order: tap the items in the order asked. Two sets.
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { makeOrder } from 'src/common/core/capable'
import { colors } from 'src/theme'
import type { OwnViewProps } from './OwnHost'

export function OrderView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const rounds = useMemo(() => makeOrder(seed, difficulty), [seed, difficulty])
  const [i, setI] = useState(0)
  const [placed, setPlaced] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [flash, setFlash] = useState<number | null>(null)
  const [hintFrom, setHintFrom] = useState(0)
  const r = rounds[i]
  const next = r.order[placed.length]

  useEffect(() => onReady(), [onReady])
  // A hint lights up the next item (until it's tapped).
  const showHint = hints > hintFrom

  const tap = (j: number) => {
    if (locked || placed.includes(j)) return
    if (j !== next) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
      setMistakes(mistakes + 1)
      setFlash(j)
      setTimeout(() => setFlash(null), 400)
      return
    }
    Haptics.selectionAsync()
    const p = [...placed, j]
    setPlaced(p)
    if (showHint) setHintFrom(hints)
    if (p.length === r.items.length)
      setTimeout(() => {
        if (i + 1 >= rounds.length) return onFinish({ solved: true, mistakes: mistakes })
        setI(i + 1)
        setPlaced([])
      }, 700)
  }

  return (
    <Animated.View key={i} entering={FadeInDown} style={{ width: size, gap: 10 }}>
      <Text style={styles.count}>
        {i + 1} / {rounds.length}
        {mistakes ? `  ·  ${mistakes} wrong` : ''}
      </Text>
      <Text style={styles.prompt}>{r.prompt}</Text>
      {r.items.map((it, j) => {
        const at = placed.indexOf(j)
        const hinted = showHint && j === next
        return (
          <Pressable
            key={j}
            onPress={() => tap(j)}
            style={[styles.item, at >= 0 && styles.done, flash === j && { borderColor: colors.bad, backgroundColor: colors.bad + '33' }, hinted && { borderColor: colors.gold }]}
          >
            <Text style={styles.pos}>{at >= 0 ? at + 1 : '·'}</Text>
            <Text style={[styles.name, at >= 0 && { color: colors.muted }]}>{it.name}</Text>
            {at >= 0 && it.note ? <Text style={styles.note}>{it.note}</Text> : null}
          </Pressable>
        )
      })}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  count: { color: colors.muted, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  prompt: { color: colors.gold, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.panelHi, borderRadius: 14, padding: 14, borderWidth: 2, borderColor: colors.border },
  done: { backgroundColor: colors.panel, borderColor: colors.good },
  pos: { color: colors.good, fontSize: 18, fontWeight: '900', width: 22, textAlign: 'center' },
  name: { color: colors.text, fontSize: 16, fontWeight: '800', flex: 1 },
  note: { color: colors.muted, fontSize: 13, fontWeight: '700' },
})
