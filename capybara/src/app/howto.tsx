import { useRef, useState, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Portrait } from 'src/components/ui'
import { usePond } from 'src/game/store'
import { colors } from 'src/theme'
import type { SpeciesId } from 'src/common/core/capybara'

const PAGES: { species?: SpeciesId; emoji?: string; title: string; lines: string[] }[] = [
  {
    species: 'capybara',
    title: 'Welcome to your pond',
    lines: [
      'Two capybaras have just moved in. There’s nothing to win and nothing to lose here.',
      'Just a pond that slowly fills with friends, stories and little surprises.',
    ],
  },
  {
    emoji: '🌱',
    title: 'Grow a garden',
    lines: ['Plant crops in the Garden. They ripen in a few minutes and wait patiently until you collect them.', 'Crops are treats for animals and materials for building.'],
  },
  {
    species: 'duckling',
    title: 'Welcome visitors',
    lines: [
      'Animals turn up at the pond’s edge. Tap them and offer a treat.',
      'Everyone has a favourite. Find it and they’ll move in. A few treats they like work too, and every try is remembered in the Almanac.',
    ],
  },
  {
    emoji: '🪵',
    title: 'Build what they love',
    lines: ['Some animals only visit once there’s something here for them: a sunny log, a rope swing, a flower bed…', 'The Almanac has gentle clues.'],
  },
  {
    species: 'egret',
    title: 'Watch them help each other',
    lines: [
      'When the right animals live together, they start helping each other, just like in the wild. These real partnerships are called mutualisms.',
      'Each one you see is added to the Almanac with the true story behind it.',
    ],
  },
  {
    emoji: '💭',
    title: 'Little wishes',
    lines: ['Friends sometimes wish for a treat, a brush or a new neighbour. Granting wishes brings you closer, and they may leave you a gift.'],
  },
  {
    emoji: '🏞️',
    title: 'Life goes on',
    lines: [
      'As your community grows, the pond grows too: a reed marsh, a bamboo grove, a hot spring, a waterfall.',
      'Life carries on while you’re away, mostly good, sometimes a little stormy, but nothing is ever lost. Come back whenever you like.',
    ],
  },
]

export default function HowTo() {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { setPrefs } = usePond()
  const { first } = useLocalSearchParams<{ first?: string }>()
  const [page, setPage] = useState(0)
  const ref = useRef<ComponentRef<typeof ScrollView>>(null)
  const last = page === PAGES.length - 1
  const done = () => {
    setPrefs({ introSeen: true })
    router.canGoBack() ? router.back() : router.replace('/')
  }
  const go = (i: number) => {
    ref.current?.scrollTo({ x: i * width, animated: true })
    setPage(i)
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.page, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16 }}>
      <View style={styles.top}>
        <Text style={styles.count}>
          {page + 1} / {PAGES.length}
        </Text>
        {!last && (
          <Pressable onPress={done} hitSlop={12}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        )}
      </View>
      <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {PAGES.map((p, i) => (
          <View key={i} style={[styles.page, { width }]}>
            {p.species ? <Portrait species={p.species} size={150} /> : <Text style={{ fontSize: 90 }}>{p.emoji}</Text>}
            <Text style={styles.title}>{p.title}</Text>
            {p.lines.map((l, k) => (
              <Text key={k} style={styles.line}>
                {l}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {PAGES.map((_, i) => (
          <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20 }}>
        {page > 0 && <Button style={{ flex: 1 }} label="Back" color={colors.muted} onPress={() => go(page - 1)} />}
        <Button style={{ flex: 2 }} label={last ? (first ? 'Visit the pond' : 'Done') : 'Next'} color={colors.leaf} onPress={() => (last ? done() : go(page + 1))} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 },
  count: { fontSize: 14, fontWeight: '700', color: colors.muted },
  skip: { fontSize: 15, fontWeight: '800', color: colors.accent },
  page: { alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 },
  title: { fontSize: 26, fontWeight: '800', color: colors.text, textAlign: 'center' },
  line: { fontSize: 17, lineHeight: 24, color: colors.text, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 14 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.leaf, width: 20 },
})
