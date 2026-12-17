import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { PERSONAS } from 'src/common/core/capital'
import { Button, Card } from 'src/components/ui'
import { LADDER, startGame } from 'src/game/start'
import { loadPrefs, loadStats, savePrefs } from 'src/game/storage'
import { BOARD_THEMES, colors } from 'src/theme'

/** Beat each pair of rivals in turn. Each win unlocks the next pair and a board theme. */
export default function Ladder() {
  const [cleared, setCleared] = useState(0)
  const [theme, setTheme] = useState('classic')

  useFocusEffect(
    useCallback(() => {
      loadStats().then((s) => setCleared(s.ladderCleared ?? 0))
      loadPrefs().then((p) => setTheme(p.boardTheme))
    }, []),
  )

  const play = async (rung: number) => {
    await startGame({ kind: 'ladder', rung })
    router.replace('/game')
  }
  const pickTheme = async (id: string) => {
    setTheme(id)
    savePrefs({ ...(await loadPrefs()), boardTheme: id })
  }
  const unlocked = new Set(['classic', ...LADDER.slice(0, cleared).map((r) => r.theme)])

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹ Home</Text>
        </Pressable>
        <Text style={styles.title}>Rival Ladder 🪜</Text>
        <View style={{ width: 60 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>Beat each pair of rivals to face the next. Every win unlocks a new board.</Text>
        {LADDER.map((rung, i) => {
          const done = i < cleared
          const open = i <= cleared
          return (
            <Card key={rung.name} style={[styles.rung, done && { borderColor: colors.good }, !open && { opacity: 0.5 }]}>
              <View style={styles.rungHead}>
                <Text style={styles.rungNum}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rungName}>
                    {rung.name} {done ? '✅' : open ? '' : '🔒'}
                  </Text>
                  <Text style={styles.rivals}>
                    {rung.rivals.map((r) => `${PERSONAS[r].emoji} ${PERSONAS[r].name}`).join('  ·  ')}
                  </Text>
                  <Text style={styles.reward}>Unlocks the {BOARD_THEMES[rung.theme].name} board</Text>
                </View>
              </View>
              {open ? <Button label={done ? 'Play again' : 'Play'} color={done ? colors.panelHi : colors.gold} onPress={() => play(i)} /> : null}
            </Card>
          )
        })}

        <Text style={styles.section}>Board</Text>
        <View style={styles.themes}>
          {Object.entries(BOARD_THEMES).map(([id, t]) => {
            const ok = unlocked.has(id)
            return (
              <Pressable
                key={id}
                disabled={!ok}
                onPress={() => pickTheme(id)}
                style={[styles.theme, theme === id && { borderColor: colors.gold }, !ok && { opacity: 0.35 }]}
              >
                <View style={styles.swatches}>
                  {Object.values(t.colors).map((c, k) => (
                    <View key={k} style={[styles.swatch, { backgroundColor: c }]} />
                  ))}
                </View>
                <Text style={styles.themeName}>
                  {t.name}
                  {ok ? '' : ' 🔒'}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  back: { color: colors.muted, fontSize: 16, fontWeight: '600', width: 60 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  intro: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  rung: { gap: 10 },
  rungHead: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  rungNum: { color: colors.gold, fontSize: 28, fontWeight: '900', width: 28, textAlign: 'center' },
  rungName: { color: colors.text, fontSize: 18, fontWeight: '800' },
  rivals: { color: colors.text, fontSize: 14, marginTop: 2 },
  reward: { color: colors.muted, fontSize: 12, marginTop: 2 },
  section: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 8 },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  theme: { width: '47%', backgroundColor: colors.panel, borderRadius: 14, padding: 10, borderWidth: 2, borderColor: colors.border, gap: 6 },
  swatches: { flexDirection: 'row', gap: 3 },
  swatch: { flex: 1, height: 18, borderRadius: 4 },
  themeName: { color: colors.text, fontSize: 14, fontWeight: '700' },
})
