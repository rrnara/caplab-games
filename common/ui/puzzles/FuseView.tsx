import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { fuseHint, fuseTrace, makeFuse, type FuseKind } from '../../core/puzzles'
import { makeStyleHook, useSkin } from './skin'
import type { PuzzleViewProps } from './PuzzleHost'

export function FuseView({ seed, difficulty, size, onReady, onFinish, locked, hints }: PuzzleViewProps) {
  const styles = useStyles()
  const { fuse } = useSkin()
  const initial = useMemo(() => makeFuse(seed, difficulty), [seed, difficulty])
  // Rotations accumulate (not mod 4) so each tap animates a quarter turn forward.
  const [rots, setRots] = useState(() => initial.tiles.map((t) => t.rot))
  const done = useRef(false)
  const puzzle = useMemo(() => ({ ...initial, tiles: initial.tiles.map((t, i) => ({ ...t, rot: rots[i] })) }), [initial, rots])
  const trace = useMemo(() => fuseTrace(puzzle), [puzzle])
  const lit = useMemo(() => new Set(trace.cells), [trace])

  useEffect(onReady, [onReady])

  const rotsRef = useRef(rots)
  rotsRef.current = rots
  // Hint: glow the first tile on the route that's turned wrong, until it's turned right.
  const [hint, setHint] = useState<{ index: number; taps: number } | null>(null)
  useEffect(() => {
    if (hints) setHint(fuseHint(initial, rotsRef.current))
  }, [hints, initial])
  useEffect(() => {
    if (!hint) return
    const now = fuseHint(initial, rots)
    if (!now || now.index !== hint.index) setHint(null)
    else if (now.taps !== hint.taps) setHint(now)
  }, [rots, hint, initial])
  useEffect(() => {
    if (trace.solved && !done.current) {
      done.current = true
      setTimeout(() => onFinish({ solved: true }), 250)
    }
  }, [trace.solved, onFinish])

  const cell = Math.floor(Math.min((size - 56) / initial.w, 64))
  const tap = (i: number) => {
    if (locked || done.current) return
    Haptics.selectionAsync()
    setRots((r) => r.map((x, k) => (k === i ? x + 1 : x)))
  }

  return (
    <View style={styles.row}>
      <View style={[styles.side, { height: cell * initial.h }]}>
        <Text style={[styles.marker, { top: initial.startRow * cell + cell / 2 - 12 }]}>{fuse.start}</Text>
      </View>
      <View style={[styles.grid, { width: cell * initial.w }]}>
        {initial.tiles.map((t, i) => (
          <Pressable key={i} onPress={() => tap(i)} style={[styles.tile, { width: cell, height: cell }, hint?.index === i && styles.hinted]}>
            <Tile kind={t.kind} turns={rots[i]} size={cell} lit={lit.has(i)} />
            {hint?.index === i ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>↻{hint.taps}</Text>
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>
      <View style={[styles.side, { height: cell * initial.h }]}>
        <Text style={[styles.marker, { top: initial.endRow * cell + cell / 2 - 14, fontSize: 24 }]}>{trace.solved ? fuse.done : fuse.end}</Text>
      </View>
    </View>
  )
}

function Tile({ kind, turns, size, lit }: { kind: FuseKind; turns: number; size: number; lit: boolean }) {
  const { fuse } = useSkin()
  const angle = useSharedValue(turns * 90)
  useEffect(() => {
    angle.value = withSpring(turns * 90, { damping: 14, stiffness: 220 })
  }, [turns, angle])
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }))
  const thick = Math.max(6, size * 0.2)
  const color = lit ? fuse.lit : fuse.rope
  const half = size / 2
  return (
    <Animated.View style={[{ width: size, height: size }, style]}>
      {kind === 'straight' ? (
        <View style={{ position: 'absolute', left: 0, top: half - thick / 2, width: size, height: thick, backgroundColor: color, borderRadius: thick / 2 }} />
      ) : (
        <>
          {/* North arm and east arm of the base corner. */}
          <View style={{ position: 'absolute', left: half - thick / 2, top: 0, width: thick, height: half + thick / 2, backgroundColor: color, borderRadius: thick / 2 }} />
          <View style={{ position: 'absolute', left: half - thick / 2, top: half - thick / 2, width: half + thick / 2, height: thick, backgroundColor: color, borderRadius: thick / 2 }} />
        </>
      )}
    </Animated.View>
  )
}

const useStyles = makeStyleHook((c, skin) =>
  StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  side: { width: 26 },
  marker: { position: 'absolute', fontSize: 20, left: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: 10, overflow: 'hidden', backgroundColor: skin.fuse.board },
  tile: { borderWidth: 0.5, borderColor: skin.fuse.tileBorder, backgroundColor: skin.fuse.tile, alignItems: 'center', justifyContent: 'center' },
  hinted: { borderWidth: 3, borderColor: c.gold, backgroundColor: '#3A3A1A' },
  badge: { position: 'absolute', top: 2, right: 2, backgroundColor: c.gold, borderRadius: 8, paddingHorizontal: 4 },
  badgeText: { color: '#1A1A1A', fontSize: 11, fontWeight: '900' },
}),
)
