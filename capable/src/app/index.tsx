import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CAPABILITIES, currentStreak, levelOf, tierOf, type Profile } from 'src/common/core/capable'
import { QUALITY_LABEL } from 'src/common/ui/puzzles/PuzzleHost'
import { Button, Card } from 'src/components/ui'
import { loadDailyRun, loadPrefs, loadSeenQuiz, loadProfile, todayKey, type DailyRun } from 'src/game/storage'
import { CAP_STYLE, colors } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

export default function Home() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [run, setRun] = useState<DailyRun | null>(null)
  const today = todayKey()

  useFocusEffect(
    useCallback(() => {
      loadProfile().then(setProfile)
      void loadSeenQuiz()
      loadDailyRun(todayKey()).then(setRun)
      // First launch: explain the app before anything else.
      loadPrefs().then((p) => {
        if (!p.introSeen) router.push('/howto?first=1')
      })
    }, []),
  )

  if (!profile || !run) return <SafeAreaView style={styles.safe} />
  const done = profile.daily[today]
  const streak = currentStreak(profile, today)
  const left = 6 - run.grades.length

  return (
    <SafeAreaView style={styles.safe}>
      <AdSlot app="capable" tone="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} accessibilityLabel="Capable logo" />
          </Animated.View>
          <Text style={styles.title}>CAPABLE</Text>
          <Text style={styles.tagline}>Six skills. A few minutes a day. See your shape grow.</Text>
        </View>

        <Card style={[styles.daily, done && { borderColor: colors.good }]}>
          <View style={styles.dailyHead}>
            <Text style={styles.cardTitle}>🧗 Daily Climb</Text>
            <Text style={styles.streak}>🔥 {streak} day{streak === 1 ? '' : 's'}</Text>
          </View>
          {done ? (
            <>
              <Text style={styles.hint}>Done for today. Come back tomorrow to keep the streak going.</Text>
              <Text style={styles.grades}>{done.grades.map((g) => QUALITY_LABEL[g].emoji).join(' ')}</Text>
            </>
          ) : (
            <>
              <Text style={styles.hint}>
                {run.grades.length ? `${left} puzzle${left === 1 ? '' : 's'} to go. ` : ''}One puzzle per Capability, about 3 minutes.
              </Text>
              {run.grades.length ? <Text style={styles.grades}>{run.grades.map((g) => QUALITY_LABEL[g].emoji).join(' ')}</Text> : null}
              <Button big label={run.grades.length ? 'Continue the climb' : 'Start today’s climb'} onPress={() => router.push('/play?mode=daily')} />
            </>
          )}
        </Card>

        <Button label="Quick Mix 🎲" sub="Five random puzzles" color={colors.panelHi} onPress={() => router.push('/play?mode=mix')} />

        <Text style={styles.section}>Practise a Capability</Text>
        <View style={styles.caps}>
          {CAPABILITIES.map((c, i) => {
            const lv = levelOf(profile.xp[c])
            const tier = tierOf(lv.level)
            const s = CAP_STYLE[c]
            return (
              <Animated.View key={c} entering={FadeInDown.delay(i * 40)} style={styles.capWrap}>
                <Pressable onPress={() => router.push(`/play?mode=practice&cap=${c}`)} style={({ pressed }) => [styles.cap, { borderColor: s.color }, pressed && { opacity: 0.8 }]}>
                  <Text style={styles.capEmoji}>{s.emoji}</Text>
                  <Text style={styles.capName}>{s.name}</Text>
                  <Text style={styles.capLevel}>
                    Level {lv.level} {tier ? tier.emoji : ''}
                  </Text>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${(lv.into / lv.need) * 100}%`, backgroundColor: s.color }]} />
                  </View>
                </Pressable>
              </Animated.View>
            )
          })}
        </View>

        <View style={styles.row}>
          <Button style={{ flex: 1 }} label="Profile 📊" color={colors.panelHi} onPress={() => router.push('/profile')} />
          <Button style={{ flex: 1 }} label="How to play ❓" color={colors.panelHi} onPress={() => router.push('/howto')} />
        </View>
        <Text style={styles.note}>Everything works offline. Your progress stays on this device.</Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 12 },
  hero: { alignItems: 'center', marginTop: 20, marginBottom: 12 },
  logo: { width: 132, height: 132 },
  title: { color: colors.gold, fontSize: 40, fontWeight: '900', letterSpacing: 6, marginTop: 8 },
  tagline: { color: colors.muted, fontSize: 15, textAlign: 'center', marginTop: 6 },
  daily: { gap: 8, borderWidth: 2, borderColor: colors.gold },
  dailyHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  streak: { color: colors.warn, fontSize: 15, fontWeight: '900' },
  hint: { color: colors.muted, fontSize: 14 },
  grades: { fontSize: 22, letterSpacing: 2 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginTop: 6 },
  caps: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  capWrap: { width: '48.5%' },
  cap: { backgroundColor: colors.panel, borderRadius: 16, padding: 12, borderWidth: 2, gap: 3 },
  capEmoji: { fontSize: 26 },
  capName: { color: colors.text, fontSize: 16, fontWeight: '900' },
  capLevel: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden', marginTop: 4 },
  fill: { height: 6, borderRadius: 3 },
  row: { flexDirection: 'row', gap: 10 },
  note: { color: colors.muted, fontSize: 12, textAlign: 'center' },
})
