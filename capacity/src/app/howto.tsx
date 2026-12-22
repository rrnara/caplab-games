import { router } from 'expo-router'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Card } from 'src/components/ui'
import { colors } from 'src/theme'

const ROWS: { icon: string; title: string; text: string }[] = [
  { icon: '🪣', title: 'Fill to the line', text: 'Every bucket shows its target (the dashed line, with a green band for how close counts). Under or over misses.' },
  { icon: '🟢', title: 'Valves', text: 'Tap to open or close. A closed valve holds water back: nothing is lost.' },
  { icon: '⚪', title: 'Splitters and diverters', text: 'Tap to turn. The labels on each pipe show its share: all, ¾, ½, ¼ or none.' },
  { icon: '🟡', title: 'Thin pipes', text: 'They carry only so much a second (shown on the pipe). Push more through and they burst: 💥 one star at most.' },
  { icon: '💧', title: 'Leaks', text: 'A leaky pipe loses its share of everything that passes. Plan for it.' },
  { icon: '🛢️', title: 'Tanks', text: 'Store what flows in and let it out slowly through their own outlet valve.' },
  { icon: '🍂', title: 'Clogs', text: 'Leaves can block a pipe mid-run. Tap the clog to clear it.' },
  { icon: '⏱️', title: 'Live levels', text: 'Water is already running. Valves with a dashed ring can be tapped while it flows. Press Done when you’re finished.' },
  { icon: '⭐', title: 'Stars', text: 'Hit every line to pass. Three stars for spilling as little as possible with no bursts. Each 💡 hint costs a star.' },
  { icon: '👆', title: 'Trace a pipe', text: 'Pipes cross without joining. Long-press one to highlight it and see where it goes.' },
  { icon: '⏪', title: 'Rewind', text: 'After a run, drag through it to see exactly what happened when.' },
  { icon: '🫗', title: 'Measuring', text: 'Tap a jug, then another to pour until one is empty or the other full. With a tap, a selected jug can be filled or emptied. Hit every 🎯 amount in the fewest moves.' },
  { icon: '⛵', title: 'Canal Locks', text: 'Tap a valve wheel and water runs from the higher side to the lower until they level out (an odd unit stays high). The boat moves only between locks that are level. Get it to the 🏁.' },
  { icon: '🔢', title: 'Moves', text: 'Jugs and locks are scored on moves: match the shortest solution for three stars. Undo is free.' },
]

export default function HowTo() {
  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>How to play</Text>
        <Text style={styles.sub}>Route water through the pipes so every bucket fills to its line.</Text>
        <Card style={{ gap: 14 }}>
          {ROWS.map((r) => (
            <View key={r.title} style={styles.row}>
              <Text style={styles.icon}>{r.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{r.title}</Text>
                <Text style={styles.rowText}>{r.text}</Text>
              </View>
            </View>
          ))}
        </Card>
        <Button label="Got it" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  scroll: { padding: 16, gap: 14 },
  title: { fontSize: 32, fontWeight: '900', color: colors.text },
  sub: { fontSize: 16, color: colors.muted },
  row: { flexDirection: 'row', gap: 12 },
  icon: { fontSize: 24, width: 32, textAlign: 'center' },
  rowTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  rowText: { fontSize: 15, color: colors.muted, marginTop: 1 },
})
