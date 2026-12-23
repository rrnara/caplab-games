// The banner space every game keeps on its menu screens (never on a game board or mid-puzzle).
// For now it shows "house ads": the other CapGames, one at a time, changing every so often. When a
// real ad network goes in (AdMob banners), its banner renders inside this same slot, so no screen's
// layout changes. A sponsor's card can be shown here the same way.
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

export type GameId = 'capital' | 'captain' | 'captive' | 'capture' | 'capable' | 'capybara' | 'capacity'

/** Height the slot always takes: a standard phone banner (50) plus a little breathing room. */
export const AD_SLOT_HEIGHT = 64

/** Turn every slot off (for a "Remove ads" purchase later): the space goes away too. */
export const ADS = { enabled: true }

const HOUSE: Record<GameId, { emoji: string; name: string; line: string; color: string }> = {
  capital: { emoji: '💼', name: 'Capital', line: 'Pitch, invest, go public.', color: '#6C5CE7' },
  captain: { emoji: '⛵', name: 'Captain', line: 'Trade the seas, duel with puzzles.', color: '#1F7FB8' },
  captive: { emoji: '🕵️', name: 'Captive', line: 'A hidden-role chase by night.', color: '#B0413E' },
  capture: { emoji: '🏰', name: 'Capture', line: 'Conquer the hex map.', color: '#B86B2B' },
  capable: { emoji: '🧠', name: 'Capable', line: 'Daily puzzles, six skills.', color: '#8E44AD' },
  capybara: { emoji: '🦫', name: 'Capybara', line: 'A cozy pond full of friends.', color: '#3F8A5A' },
  capacity: { emoji: '🚰', name: 'Capacity', line: 'Pipes, valves and canal locks.', color: '#1F6FA8' },
}

const ROTATE_MS = 20000

interface Props {
  /** The game showing the slot: it never advertises itself. */
  app: GameId
  /** Dark screens get a dark card. */
  tone?: 'light' | 'dark'
  style?: StyleProp<ViewStyle>
}

export function AdSlot({ app, tone = 'light', style }: Props) {
  const others = (Object.keys(HOUSE) as GameId[]).filter((g) => g !== app)
  // Start somewhere different each visit, then move on every 20 seconds.
  const [i, setI] = useState(() => Math.floor(Date.now() / ROTATE_MS) % others.length)
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % others.length), ROTATE_MS)
    return () => clearInterval(t)
  }, [others.length])
  if (!ADS.enabled) return null
  const ad = HOUSE[others[i]]
  const dark = tone === 'dark'
  return (
    <View style={[styles.slot, style]}>
      <Animated.View key={ad.name} entering={FadeIn.duration(400)} exiting={FadeOut.duration(200)} style={[styles.card, dark ? styles.cardDark : styles.cardLight]}>
        <View style={[styles.icon, { backgroundColor: ad.color }]}>
          <Text style={styles.emoji}>{ad.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, { color: dark ? '#F4F5FF' : '#16304A' }]} numberOfLines={1}>
            {ad.name}
          </Text>
          <Text style={[styles.line, { color: dark ? '#A9B0C8' : '#5E7486' }]} numberOfLines={1}>
            {ad.line}
          </Text>
        </View>
        <Text style={[styles.tag, { color: dark ? '#8A91A8' : '#7A8C9A', borderColor: dark ? '#3A3F58' : '#C9D6E0' }]}>More games</Text>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  slot: { height: AD_SLOT_HEIGHT, paddingHorizontal: 12, paddingVertical: 6, justifyContent: 'center' },
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 8, borderWidth: 1 },
  cardLight: { backgroundColor: '#FFFFFF', borderColor: '#D5E1EA' },
  cardDark: { backgroundColor: '#FFFFFF10', borderColor: '#FFFFFF22' },
  icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 22 },
  name: { fontSize: 15, fontWeight: '900' },
  line: { fontSize: 12, fontWeight: '600' },
  tag: { fontSize: 10, fontWeight: '800', borderWidth: 1, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, overflow: 'hidden' },
})
