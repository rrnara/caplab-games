import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn, FadeInUp, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  PADDLE_COOLDOWN,
  cooldownLeft,
  daysOfPondLife,
  dismissEvents,
  giftText,
  isRipe,
  paddle,
  soak,
  speciesById,
  stargaze,
  type PondState,
} from 'src/common/core/capybara'
import { SoakScene, StarScene } from 'src/components/Moments'
import { PADDLE_MS, Pond, moodAt, seasonAt, type Mood } from 'src/components/Pond'
import { CritterSheet } from 'src/components/Sheet'
import { layoutScene } from 'src/game/layout'
import { formatLeft, useNow, usePond } from 'src/game/store'
import { colors } from 'src/theme'

const SEASON_LABEL = { spring: '🌸 Spring', summer: '☀️ Summer', autumn: '🍂 Autumn', winter: '❄️ Winter' }

type Float = { id: number; x: number; y: number; emoji: string }
type Act = { id: number; kind: 'treat' | 'brush'; emoji?: string; x: number; y: number }

export default function PondScreen() {
  const { width: W, height: H } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { pond, prefs, commit } = usePond()
  const params = useLocalSearchParams<{ select?: string; mood?: Mood; moment?: string; t?: string }>()
  const now = useNow(1000)
  const [selected, setSelected] = useState<number | null>(null)
  const [watching, setWatching] = useState(false)
  const [floats, setFloats] = useState<Float[]>([])
  const [toast, setToast] = useState<string | null>(null)
  const [acts, setActs] = useState<Act[]>([])
  const [paddling, setPaddling] = useState(0)
  const [moment, setMoment] = useState<'soak' | 'stars' | null>(null)
  const [fact, setFact] = useState('')

  // Show the welcome guide once, the first time the pond loads.
  const introShown = useRef(false)
  const loaded = !!pond
  useEffect(() => {
    if (loaded && !prefs.introSeen && !introShown.current) {
      introShown.current = true
      router.push('/howto?first=1')
    }
  }, [loaded, prefs.introSeen])
  useEffect(() => {
    if (params.select !== undefined) setSelected(Number(params.select))
  }, [params.select])
  // Shared activities started from the Friends page play out here.
  const handledMoment = useRef('')
  useEffect(() => {
    if (!pond || !params.moment || !params.t || handledMoment.current === params.t) return
    handledMoment.current = params.t
    if (params.moment === 'soak') {
      const next = soak(pond, Date.now())
      if (next !== pond) {
        commit(next)
        setMoment('soak')
      }
    } else if (params.moment === 'stars') {
      const r = stargaze(pond, Date.now())
      if (r.fact) {
        commit(r.state)
        setFact(r.fact)
        setMoment('stars')
      }
    }
  }, [pond, params.moment, params.t, commit])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3800)
    return () => clearTimeout(id)
  }, [toast])

  const minute = Math.floor(now / 60000)
  const date = useMemo(() => new Date(minute * 60000), [minute])
  const mood = params.mood ?? moodAt(date)
  const season = seasonAt(date)
  const scene = useMemo(() => (pond ? layoutScene(pond, W, H, minute * 60000) : null), [pond, W, H, minute])

  if (!pond || !scene) return <View style={{ flex: 1, backgroundColor: '#CFE9EE' }} />

  // Close the sheet if its animal is gone (the visitor moved in or wandered off).
  const sheetId = selected !== null && (selected === -1 ? pond.visitor : pond.residents.some((r) => r.id === selected)) ? selected : null

  const floatAt = (emoji: string, x: number, y: number) => {
    const f = { id: Date.now() + Math.random(), x, y, emoji }
    setFloats((fs) => [...fs, f])
    setTimeout(() => setFloats((fs) => fs.filter((v) => v.id !== f.id)), 1400)
  }
  const float = (emoji: string, id = sheetId) => {
    const spot = id !== null ? scene.spots.get(id) : undefined
    floatAt(emoji, spot?.x ?? W / 2, (spot?.y ?? H / 2) - (spot?.r ?? 20))
  }
  const act = (a: { kind: 'treat' | 'brush'; emoji?: string; after: string }) => {
    const spot = sheetId !== null ? scene.spots.get(sheetId) : undefined
    const x = spot?.x ?? W / 2
    const y = spot?.y ?? H / 2
    const item: Act = { id: Date.now() + Math.random(), kind: a.kind, emoji: a.emoji, x, y }
    setActs((as) => [...as, item])
    setTimeout(() => floatAt(a.after, x, y - (spot?.r ?? 20)), a.kind === 'treat' ? 850 : 1500)
    setTimeout(() => setActs((as) => as.filter((v) => v.id !== item.id)), a.kind === 'treat' ? 1400 : 1700)
  }

  const ripe = pond.plots.filter((_, i) => isRipe(pond, i, now)).length
  const idle = pond.plots.filter((p) => !p.crop).length
  const paddleLeft = cooldownLeft(pond.lastPaddle, PADDLE_COOLDOWN, now)
  const event = pond.events[0]
  const carrying = sheetId !== null ? scene.capys.find((c) => c.r.id === sheetId) : undefined
  const carryingNames = carrying
    ? [...carrying.riders.map((r) => r.r), ...(carrying.headRider ? [carrying.headRider] : [])].map((r) => `${r.name} ${speciesById[r.species].emoji}`)
    : []

  const nudge = !event && sheetId === null ? pickNudge(pond, ripe, idle) : null

  const doPaddle = () => {
    const r = paddle(pond, Date.now())
    if (!r.found) return setToast(`Still drip-drying. Paddle again in ${formatLeft(paddleLeft)}.`)
    const found = r.found
    commit(r.state)
    setPaddling(Date.now())
    setToast('🛶 Off for a paddle around the pond…')
    // Reveal the find once the swimmer has crossed the pond.
    setTimeout(() => setToast(`🛶 Back from a paddle with ${giftText(found)}`), PADDLE_MS)
  }

  if (watching)
    return (
      <Pressable style={{ flex: 1 }} onPress={() => setWatching(false)}>
        <Pond pond={pond} scene={scene} mood={mood} season={season} paddle={paddling} />
      </Pressable>
    )

  return (
    <View style={{ flex: 1 }}>
      <Pond pond={pond} scene={scene} mood={mood} season={season} paddle={paddling} />

      {/* tap targets and thought bubbles */}
      {[...scene.spots.entries()].map(([id, s]) => {
        const r = id >= 0 ? pond.residents.find((x) => x.id === id) : undefined
        const wish = r && pond.wishes.some((w) => w.residentId === id)
        const badge = id === -1 ? '❗' : r?.grumpy ? '💢' : wish ? '💭' : null
        return (
          <Pressable
            key={id}
            onPress={() => setSelected(id)}
            style={{ position: 'absolute', left: s.x - s.r, top: s.y - s.r, width: s.r * 2, height: s.r * 2, borderRadius: s.r }}
          >
            {badge && <Bubble emoji={badge} />}
          </Pressable>
        )
      })}

      {acts.map((a) => (a.kind === 'treat' ? <FlyingTreat key={a.id} {...a} from={{ x: W / 2, y: H * 0.66 }} /> : <Brushing key={a.id} {...a} />))}
      {floats.map((f) => (
        <FloatUp key={f.id} {...f} />
      ))}

      {/* top bar */}
      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        <View style={styles.pill}>
          <Text style={styles.pillTitle}>Day {daysOfPondLife(pond, now)}</Text>
          <Text style={styles.pillSub}>
            {SEASON_LABEL[season]} · {pond.residents.length} at the pond
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <RoundBtn emoji="👁️" onPress={() => setWatching(true)} />
          <RoundBtn emoji="⚙️" onPress={() => router.push('/settings')} />
        </View>
      </View>

      {/* life events, one at a time */}
      {event && sheetId === null && (
        <Animated.View key={event.id} entering={FadeInUp.duration(300)} exiting={FadeOut.duration(150)} style={[styles.event, { top: insets.top + 76 }]}>
          {pond.events.length > 1 && <Text style={styles.eventCount}>{pond.events.length} things happened</Text>}
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Text style={{ fontSize: 30 }}>{event.emoji}</Text>
            <Text style={styles.eventText}>{event.text}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            {event.kind === 'visitor' && pond.visitor && (
              <SmallBtn
                label="Say hello"
                color={colors.leaf}
                onPress={() => {
                  commit(dismissEvents(pond, event.id))
                  setSelected(-1)
                }}
              />
            )}
            {(event.kind === 'storm' || event.kind === 'wish') && (
              <SmallBtn
                label={event.kind === 'storm' ? 'Fix it' : 'See wishes'}
                color={colors.leaf}
                onPress={() => {
                  commit(dismissEvents(pond, event.id))
                  router.push(event.kind === 'storm' ? '/build' : '/friends')
                }}
              />
            )}
            <SmallBtn label={event.gentle ? 'Okay' : pond.events.length > 1 ? 'Next' : 'Lovely'} onPress={() => commit(dismissEvents(pond, event.id))} />
          </View>
        </Animated.View>
      )}

      {toast && (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={[styles.toast, { bottom: insets.bottom + 100 }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      )}

      {nudge && !toast && (
        <Animated.View entering={FadeIn.delay(400)} style={[styles.toast, { top: insets.top + 70, backgroundColor: 'rgba(255,248,236,0.92)' }]}>
          <Text style={styles.nudgeText}>{nudge}</Text>
        </Animated.View>
      )}

      {/* dock */}
      {sheetId === null && (
        <View style={[styles.dock, { bottom: insets.bottom + 12 }]}>
          <DockBtn emoji="🌱" label="Garden" badge={ripe || undefined} onPress={() => router.push('/garden')} />
          <DockBtn emoji="🔨" label="Build" onPress={() => router.push('/build')} />
          <DockBtn emoji="🏡" label="Friends" badge={pond.wishes.length || undefined} onPress={() => router.push('/friends')} />
          <DockBtn emoji="🛶" label={paddleLeft ? formatLeft(paddleLeft) : 'Paddle'} dim={paddleLeft > 0} onPress={doPaddle} />
          <DockBtn emoji="📖" label="Almanac" onPress={() => router.push('/almanac')} />
          <DockBtn emoji="📔" label="Memories" onPress={() => router.push('/scrapbook')} />
        </View>
      )}

      {sheetId !== null && (
        <CritterSheet
          key={sheetId}
          id={sheetId}
          carrying={carryingNames}
          onClose={() => setSelected(null)}
          onFloat={(e) => float(e)}
          onAct={act}
          bottom={insets.bottom}
        />
      )}

      {moment === 'soak' && (
        <SoakScene
          herd={pond.residents.filter((r) => r.species === 'capybara')}
          monkeys={pond.residents.filter((r) => r.species === 'snowmonkey')}
          yuzu={pond.scrapbook[pond.scrapbook.length - 1]?.text.includes('yuzu') ?? false}
          season={season}
          onDone={() => setMoment(null)}
        />
      )}
      {moment === 'stars' && (
        <StarScene
          herd={pond.residents.filter((r) => r.species === 'capybara')}
          guests={pond.residents.filter((r) => r.species !== 'capybara')}
          fact={fact}
          onDone={() => setMoment(null)}
        />
      )}
    </View>
  )
}

function pickNudge(pond: PondState, ripe: number, idle: number): string | null {
  const friends = pond.residents.filter((r) => r.species !== 'capybara').length
  if (pond.visitor && friends === 0) return '👀 Someone’s peeking at the pond! Tap them to offer a treat.'
  if (!pond.milestones.includes('harvest') && pond.plots.every((p) => !p.crop)) return '🌱 Tap Garden to plant something tasty.'
  if (ripe) return `🧺 ${ripe === 1 ? 'Something is' : `${ripe} things are`} ripe in the garden.`
  if (pond.visitor) return `${speciesById[pond.visitor.species].emoji} ${pond.visitor.name} is still hoping for a treat.`
  if (idle === pond.plots.length) return '🌱 The garden is resting. Plant something?'
  return null
}

function Bubble({ emoji }: { emoji: string }) {
  const y = useSharedValue(0)
  useEffect(() => {
    y.value = withRepeat(withSequence(withTiming(-5, { duration: 700 }), withTiming(0, { duration: 700 })), -1)
  }, [y])
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  return (
    <Animated.View style={[styles.bubble, style]}>
      <Text style={{ fontSize: 16 }}>{emoji}</Text>
    </Animated.View>
  )
}

function FloatUp({ x, y, emoji }: Float) {
  const k = useSharedValue(0)
  useEffect(() => {
    k.value = withTiming(1, { duration: 1300 })
  }, [k])
  const style = useAnimatedStyle(() => ({ opacity: 1 - k.value, transform: [{ translateY: -60 * k.value }, { scale: 0.8 + k.value * 0.6 }] }))
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 16, top: y - 16 }, style]}>
      <Text style={{ fontSize: 30 }}>{emoji}</Text>
    </Animated.View>
  )
}

/** A treat arcing up from the basket to the animal, then gobbled. */
function FlyingTreat({ x, y, emoji, from }: Act & { from: { x: number; y: number } }) {
  const k = useSharedValue(0)
  useEffect(() => {
    k.value = withSequence(withTiming(1, { duration: 750 }), withTiming(2, { duration: 550 }))
  }, [k])
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, k.value)
    const eat = Math.max(0, k.value - 1)
    const px = from.x + (x - from.x) * p
    const py = from.y + (y - from.y) * p - Math.sin(p * Math.PI) * 90
    // Little chomps: shrink in bites once it arrives.
    const bites = eat > 0 ? 1 - Math.ceil(eat * 3) / 3 : 1
    return { opacity: eat > 0.95 ? 0 : 1, transform: [{ translateX: px - 18 }, { translateY: py - 18 }, { scale: 1.1 * Math.max(0.15, bites) }, { rotate: `${p * 360}deg` }] }
  })
  const crumbs = useAnimatedStyle(() => {
    const eat = Math.max(0, k.value - 1)
    return { opacity: eat > 0 ? 1 - eat : 0, transform: [{ translateX: x - 24 }, { translateY: y - 30 - eat * 20 }] }
  })
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
        <Text style={{ fontSize: 34 }}>{emoji}</Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, crumbs]}>
        <Text style={styles.nom}>nom nom</Text>
      </Animated.View>
    </>
  )
}

/** A brush stroking back and forth along the animal's back, shedding sparkles. */
function Brushing({ x, y }: Act) {
  const k = useSharedValue(0)
  useEffect(() => {
    k.value = withTiming(1, { duration: 1500 })
  }, [k])
  const brush = useAnimatedStyle(() => {
    const strokes = Math.sin(k.value * Math.PI * 6)
    return {
      opacity: k.value > 0.92 ? (1 - k.value) * 12 : 1,
      transform: [{ translateX: x - 18 + strokes * 34 }, { translateY: y - 34 + Math.abs(strokes) * 6 }, { rotate: `${strokes * 18}deg` }],
    }
  })
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, brush]}>
        <Text style={{ fontSize: 34 }}>🪮</Text>
      </Animated.View>
      {[0, 1, 2, 3].map((i) => (
        <Sparkle key={i} x={x + (i - 1.5) * 26} y={y - 30} delay={200 + i * 280} />
      ))}
    </>
  )
}

function Sparkle({ x, y, delay }: { x: number; y: number; delay: number }) {
  const k = useSharedValue(0)
  useEffect(() => {
    const id = setTimeout(() => (k.value = withTiming(1, { duration: 700 })), delay)
    return () => clearTimeout(id)
  }, [k, delay])
  const style = useAnimatedStyle(() => ({
    opacity: k.value > 0 ? 1 - k.value : 0,
    transform: [{ translateX: x - 8 }, { translateY: y - 30 * k.value }, { scale: 0.6 + k.value * 0.6 }],
  }))
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Text style={{ fontSize: 16 }}>✨</Text>
    </Animated.View>
  )
}

function RoundBtn({ emoji, onPress }: { emoji: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={styles.round}>
      <Text style={{ fontSize: 18 }}>{emoji}</Text>
    </Pressable>
  )
}

function SmallBtn({ label, onPress, color = colors.accent }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.smallBtn, { backgroundColor: color, opacity: pressed ? 0.85 : 1 }]}>
      <Text style={styles.smallBtnText}>{label}</Text>
    </Pressable>
  )
}

function DockBtn({ emoji, label, onPress, badge, dim }: { emoji: string; label: string; onPress: () => void; badge?: number; dim?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.dockBtn, pressed && { transform: [{ scale: 0.92 }] }, dim && { opacity: 0.55 }]}>
      <Text style={{ fontSize: 24 }}>{emoji}</Text>
      <Text style={styles.dockLabel} numberOfLines={1}>
        {label}
      </Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  topBar: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  pill: { backgroundColor: 'rgba(255,248,236,0.9)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  pillTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  pillSub: { fontSize: 12, color: colors.muted, marginTop: -1 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,248,236,0.9)', alignItems: 'center', justifyContent: 'center' },
  event: {
    position: 'absolute',
    left: 14,
    right: 14,
    backgroundColor: colors.panel,
    borderRadius: 20,
    padding: 14,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  eventCount: { fontSize: 12, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  eventText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  smallBtn: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  smallBtnText: { color: 'white', fontWeight: '800', fontSize: 14 },
  toast: { position: 'absolute', left: 20, right: 20, backgroundColor: colors.panel, borderRadius: 16, padding: 12, elevation: 6 },
  toastText: { fontSize: 15, color: colors.text, textAlign: 'center' },
  nudgeText: { fontSize: 14, color: colors.text, textAlign: 'center', fontWeight: '600' },
  dock: {
    position: 'absolute',
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,248,236,0.94)',
    borderRadius: 22,
    paddingVertical: 8,
    paddingHorizontal: 6,
    elevation: 8,
  },
  dockBtn: { flex: 1, alignItems: 'center', gap: 1 },
  dockLabel: { fontSize: 11, fontWeight: '700', color: colors.text },
  badge: {
    position: 'absolute',
    top: -4,
    right: 8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.love,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: 'white', fontSize: 11, fontWeight: '800' },
  nom: { fontSize: 13, fontWeight: '800', color: colors.text, backgroundColor: 'rgba(255,248,236,0.85)', borderRadius: 8, paddingHorizontal: 5, overflow: 'hidden' },
  bubble: { position: 'absolute', top: -18, alignSelf: 'center', backgroundColor: 'white', borderRadius: 14, paddingHorizontal: 5, paddingVertical: 2 },
})
