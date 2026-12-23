import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { DistrictPicker } from 'src/components/DistrictPicker'
import { Button } from 'src/components/ui'
import { startGame, TABLE } from 'src/game/start'
import { colors, playerColors } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

export default function Setup() {
  const [names, setNames] = useState(['Player 1', 'Player 2'])
  const rivals = TABLE - names.length
  const start = async () => {
    await startGame({ kind: 'custom', humans: names.map((n, i) => n.trim() || `Player ${i + 1}`) })
    router.replace('/game')
  }
  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="captive" tone="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Pass & Play</Text>
        <Text style={styles.hint}>Take turns on this phone; the screen hides your secret between turns. Computer players fill the empty seats (4 at the table).</Text>
        {names.map((n, i) => (
          <View key={i} style={[styles.inputRow, { borderColor: playerColors[i] }]}>
            <TextInput
              value={n}
              onChangeText={(t) => setNames((all) => all.map((x, k) => (k === i ? t : x)))}
              style={styles.input}
              placeholderTextColor={colors.muted}
              maxLength={14}
            />
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} label="– Player" color={colors.panelHi} disabled={names.length <= 2} onPress={() => setNames((a) => a.slice(0, -1))} />
          <Button style={{ flex: 1 }} label="+ Player" color={colors.panelHi} disabled={names.length >= TABLE} onPress={() => setNames((a) => [...a, `Player ${a.length + 1}`])} />
        </View>
        <Text style={styles.hint}>{rivals ? `+ ${rivals} computer player${rivals > 1 ? 's' : ''}` : 'No computer players'}</Text>
        <DistrictPicker />
        <Button big label="Into the night 🏮" onPress={start} />
        <Button label="Back" color={colors.muted} onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 12 },
  title: { color: colors.text, fontSize: 28, fontWeight: '900' },
  hint: { color: colors.muted, fontSize: 14 },
  inputRow: { borderWidth: 2, borderRadius: 12, backgroundColor: colors.panel },
  input: { color: colors.text, fontSize: 17, fontWeight: '700', padding: 12 },
})
