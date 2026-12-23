import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapPicker } from 'src/components/MapPicker'
import { Button } from 'src/components/ui'
import { startGame } from 'src/game/start'
import { colors, playerColors } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

export default function Setup() {
  const [names, setNames] = useState(['Captain 1', 'Captain 2'])
  const rivals = Math.max(0, 3 - names.length)
  const start = async () => {
    await startGame({ kind: 'custom', humans: names.map((n, i) => n.trim() || `Captain ${i + 1}`), rivals })
    router.replace('/game')
  }
  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="captain" tone="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Pass & Play</Text>
        <Text style={styles.hint}>Take turns on this phone. With fewer than 3 people, a rival captain joins.</Text>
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
          <Button style={{ flex: 1 }} label="– Captain" color={colors.panelHi} disabled={names.length <= 2} onPress={() => setNames((a) => a.slice(0, -1))} />
          <Button style={{ flex: 1 }} label="+ Captain" color={colors.panelHi} disabled={names.length >= 4} onPress={() => setNames((a) => [...a, `Captain ${a.length + 1}`])} />
        </View>
        <Text style={styles.hint}>{rivals ? `+ ${rivals} computer rival` : 'No computer rivals'}</Text>
        <MapPicker />
        <Button big label="Set sail" onPress={start} />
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
