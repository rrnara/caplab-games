import { router } from 'expo-router'
import { useEffect, useRef } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CHAPTERS, levelsIn, VESSEL_CHAPTERS, vesselLevelsIn } from 'src/common/core/capacity'
import { Button, Card, Stars } from 'src/components/ui'
import { ALL_LEVELS, chapterOpen, chapterStars, levelOpen, levelRoute, todayKey, totalStars, useProgress } from 'src/game/progress'
import { CHAPTER_LOOK, colors, VESSEL_LOOK } from 'src/theme'
import { AdSlot } from 'src/common/ui/AdSlot'

/** Every chapter as the home screen shows it: pipes first, then jugs and locks. */
const ALL_CHAPTERS = [
  ...CHAPTERS.map((c) => ({ ...c, levels: levelsIn(c.id), bg: CHAPTER_LOOK[c.id].dark ? '#DCE6F0' : CHAPTER_LOOK[c.id].board, edge: CHAPTER_LOOK[c.id].dark ? '#B9C9D8' : CHAPTER_LOOK[c.id].dot, accent: CHAPTER_LOOK[c.id].accent })),
  ...VESSEL_CHAPTERS.map((c) => ({ ...c, levels: vesselLevelsIn(c.id), bg: VESSEL_LOOK[c.id].card, edge: VESSEL_LOOK[c.id].cardEdge, accent: VESSEL_LOOK[c.id].accent })),
]

const tileIcon = (l: { id: string; planning?: boolean }) => (l.id.startsWith('4-') ? '🫗' : l.id.startsWith('5-') ? '⛵' : l.planning ? '📝' : '⏱️')

export default function Home() {
  const { progress, loaded, markIntro } = useProgress()
  const introShown = useRef(false)

  useEffect(() => {
    if (!loaded || progress.seenIntro || introShown.current) return
    introShown.current = true
    markIntro()
    router.push('/howto')
  }, [loaded, progress.seenIntro, markIntro])

  const total = totalStars(progress)
  const today = todayKey()
  const daily = progress.daily[today] ?? 0
  // Where to pick up: the first open level without three stars.
  const resume = ALL_LEVELS.find((l) => levelOpen(progress, l.id) && (progress.stars[l.id] ?? 0) < 3)

  return (
    <SafeAreaView style={styles.page} edges={['top']}>
      <AdSlot app="capacity" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Image source={require('../../assets/logo.png')} style={styles.logo} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Capacity</Text>
            <Text style={styles.sub}>Fill every bucket to its line. Don’t spill, don’t burst.</Text>
          </View>
        </View>

        <View style={styles.row}>
          <Card style={{ flex: 1, alignItems: 'center', paddingVertical: 12 }}>
            <Text style={styles.big}>⭐ {total}</Text>
            <Text style={styles.small}>of {ALL_LEVELS.length * 3}</Text>
          </Card>
          {resume && (
            <Pressable style={{ flex: 2 }} onPress={() => router.push(levelRoute(resume.id))}>
              <Card style={{ backgroundColor: colors.waterDeep, borderColor: colors.waterDeep, paddingVertical: 12 }}>
                <Text style={[styles.small, { color: '#D6ECFA' }]}>{(progress.stars[resume.id] ?? 0) ? 'Go for three stars' : 'Continue'}</Text>
                <Text style={[styles.big, { color: '#FFF' }]} numberOfLines={1}>
                  ▶ {resume.id} {resume.name}
                </Text>
              </Card>
            </Pressable>
          )}
        </View>

        <Pressable onPress={() => router.push('/play?id=daily')}>
          <Card style={styles.daily}>
            <Text style={{ fontSize: 30 }}>📅</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Daily puzzle</Text>
              <Text style={styles.small}>A familiar network, new amounts. Everyone gets the same one today.</Text>
            </View>
            {daily ? <Stars n={daily} size={14} /> : <Text style={styles.play}>Play ›</Text>}
          </Card>
        </Pressable>

        {ALL_CHAPTERS.map((ch, ci) => {
          const open = chapterOpen(progress, ch.id)
          return (
            <Animated.View key={ch.id} entering={FadeInDown.delay(80 * ci)}>
              <Card style={[{ gap: 12, backgroundColor: ch.bg, borderColor: ch.edge }, !open && { opacity: 0.75 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontSize: 28 }}>{ch.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>
                      {ch.id}. {ch.name}
                    </Text>
                    <Text style={styles.small}>{open ? ch.blurb : `Earn ${ch.needStars} ⭐ to open (you have ${total}).`}</Text>
                  </View>
                  <Text style={[styles.small, { fontWeight: '900' }]}>
                    ⭐ {chapterStars(progress, ch.id)}/{ch.levels.length * 3}
                  </Text>
                </View>
                <View style={styles.grid}>
                  {ch.levels.map((l) => {
                    const ok = levelOpen(progress, l.id)
                    const st = progress.stars[l.id] ?? 0
                    return (
                      <Pressable
                        key={l.id}
                        disabled={!ok}
                        onPress={() => router.push(levelRoute(l.id))}
                        style={({ pressed }) => [styles.tile, { borderColor: st ? ch.accent : colors.border }, !ok && styles.tileLocked, pressed && { opacity: 0.7 }]}
                      >
                        <Text style={styles.tileId}>{ok ? l.id.split('-')[1] : '🔒'}</Text>
                        <Text style={styles.tileName} numberOfLines={1}>
                          {ok ? l.name : ' '}
                        </Text>
                        <Text style={{ fontSize: 13 }}>{ok ? (st ? '⭐'.repeat(st) : tileIcon(l)) : ' '}</Text>
                      </Pressable>
                    )
                  })}
                </View>
              </Card>
            </Animated.View>
          )
        })}

        <Button tone="plain" label="How to play" onPress={() => router.push('/howto')} />
        <Text style={styles.footer}>📝 plan, then Go  ·  ⏱️ water’s running  ·  🫗⛵ fewest moves</Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  scroll: { padding: 16, gap: 14, paddingBottom: 48 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  logo: { width: 76, height: 76, borderRadius: 18 },
  title: { fontSize: 34, fontWeight: '900', color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 16, color: colors.muted, marginTop: 2 },
  row: { flexDirection: 'row', gap: 12 },
  big: { fontSize: 22, fontWeight: '900', color: colors.text },
  small: { fontSize: 15, color: colors.muted },
  daily: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { fontSize: 20, fontWeight: '900', color: colors.text },
  play: { color: colors.waterDeep, fontWeight: '900', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    width: '23%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 2,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 2,
  },
  tileLocked: { backgroundColor: '#FFFFFF88' },
  tileId: { fontSize: 22, fontWeight: '900', color: colors.text },
  tileName: { fontSize: 12, color: colors.muted, fontWeight: '700' },
  footer: { textAlign: 'center', color: colors.muted, fontSize: 14 },
})
