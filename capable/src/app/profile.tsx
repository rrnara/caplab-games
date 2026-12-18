// Your shape: the radar of six Capability levels, each one's progress and tier, and badges.
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { badges, CAPABILITIES, currentStreak, levelOf, TIERS, tierOf, type Profile } from 'src/common/core/capable'
import { Radar } from 'src/components/Radar'
import { Card } from 'src/components/ui'
import { loadProfile, todayKey } from 'src/game/storage'
import { CAP_STYLE, colors } from 'src/theme'

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const { width } = useWindowDimensions()
  useFocusEffect(
    useCallback(() => {
      loadProfile().then(setProfile)
    }, []),
  )
  if (!profile) return <SafeAreaView style={styles.safe} />
  const played = CAPABILITIES.reduce((n, c) => n + profile.played[c], 0)
  const crits = CAPABILITIES.reduce((n, c) => n + profile.crits[c], 0)

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.close}>‹ Home</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Your shape</Text>
        <View style={{ alignItems: 'center' }}>
          <Radar profile={profile} size={Math.min(width - 40, 340)} />
        </View>
        <View style={styles.stats}>
          <Stat label="Streak" value={`🔥 ${currentStreak(profile, todayKey())}`} />
          <Stat label="Best" value={`${profile.streak.best}`} />
          <Stat label="Puzzles" value={`${played}`} />
          <Stat label="Criticals" value={`🌟 ${crits}`} />
        </View>

        {CAPABILITIES.map((c) => {
          const lv = levelOf(profile.xp[c])
          const tier = tierOf(lv.level)
          const nextTier = TIERS.find((t) => t.level > lv.level)
          const s = CAP_STYLE[c]
          return (
            <Card key={c} style={[styles.cap, { borderLeftColor: s.color }]}>
              <View style={styles.capHead}>
                <Text style={styles.capName}>
                  {s.emoji} {s.name}
                </Text>
                <Text style={styles.capLevel}>
                  Level {lv.level} {tier ? `${tier.emoji} ${tier.name}` : ''}
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(lv.into / lv.need) * 100}%`, backgroundColor: s.color }]} />
              </View>
              <Text style={styles.small}>
                {s.blurb} · {profile.played[c]} played{nextTier ? ` · ${nextTier.emoji} at level ${nextTier.level}` : ''}
              </Text>
            </Card>
          )
        })}

        <Text style={styles.section}>Badges</Text>
        <View style={styles.badges}>
          {badges(profile).map((b) => (
            <View key={b.id} style={[styles.badge, !b.earned && { opacity: 0.35 }]}>
              <Text style={styles.badgeEmoji}>{b.emoji}</Text>
              <Text style={styles.badgeName}>{b.name}</Text>
              <Text style={styles.badgeText}>{b.text}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.stat}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
)

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: 20, paddingTop: 6 },
  close: { color: colors.muted, fontSize: 16, fontWeight: '800' },
  content: { padding: 20, gap: 10, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  stat: { flex: 1, backgroundColor: colors.panel, borderRadius: 12, padding: 10, alignItems: 'center' },
  statValue: { color: colors.text, fontSize: 18, fontWeight: '900' },
  statLabel: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  cap: { gap: 6, borderLeftWidth: 5 },
  capHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  capName: { color: colors.text, fontSize: 16, fontWeight: '900' },
  capLevel: { color: colors.gold, fontSize: 14, fontWeight: '800' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  small: { color: colors.muted, fontSize: 12 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginTop: 10 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  badge: { width: '31.5%', backgroundColor: colors.panel, borderRadius: 14, padding: 10, alignItems: 'center', gap: 2 },
  badgeEmoji: { fontSize: 28 },
  badgeName: { color: colors.text, fontSize: 13, fontWeight: '900', textAlign: 'center' },
  badgeText: { color: colors.muted, fontSize: 11, textAlign: 'center' },
})
