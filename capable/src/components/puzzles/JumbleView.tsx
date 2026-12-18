// Jumble Rush: tap scrambled letters in order to spell the word. Three words.
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { jumbleCorrect, makeJumble } from 'src/common/core/capable'
import { colors } from 'src/theme'
import type { OwnViewProps } from './OwnHost'

export function JumbleView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const words = useMemo(() => makeJumble(seed, difficulty), [seed, difficulty])
  const [i, setI] = useState(0)
  /** Indexes into the current word's letters, in the order tapped. */
  const [used, setUsed] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [wrong, setWrong] = useState(false)
  /** Letters revealed by hints on the current word. */
  const [revealed, setRevealed] = useState(0)
  const [hintsSeen, setHintsSeen] = useState(0)
  const w = words[i]

  useEffect(() => onReady(), [onReady])

  // A hint fills in the next correct letter (and keeps the right start).
  useEffect(() => {
    if (hints <= hintsSeen) return
    setHintsSeen(hints)
    const n = Math.min(w.word.length - 1, revealed + 1)
    setRevealed(n)
    const picks: number[] = []
    for (const ch of w.word.slice(0, n)) picks.push(w.letters.findIndex((l, j) => l === ch && !picks.includes(j)))
    setUsed(picks)
  }, [hints, hintsSeen, revealed, w])

  const typed = used.map((j) => w.letters[j]).join('')

  const tap = (j: number) => {
    if (locked || used.includes(j) || wrong) return
    Haptics.selectionAsync()
    const next = [...used, j]
    setUsed(next)
    if (next.length < w.letters.length) return
    const guess = next.map((k) => w.letters[k]).join('')
    if (jumbleCorrect(w, guess)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setTimeout(() => {
        if (i + 1 >= words.length) return onFinish({ solved: true, mistakes })
        setI(i + 1)
        setUsed([])
        setRevealed(0)
      }, 350)
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
      setMistakes(mistakes + 1)
      setWrong(true)
      setTimeout(() => {
        setWrong(false)
        setUsed(used.slice(0, revealed))
      }, 600)
    }
  }
  const back = () => {
    if (locked || used.length <= revealed) return
    setUsed(used.slice(0, -1))
  }

  const box = Math.min(48, (size - 8 * 8) / w.letters.length)
  return (
    <Animated.View key={i} entering={FadeInDown} style={{ width: size, gap: 14, alignItems: 'center' }}>
      <Text style={styles.count}>
        {i + 1} / {words.length}
        {mistakes ? `  ·  ${mistakes} wrong` : ''}
      </Text>
      <Text style={styles.category}>{w.category}</Text>
      <View style={styles.row}>
        {w.letters.map((_, k) => (
          <View key={k} style={[styles.slot, { width: box, height: box * 1.15 }, wrong && { borderColor: colors.bad }, k < revealed && { borderColor: colors.gold }]}>
            <Text style={[styles.slotText, { fontSize: box * 0.55 }]}>{typed[k] ?? ''}</Text>
          </View>
        ))}
      </View>
      <View style={styles.row}>
        {w.letters.map((l, j) => (
          <Pressable key={j} onPress={() => tap(j)} style={[styles.letter, { width: box, height: box }, used.includes(j) && { opacity: 0.2 }]}>
            <Text style={[styles.letterText, { fontSize: box * 0.5 }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={back} style={styles.small}>
        <Text style={styles.smallText}>⌫ Back</Text>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  count: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  category: { color: colors.gold, fontSize: 16, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  row: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  slot: { borderBottomWidth: 3, borderColor: colors.border, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 },
  slotText: { color: colors.text, fontWeight: '900' },
  letter: { borderRadius: 10, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  letterText: { color: colors.text, fontWeight: '900' },
  small: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.panel },
  smallText: { color: colors.muted, fontSize: 14, fontWeight: '800' },
})
