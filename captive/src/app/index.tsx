import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Card } from 'src/components/ui'
import { GUIDE_VERSION } from 'src/game/guide'
import { DistrictPicker } from 'src/components/DistrictPicker'
import { districtOf, humans, startGame, TABLE } from 'src/game/start'
import { loadGame, loadPrefs, loadStats, savePrefs, todayKey, type SavedGame, type Stats } from 'src/game/storage'
import { colors } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

const LENGTHS = [
  { rounds: 3, label: 'Short' },
  { rounds: 5, label: 'Standard' },
  { rounds: 7, label: 'Long' },
]

export default function Home() {
  const [saved, setSaved] = useState<SavedGame | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [rounds, setRounds] = useState(5)

  useFocusEffect(
    useCallback(() => {
      loadGame().then(setSaved)
      loadStats().then(setStats)
      loadPrefs().then((p) => {
        setRounds(p.rounds)
        if (!p.introSeen) router.push('/howto?first=1')
        else if ((p.introVersion ?? 1) < GUIDE_VERSION) router.push('/howto')
      })
    }, []),
  )

  const go = async (kind: 'quick' | 'daily') => {
    await startGame({ kind })
    router.push('/game')
  }
  const pickLength = (n: number) => {
    setRounds(n)
    savePrefs({ rounds: n })
  }
  const today = todayKey()
  const me = saved ? humans(saved.game)[0] : null

  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="captive" tone="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} accessibilityLabel="Captive logo" />
          </Animated.View>
          <Text style={styles.title}>CAPTIVE</Text>
          <Text style={styles.tagline}>Everyone moves everyone. Nobody knows who you’re hiding.</Text>
        </View>

        {saved && me ? (
          <Button
            big
            label="Continue match"
            sub={`${saved.dailyDate ? 'Daily · ' : ''}${districtOf(saved.game).emoji} ${districtOf(saved.game).name} · night ${saved.game.round}/${saved.game.settings.rounds} · ${me.score} points`}
            onPress={() => router.push('/game')}
          />
        ) : null}
        <DistrictPicker />
        <View style={styles.lenRow}>
          <Text style={styles.lenLabel}>Nights</Text>
          {LENGTHS.map((l) => (
            <Pressable key={l.rounds} onPress={() => pickLength(l.rounds)} style={[styles.lenChip, rounds === l.rounds && styles.lenOn]}>
              <Text style={styles.lenText}>{l.rounds}</Text>
              <Text style={styles.lenSub}>{l.label}</Text>
            </Pressable>
          ))}
        </View>
        <Button big label="New match" sub={`You vs ${TABLE - 1} computer players`} color={colors.panelHi} onPress={() => go('quick')} />
        <Button
          big
          label={stats?.daily[today] ? 'Daily match ✓' : 'Daily match'}
          sub="Same streets, deals and dice for everyone today"
          color={colors.good}
          onPress={() => go('daily')}
        />
        <Button big label="Pass & Play" sub={`2–${TABLE} people on this phone`} color={colors.calm} onPress={() => router.push('/setup')} />
        <Button label="How to play ❓" sub="Fugitives, decoys, the Lamp and hunting" color={colors.panelHi} onPress={() => router.push('/howto')} />

        {stats && stats.played ? (
          <Card>
            <Text style={styles.statsTitle}>Your record</Text>
            <Text style={styles.stat}>
              {stats.wins}/{stats.played} matches won · 🔦 {stats.catches} catches
            </Text>
            <Text style={styles.stat}>
              🌅 Escaped {stats.survived} of {stats.nights} nights
            </Text>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 12 },
  hero: { alignItems: 'center', marginTop: 28, marginBottom: 20 },
  logo: { width: 168, height: 168 },
  title: { color: colors.gold, fontSize: 44, fontWeight: '900', letterSpacing: 6, marginTop: 8 },
  tagline: { color: colors.muted, fontSize: 15, textAlign: 'center', marginTop: 8 },
  lenRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lenLabel: { color: colors.muted, fontSize: 13, fontWeight: '800', flex: 1 },
  lenChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.panel, borderWidth: 2, borderColor: colors.border, alignItems: 'center' },
  lenOn: { borderColor: colors.gold, backgroundColor: colors.panelHi },
  lenText: { color: colors.text, fontWeight: '900', fontSize: 16 },
  lenSub: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  statsTitle: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4 },
  stat: { color: colors.text, fontSize: 14, marginTop: 2 },
})
