import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { BoardPicker } from 'src/components/BoardPicker'
import { Button } from 'src/components/ui'
import { MIN_PLAYERS, startGame } from 'src/game/start'
import { colors, playerColors } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

export default function Setup() {
  const [count, setCount] = useState(2)
  const [names, setNames] = useState(['Player 1', 'Player 2', 'Player 3', 'Player 4'])

  const start = async () => {
    const chosen = names.slice(0, count).map((n, i) => n.trim() || `Player ${i + 1}`)
    await startGame({ kind: 'passAndPlay', names: chosen })
    router.replace('/game')
  }

  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="capital" tone="dark" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Pass & Play</Text>
        <Text style={styles.sub}>Take turns on one phone. Highest net worth after 5 laps wins.</Text>

        <View style={styles.counts}>
          {[2, 3, 4].map((n) => (
            <Button
              key={n}
              style={{ flex: 1 }}
              label={`${n} players`}
              color={n === count ? colors.gold : colors.panelHi}
              onPress={() => setCount(n)}
            />
          ))}
        </View>

        {names.slice(0, count).map((name, i) => (
          <View key={i} style={styles.inputRow}>
            <View style={[styles.dot, { backgroundColor: playerColors[i] }]} />
            <TextInput
              style={styles.input}
              value={name}
              maxLength={14}
              onChangeText={(t) => setNames((prev) => prev.map((x, j) => (j === i ? t : x)))}
              selectTextOnFocus
              placeholderTextColor={colors.muted}
            />
          </View>
        ))}

        {count < MIN_PLAYERS ? (
          <Text style={styles.sub}>+ {MIN_PLAYERS - count} computer rival{MIN_PLAYERS - count > 1 ? 's' : ''} will join the table.</Text>
        ) : null}

        <BoardPicker />
        <Button big label="Start game" onPress={start} style={{ marginTop: 12 }} />
        <Button label="Back" color={colors.panelHi} onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 12 },
  title: { color: colors.text, fontSize: 30, fontWeight: '900', marginTop: 16 },
  sub: { color: colors.muted, fontSize: 14, marginBottom: 8 },
  counts: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 16, height: 16, borderRadius: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.panel,
    color: colors.text,
    fontSize: 17,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
})
