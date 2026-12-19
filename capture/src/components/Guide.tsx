// Onboarding pieces shared in shape by every Cap game: swipeable "How to play" pages,
// one-time coach tips, and a hook that remembers which tips a player has seen.
// (Each app keeps its own copy so it can use its own theme.)
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors } from 'src/theme'
import { Button } from './ui'

export interface GuidePage {
  emoji: string
  title: string
  lines: string[]
  /** Optional picture under the text (a legend, a mini board…). */
  art?: ReactNode
}

/** Swipe or tap Next through the pages; the last page's button finishes. */
export function HowToPages({ pages, doneLabel, onDone }: { pages: GuidePage[]; doneLabel: string; onDone: () => void }) {
  const { width } = useWindowDimensions()
  const [page, setPage] = useState(0)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const last = page === pages.length - 1

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))
  const go = (i: number) => {
    scroller.current?.scrollTo({ x: i * width, animated: true })
    setPage(i)
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.topRow}>
        <Text style={styles.count}>
          {page + 1} / {pages.length}
        </Text>
        {!last ? (
          <Pressable onPress={onDone} hitSlop={12}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={{ flex: 1 }}
      >
        {pages.map((p, i) => (
          <ScrollView key={i} style={{ width }} contentContainerStyle={styles.page}>
            <Text style={styles.emoji}>{p.emoji}</Text>
            <Text style={styles.title}>{p.title}</Text>
            {p.lines.map((l, k) => (
              <Text key={k} style={styles.line}>
                {l}
              </Text>
            ))}
            {p.art ? <View style={styles.art}>{p.art}</View> : null}
          </ScrollView>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {pages.map((_, i) => (
          <Pressable key={i} onPress={() => go(i)} hitSlop={6}>
            <View style={[styles.dot, i === page && styles.dotOn]} />
          </Pressable>
        ))}
      </View>
      <View style={styles.bottom}>
        {page > 0 ? <Button style={{ flex: 1 }} label="Back" color={colors.panelHi} onPress={() => go(page - 1)} /> : null}
        <Button style={{ flex: 2 }} big label={last ? doneLabel : 'Next'} onPress={() => (last ? onDone() : go(page + 1))} />
      </View>
    </View>
  )
}

/** A small key / legend row for the art of a guide page. */
export function LegendRow({ icon, color, title, text }: { icon: string; color?: string; title: string; text: string }) {
  return (
    <View style={styles.legend}>
      <View style={[styles.legendIcon, color ? { backgroundColor: color } : null]}>
        <Text style={{ fontSize: 18 }}>{icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.legendTitle}>{title}</Text>
        <Text style={styles.legendText}>{text}</Text>
      </View>
    </View>
  )
}

/** Remembers which one-time tips this player has dismissed. */
export function useTips() {
  const [seen, setSeen] = useState<Set<string> | null>(null)
  useEffect(() => {
    loadPrefs().then((p) => setSeen(new Set(p.tipsSeen ?? [])))
  }, [])
  const dismiss = useCallback(async (key: string) => {
    setSeen((s) => new Set(s ?? []).add(key))
    const p = await loadPrefs()
    await savePrefs({ ...p, tipsSeen: [...new Set([...(p.tipsSeen ?? []), key])] })
  }, [])
  /** Null until loaded, so tips don't flash on screen for players who've seen them. */
  const isNew = useCallback((key: string) => seen !== null && !seen.has(key), [seen])
  return { isNew, dismiss }
}

export interface Tip {
  title: string
  text: string
}

/** A one-time explanation card; "Got it" hides it for good. */
export function CoachTip({ tip, onDismiss }: { tip: Tip; onDismiss: () => void }) {
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} style={styles.tip}>
      <View style={{ flex: 1 }}>
        <Text style={styles.tipTitle}>💡 {tip.title}</Text>
        <Text style={styles.tipText}>{tip.text}</Text>
      </View>
      <Pressable onPress={onDismiss} style={styles.gotIt} hitSlop={8}>
        <Text style={styles.gotItText}>Got it</Text>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  count: { color: colors.muted, fontWeight: '700' },
  skip: { color: colors.gold, fontWeight: '800', fontSize: 15 },
  page: { padding: 24, paddingTop: 20, alignItems: 'center', gap: 10 },
  emoji: { fontSize: 64, marginBottom: 4 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  line: { color: colors.muted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  art: { alignSelf: 'stretch', marginTop: 10, gap: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.gold, width: 22 },
  bottom: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingBottom: 12 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.panel, borderRadius: 12, padding: 10 },
  legendIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelHi },
  legendTitle: { color: colors.text, fontWeight: '800', fontSize: 15 },
  legendText: { color: colors.muted, fontSize: 13, marginTop: 1 },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#2A2A12',
    borderColor: colors.gold,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
  },
  tipTitle: { color: colors.gold, fontWeight: '900', fontSize: 14 },
  tipText: { color: colors.text, fontSize: 13, lineHeight: 18, marginTop: 3 },
  gotIt: { backgroundColor: colors.gold, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  gotItText: { color: '#1A1A1A', fontWeight: '900', fontSize: 13 },
})
