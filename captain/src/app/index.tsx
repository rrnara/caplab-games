import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { netWorth } from 'src/common/core/captain'
import { MapPicker } from 'src/components/MapPicker'
import { GoalChooser } from 'src/components/GoalChooser'
import { Button, Card } from 'src/components/ui'
import { humans, startGame } from 'src/game/start'
import { loadGame, loadPrefs, loadStats, todayKey, type SavedGame, type Stats } from 'src/game/storage'
import { colors, gold } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

export default function Home() {
  const [saved, setSaved] = useState<SavedGame | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)

  useFocusEffect(
    useCallback(() => {
      loadGame().then(setSaved)
      loadStats().then(setStats)
      // First launch: explain the game before anything else.
      loadPrefs().then((p) => {
        if (!p.introSeen) router.push('/howto?first=1')
      })
    }, []),
  )

  const go = async (kind: 'quick' | 'daily') => {
    await startGame({ kind })
    router.push('/game')
  }
  const today = todayKey()
  const me = saved ? humans(saved.game)[0] : null

  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="captain" tone="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} accessibilityLabel="Captain logo" />
          </Animated.View>
          <Text style={styles.title}>CAPTAIN</Text>
          <Text style={styles.tagline}>Haul cargo. Raid rivals. Win the duel of wits at sea.</Text>
        </View>

        {saved && me ? (
          <Button
            big
            label="Continue voyage"
            sub={`${saved.dailyDate ? 'Daily · ' : ''}round ${saved.game.round}${saved.game.settings.goal?.mode === 'race' ? '' : `/${saved.game.settings.rounds}`} · ${gold(netWorth(saved.game, me))}`}
            onPress={() => router.push('/game')}
          />
        ) : null}
        <MapPicker />
        <GoalChooser />
        <Button big label="New voyage" sub="You vs 2 rival captains" color={colors.panelHi} onPress={() => go('quick')} />
        <Button
          big
          label={stats?.daily[today] ? 'Daily voyage ✓' : 'Daily voyage'}
          sub="Same chart, seas and dice for everyone today"
          color={colors.good}
          onPress={() => go('daily')}
        />
        <Button big label="Pass & Play" sub="2–4 captains on this phone" color={colors.calm} onPress={() => router.push('/setup')} />
        <Button label="How to play ❓" sub="The goal, the chart, raids and puzzles" color={colors.panelHi} onPress={() => router.push('/howto')} />

        {stats && stats.played ? (
          <Card>
            <Text style={styles.statsTitle}>Captain's record</Text>
            <Text style={styles.stat}>
              {stats.wins}/{stats.played} voyages won · best fleet {gold(stats.bestWorth)}
            </Text>
            <Text style={styles.stat}>
              ⚔️ {stats.raidsWon} raids won · 🌟 {stats.crits} puzzle crits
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
  statsTitle: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4 },
  stat: { color: colors.text, fontSize: 14, marginTop: 2 },
})
