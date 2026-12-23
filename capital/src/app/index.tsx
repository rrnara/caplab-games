import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { dailySeed, goalForSeed, netWorth } from 'src/common/core/capital'
import { BoardPicker } from 'src/components/BoardPicker'
import { GoalChooser } from 'src/components/GoalChooser'
import { Button, Card } from 'src/components/ui'
import { humans, LADDER, startGame, viewer } from 'src/game/start'
import { loadGame, loadPrefs, loadStats, todayKey, type SavedGame, type Stats } from 'src/game/storage'
import { colors, money } from 'src/theme'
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

  const play = async (kind: 'solo' | 'daily') => {
    await startGame({ kind })
    router.push('/game')
  }

  const today = todayKey()
  const dailyBest = stats?.daily[today]
  const goal = goalForSeed(dailySeed())
  const goalDone = !!stats?.dailyGoals?.[today]
  const cleared = stats?.ladderCleared ?? 0
  const savedPlayer = saved ? viewer(saved.game) : null

  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="capital" tone="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} accessibilityLabel="Capital logo" />
          </Animated.View>
          <Text style={styles.title}>CAPITAL</Text>
          <Text style={styles.tagline}>Back bold startups. Outplay rival investors. Become a Zillionaire.</Text>
        </View>

        {saved && savedPlayer ? (
          <Button
            big
            label="Continue"
            sub={`${humans(saved.game).length > 1 ? `${humans(saved.game).length} players · ` : ''}${
              saved.dailyDate ? 'Daily · ' : ''
            }lap ${savedPlayer.laps + 1} · ${money(netWorth(saved.game, savedPlayer))}`}
            onPress={() => router.push('/game')}
          />
        ) : null}

        <BoardPicker />
        <GoalChooser />
        <Button
          big
          label="New game"
          sub="You vs 2 computer rivals"
          color={saved ? colors.panelHi : colors.gold}
          onPress={() => play('solo')}
        />
        <Button
          big
          label="Daily Challenge"
          sub={`${dailyBest !== undefined ? `Best ${money(dailyBest)} · ` : ''}🎯 ${goal.text}${goalDone ? ' ✅' : ''}`}
          color={colors.good}
          onPress={() => play('daily')}
        />
        <Button
          big
          label="Rival Ladder 🪜"
          sub={cleared >= LADDER.length ? 'All rivals beaten! Replay any rung' : `Next: ${LADDER[cleared].name} (${cleared}/${LADDER.length})`}
          color="#C99BFF"
          onPress={() => router.push('/ladder')}
        />
        <Button big label="Pass & Play" sub="2–4 players on this phone" color="#7C8CFF" onPress={() => router.push('/setup')} />
        <Button label="How to play ❓" sub="The goal, the board, risk and rivals" color={colors.panelHi} onPress={() => router.push('/howto')} />

        {saved ? <Text style={styles.note}>Starting a new game replaces the one in progress.</Text> : null}

        {stats && stats.gamesPlayed > 0 ? (
          <Card style={styles.stats}>
            <StatRow label="Games played" value={String(stats.gamesPlayed)} />
            <StatRow label="Wins vs computer" value={String(stats.wins)} />
            <StatRow label="Daily goals done" value={String(Object.keys(stats.dailyGoals ?? {}).length)} />
            <StatRow label="Best net worth" value={stats.bestNetWorth !== null ? money(stats.bestNetWorth) : '—'} />
            <StatRow
              label="Fastest Zillionaire"
              value={stats.fastestZillionaireLaps !== null ? `${stats.fastestZillionaireLaps} laps` : '—'}
            />
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 12 },
  hero: { alignItems: 'center', marginTop: 32, marginBottom: 24 },
  logo: { width: 168, height: 168 },
  title: { color: colors.gold, fontSize: 44, fontWeight: '900', letterSpacing: 6, marginTop: 8 },
  tagline: { color: colors.muted, fontSize: 15, textAlign: 'center', marginTop: 8 },
  note: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  stats: { marginTop: 12, gap: 8 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statLabel: { color: colors.muted, fontSize: 14 },
  statValue: { color: colors.text, fontSize: 14, fontWeight: '700' },
})
