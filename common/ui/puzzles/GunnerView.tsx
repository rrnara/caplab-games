import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'
import { GUNNER_SHOTS, gunnerHit, makeGunner } from '../../core/puzzles'
import { makeStyleHook, useSkin } from './skin'
import type { PuzzleViewProps } from './PuzzleHost'

const GAUGE_H = 120

export function GunnerView({ seed, difficulty, size, onReady, onFinish, locked, hints }: PuzzleViewProps) {
  const styles = useStyles()
  const { gunner } = useSkin()
  const p = useMemo(() => makeGunner(seed, difficulty), [seed, difficulty])
  const [shot, setShot] = useState(0)
  const [results, setResults] = useState<{ pos: number; hit: boolean }[]>([])
  const [waiting, setWaiting] = useState(false)
  const done = useRef(false)
  const sight = useSharedValue(0)
  const flash = useSharedValue(0)
  const w = size - 8

  useEffect(onReady, [onReady])

  // Hint: a steadier aim. The sight moves at half speed for the current shot.
  const [slowShot, setSlowShot] = useState<number | null>(null)
  const shotRef = useRef(shot)
  shotRef.current = shot
  useEffect(() => {
    if (hints) setSlowShot(shotRef.current)
  }, [hints])
  const slow = slowShot === shot

  // Each shot: the sight sweeps across and back at this shot's speed.
  useEffect(() => {
    if (shot >= GUNNER_SHOTS) return
    const ms = p.shots[shot].sweepMs * (slow ? 2 : 1)
    sight.value = 0
    sight.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1, true)
    return () => cancelAnimation(sight)
  }, [shot, p, sight, slow])

  useEffect(() => {
    if (locked) cancelAnimation(sight)
  }, [locked, sight])

  const fire = () => {
    if (locked || done.current || waiting || shot >= GUNNER_SHOTS) return
    const pos = sight.value
    cancelAnimation(sight)
    const hit = gunnerHit(p, shot, pos)
    Haptics.impactAsync(hit ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light)
    flash.value = withSequence(withTiming(1, { duration: 60 }), withTiming(0, { duration: 300 }))
    const next = [...results, { pos, hit }]
    setResults(next)
    setWaiting(true)
    setTimeout(() => {
      setWaiting(false)
      if (next.length >= GUNNER_SHOTS) {
        done.current = true
        onFinish({ solved: true, hits: next.filter((r) => r.hit).length })
      } else setShot(next.length)
    }, 650)
  }

  const sightStyle = useAnimatedStyle(() => ({ transform: [{ translateX: sight.value * w - 2 }] }))
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }))
  const current = p.shots[Math.min(shot, GUNNER_SHOTS - 1)]
  const last = results.length > shot ? results[shot] : null

  return (
    <View style={{ alignItems: 'center', gap: 16, width: size }}>
      <View style={styles.shots}>
        {Array.from({ length: GUNNER_SHOTS }, (_, i) => (
          <Text key={i} style={styles.shotIcon}>
            {i < results.length ? (results[i].hit ? gunner.hit : '💨') : i === shot ? '🔴' : '⚪️'}
          </Text>
        ))}
      </View>

      <View style={[styles.gauge, { width: w }]}>
        <View style={styles.water} />
        <View
          style={[
            styles.zone,
            { left: (current.target - p.zone) * w, width: p.zone * 2 * w },
          ]}
        >
          <Text style={styles.ship}>{gunner.target}</Text>
        </View>
        {last ? (
          <Animated.View entering={ZoomIn} style={[styles.splash, { left: last.pos * w - 14 }]}>
            <Text style={{ fontSize: 24 }}>{last.hit ? gunner.hit : gunner.miss}</Text>
          </Animated.View>
        ) : null}
        <Animated.View style={[styles.sight, sightStyle]} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, flashStyle]} />
      </View>

      <Pressable
        onPress={fire}
        style={({ pressed }) => [styles.fire, { opacity: waiting || done.current ? 0.4 : 1 }, pressed && { transform: [{ scale: 0.95 }] }]}
      >
        <Text style={styles.fireText}>{gunner.fire}</Text>
      </Pressable>
      <Text style={styles.hint}>{slow ? gunner.slow : `Hit all ${GUNNER_SHOTS} for a critical. Each shot sweeps at its own speed.`}</Text>
    </View>
  )
}

const useStyles = makeStyleHook((c, skin) =>
  StyleSheet.create({
  shots: { flexDirection: 'row', gap: 14 },
  shotIcon: { fontSize: 26 },
  gauge: { height: GAUGE_H, borderRadius: 14, overflow: 'hidden', backgroundColor: skin.gunner.sky, borderWidth: 2, borderColor: c.border },
  water: { position: 'absolute', left: 0, right: 0, bottom: 0, height: GAUGE_H * 0.4, backgroundColor: skin.gunner.ground },
  zone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: skin.gunner.band,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: c.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ship: { fontSize: 30 },
  sight: { position: 'absolute', top: 0, bottom: 0, width: 4, backgroundColor: skin.gunner.sight, borderRadius: 2 },
  splash: { position: 'absolute', top: 8 },
  flash: { backgroundColor: '#FFFFFF' },
  fire: { backgroundColor: c.bad, borderRadius: 60, width: 120, height: 120, alignItems: 'center', justifyContent: 'center' },
  fireText: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' },
  hint: { color: c.muted, fontSize: 13, textAlign: 'center' },
}),
)
