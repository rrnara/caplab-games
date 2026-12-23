import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { landScore } from 'src/common/core/capture'
import { GoalChooser } from 'src/components/GoalChooser'
import { RealmPicker } from 'src/components/RealmPicker'
import { Button, Card } from 'src/components/ui'
import { GUIDE_VERSION } from 'src/game/guide'
import { humans, realmOf, startGame } from 'src/game/start'
import { loadGame, loadPrefs, loadStats, savePrefs, todayKey, type SavedGame, type Stats } from 'src/game/storage'
import { colors } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

export default function Home() {
  const [saved, setSaved] = useState<SavedGame | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [rivals, setRivals] = useState(2)

  useFocusEffect(
    useCallback(() => {
      loadGame().then(setSaved)
      loadStats().then(setStats)
      loadPrefs().then((p) => {
        setRivals(p.rivals)
        // First launch: explain the game before anything else.
        if (!p.introSeen) router.push('/howto?first=1')
        else if ((p.introVersion ?? 1) < GUIDE_VERSION) router.push('/howto?updated=1')
      })
    }, []),
  )

  const go = async (kind: 'quick' | 'daily') => {
    await startGame({ kind })
    router.push('/game')
  }
  const pickRivals = (n: number) => {
    setRivals(n)
    savePrefs({ rivals: n })
  }
  const today = todayKey()
  const me = saved ? humans(saved.game)[0] : null

  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="capture" tone="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} accessibilityLabel="Capture logo" />
          </Animated.View>
          <Text style={styles.title}>CAPTURE</Text>
          <Text style={styles.tagline}>Claim the land. Guard it with traps. Take their capital.</Text>
        </View>

        {saved && me ? (
          <Button
            big
            label="Continue campaign"
            sub={`${saved.dailyDate ? 'Daily · ' : ''}${realmOf(saved.game).emoji} ${realmOf(saved.game).name} · round ${saved.game.round}${saved.game.settings.goal?.mode === 'race' ? '' : `/${saved.game.settings.rounds}`} · ${landScore(saved.game, me.id)} land`}
            onPress={() => router.push('/game')}
          />
        ) : null}
        <RealmPicker />
        <GoalChooser />
        <View style={styles.rivalRow}>
          <Text style={styles.rivalLabel}>Rivals</Text>
          {[1, 2, 3].map((n) => (
            <Pressable key={n} onPress={() => pickRivals(n)} style={[styles.rivalChip, rivals === n && styles.rivalOn]}>
              <Text style={styles.rivalText}>{n}</Text>
            </Pressable>
          ))}
        </View>
        <Button big label="New campaign" sub={`You vs ${rivals} rival ruler${rivals > 1 ? 's' : ''}`} color={colors.panelHi} onPress={() => go('quick')} />
        <Button
          big
          label={stats?.daily[today] ? 'Daily campaign ✓' : 'Daily campaign'}
          sub="Same land and dice for everyone today"
          color={colors.good}
          onPress={() => go('daily')}
        />
        <Button big label="Pass & Play" sub="2–4 rulers on this phone" color={colors.calm} onPress={() => router.push('/setup')} />
        <Button label="How to play ❓" sub="Marching, fighting, garrisons, traps and sieges" color={colors.panelHi} onPress={() => router.push('/howto')} />

        {stats && stats.played ? (
          <Card>
            <Text style={styles.statsTitle}>Your reign</Text>
            <Text style={styles.stat}>
              {stats.wins}/{stats.played} campaigns won · best realm {stats.bestLand} land
            </Text>
            <Text style={styles.stat}>
              👑 {stats.capitals} capitals taken · 🌟 {stats.crits} puzzle crits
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
  rivalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rivalLabel: { color: colors.muted, fontSize: 13, fontWeight: '800', flex: 1 },
  rivalChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.panel, borderWidth: 2, borderColor: colors.border },
  rivalOn: { borderColor: colors.gold, backgroundColor: colors.panelHi },
  rivalText: { color: colors.text, fontWeight: '900' },
  statsTitle: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4 },
  stat: { color: colors.text, fontSize: 14, marginTop: 2 },
})
