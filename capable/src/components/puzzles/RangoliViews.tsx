// The four rangoli puzzles: Mirror Rangoli, Find the Flaw, One-Line Kolam and Petal Colours.
// Patterns are drawn on a dark "floor" in bright powder colours.
import { BlurMask, Canvas, Circle, DashPathEffect, Group, Line, Path, Skia, vec } from '@shopify/react-native-skia'
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import {
  kolamEdgeKey,
  kolamHint,
  kolamMoves,
  makeFlaw,
  makeKolam,
  makeMirror,
  makePetals,
  RANGOLI_COLORS,
  type MotifItem,
  type Petal,
} from 'src/common/core/capable'
import { colors } from 'src/theme'
import type { OwnViewProps } from './OwnHost'

const FLOOR = '#1A1230'
const CHALK = '#FFFFFF'

function Palette({ count, picked, onPick }: { count: number; picked: number; onPick: (c: number) => void }) {
  return (
    <View style={styles.palette}>
      {Array.from({ length: count }, (_, c) => (
        <Pressable key={c} onPress={() => onPick(c)} style={[styles.swatch, { backgroundColor: RANGOLI_COLORS[c] }, picked === c && styles.swatchOn]} />
      ))}
    </View>
  )
}

// ── Mirror Rangoli ──────────────────────────────────────────────────────────────────────────

export function MirrorView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const p = useMemo(() => makeMirror(seed, difficulty), [seed, difficulty])
  const [filled, setFilled] = useState<Record<number, number>>({})
  const [picked, setPicked] = useState(0)
  const [wrong, setWrong] = useState<number | null>(null)
  const mistakes = useRef(0)

  useEffect(() => onReady(), [onReady])

  // Each hint fills in one blank.
  useEffect(() => {
    if (!hints) return
    setFilled((f) => {
      const b = p.blanks.find((i) => f[i] === undefined)
      if (b === undefined) return f
      const next = { ...f, [b]: p.cells[b] }
      if (Object.keys(next).length === p.blanks.length) setTimeout(() => onFinish({ solved: true, mistakes: mistakes.current }), 0)
      return next
    })
  }, [hints, p, onFinish])

  const tap = (i: number) => {
    if (locked || !p.blanks.includes(i) || filled[i] !== undefined) return
    if (p.cells[i] === picked + 1) {
      Haptics.selectionAsync()
      const next = { ...filled, [i]: p.cells[i] }
      setFilled(next)
      if (Object.keys(next).length === p.blanks.length) onFinish({ solved: true, mistakes: mistakes.current })
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      mistakes.current++
      setWrong(i)
      setTimeout(() => setWrong(null), 450)
    }
  }

  const cell = Math.floor(Math.min(56, (size - 16) / p.n))
  const W = cell * p.n
  return (
    <View style={{ width: size, alignItems: 'center', gap: 12 }}>
      <View style={[styles.floor, { width: W + 12, height: W + 12, padding: 6 }]}>
        <View style={{ width: W, height: W, flexDirection: 'row', flexWrap: 'wrap' }}>
          {p.cells.map((c, i) => {
            const blank = p.blanks.includes(i)
            const shown = blank ? filled[i] : c
            return (
              <Pressable key={i} onPress={() => tap(i)} style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>
                {blank && shown === undefined ? (
                  <View style={[styles.blank, { width: cell * 0.62, height: cell * 0.62, borderColor: wrong === i ? colors.bad : colors.gold }]}>
                    <Text style={[styles.q, { fontSize: cell * 0.3 }]}>?</Text>
                  </View>
                ) : shown ? (
                  <View style={{ width: cell * 0.66, height: cell * 0.66, borderRadius: cell * 0.12, backgroundColor: RANGOLI_COLORS[shown - 1], transform: [{ rotate: '45deg' }] }} />
                ) : (
                  <View style={styles.dot} />
                )}
              </Pressable>
            )
          })}
        </View>
        {/* The mirror lines. */}
        <View pointerEvents="none" style={[styles.axis, { left: 6 + W / 2 - 1, top: 6, width: 2, height: W }]} />
        {p.sym !== 'v' && <View pointerEvents="none" style={[styles.axis, { top: 6 + W / 2 - 1, left: 6, height: 2, width: W }]} />}
        {p.sym === 'd8' &&
          [45, -45].map((deg) => (
            <View key={deg} pointerEvents="none" style={[styles.axis, { left: 6 + W / 2 - (W * 1.414) / 2, top: 6 + W / 2 - 1, height: 2, width: W * 1.414, transform: [{ rotate: `${deg}deg` }] }]} />
          ))}
      </View>
      <Palette count={p.colors} picked={picked} onPick={setPicked} />
    </View>
  )
}

// ── Find the Flaw ───────────────────────────────────────────────────────────────────────────

function MotifShapeView({ m, R }: { m: MotifItem; R: number }) {
  const s = m.size * R
  const c = RANGOLI_COLORS[m.color]
  if (m.shape === 'dot') return <Circle cx={0} cy={0} r={s} color={c} />
  const d = m.shape === 'petal' ? `M 0 ${-s * 1.5} Q ${s} 0 0 ${s * 1.5} Q ${-s} 0 0 ${-s * 1.5} Z` : `M 0 ${-s * 1.3} L ${s * 0.8} 0 L 0 ${s * 1.3} L ${-s * 0.8} 0 Z`
  return <Path path={Skia.Path.MakeFromSVGString(d)!} color={c} />
}

export function FlawView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const rounds = useMemo(() => makeFlaw(seed, difficulty), [seed, difficulty])
  const [round, setRound] = useState(0)
  const [flash, setFlash] = useState<{ sector: number; good: boolean } | null>(null)
  const mistakes = useRef(0)
  useEffect(() => onReady(), [onReady])

  const r = rounds[Math.min(round, rounds.length - 1)]
  const S = Math.min(size, 340)
  const cx = S / 2
  const R = S / 2 - 6
  const span = (Math.PI * 2) / r.sectors
  // Hints narrow it down: half the circle, then a quarter, then just the slice.
  const window = hints ? Math.max(1, Math.ceil(r.sectors / 2 ** Math.min(hints, 3))) : r.sectors
  const winStart = r.odd - Math.floor(window / 2)
  const inWindow = (i: number) => window >= r.sectors || ((i - winStart) % r.sectors + r.sectors) % r.sectors < window

  const tap = (x: number, y: number) => {
    if (locked || flash) return
    const dx = x - cx
    const dy = y - cx
    if (Math.hypot(dx, dy) > R || Math.hypot(dx, dy) < R * 0.18) return
    // Sectors start pointing up and run clockwise.
    let a = Math.atan2(dx, -dy)
    if (a < 0) a += Math.PI * 2
    const sector = Math.floor(a / span) % r.sectors
    if (sector === r.odd) {
      Haptics.selectionAsync()
      setFlash({ sector, good: true })
      setTimeout(() => {
        setFlash(null)
        if (round + 1 >= rounds.length) onFinish({ solved: true, mistakes: mistakes.current })
        else setRound(round + 1)
      }, 450)
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      mistakes.current++
      setFlash({ sector, good: false })
      setTimeout(() => setFlash(null), 450)
    }
  }

  const wedge = (i: number) => {
    const a0 = i * span - Math.PI / 2
    const p = Skia.PathBuilder.Make()
    p.moveTo(cx, cx)
    for (let k = 0; k <= 12; k++) {
      const a = a0 + (span * k) / 12
      p.lineTo(cx + Math.cos(a) * R, cx + Math.sin(a) * R)
    }
    p.close()
    return p.build()
  }

  return (
    <View style={{ width: size, alignItems: 'center', gap: 10 }}>
      <Text style={styles.moves}>
        Round {Math.min(round + 1, 3)} of 3
      </Text>
      <Pressable onPress={(e) => tap(e.nativeEvent.locationX, e.nativeEvent.locationY)}>
        <Canvas style={{ width: S, height: S }}>
          <Circle cx={cx} cy={cx} r={R} color={FLOOR} />
          {[0.3, 0.62, 0.96].map((k) => (
            <Circle key={k} cx={cx} cy={cx} r={R * k} color="#FFFFFF14" style="stroke" strokeWidth={1} />
          ))}
          {Array.from({ length: r.sectors }, (_, i) => (
            <Line key={i} p1={vec(cx, cx)} p2={vec(cx + Math.cos(i * span - Math.PI / 2) * R, cx + Math.sin(i * span - Math.PI / 2) * R)} color="#FFFFFF10" strokeWidth={1} />
          ))}
          {Array.from({ length: r.sectors }, (_, i) =>
            (i === r.odd ? r.oddMotif : r.motif).map((m, j) => (
              <Group key={`${i}-${j}`} transform={[{ translateX: cx }, { translateY: cx }, { rotate: (i + m.t) * span }, { translateY: -m.r * R }]}>
                <MotifShapeView m={m} R={R} />
              </Group>
            )),
          )}
          <Circle cx={cx} cy={cx} r={R * 0.14} color={RANGOLI_COLORS[r.centre]} />
          <Circle cx={cx} cy={cx} r={R * 0.06} color={FLOOR} />
          {Array.from({ length: r.sectors }, (_, i) => (!inWindow(i) ? <Path key={`dim${i}`} path={wedge(i)} color="#000000" opacity={0.6} /> : null))}
          {flash && <Path path={wedge(flash.sector)} color={flash.good ? colors.good : colors.bad} opacity={0.35} />}
        </Canvas>
      </Pressable>
    </View>
  )
}

// ── One-Line Kolam ──────────────────────────────────────────────────────────────────────────

export function KolamView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const p = useMemo(() => makeKolam(seed, difficulty), [seed, difficulty])
  const [path, setPath] = useState<number[]>([])
  const [note, setNote] = useState<string | null>(null)
  const [hintDot, setHintDot] = useState<number | null>(null)
  const pathRef = useRef<number[]>([])
  const drawnRef = useRef(new Set<string>())
  const mistakes = useRef(0)
  const stuck = useRef(false)
  useEffect(() => onReady(), [onReady])

  const onLine = useMemo(() => new Set(p.edges.flat()), [p])
  // Only the part of the dot grid the drawing uses.
  const box = useMemo(() => {
    const cs = [...onLine].map((v) => v % p.cols)
    const rs = [...onLine].map((v) => Math.floor(v / p.cols))
    return { c0: Math.min(...cs), c1: Math.max(...cs), r0: Math.min(...rs), r1: Math.max(...rs) }
  }, [onLine, p.cols])
  const inBox = (v: number) => v % p.cols >= box.c0 && v % p.cols <= box.c1 && Math.floor(v / p.cols) >= box.r0 && Math.floor(v / p.cols) <= box.r1
  const gap = Math.min(80, (size - 56) / Math.max(1, box.c1 - box.c0), 320 / Math.max(1, box.r1 - box.r0))
  const W = gap * (box.c1 - box.c0) + 56
  const H = gap * (box.r1 - box.r0) + 56
  const pos = (v: number) => ({ x: 28 + ((v % p.cols) - box.c0) * gap, y: 28 + (Math.floor(v / p.cols) - box.r0) * gap })

  const restart = () => {
    pathRef.current = []
    drawnRef.current = new Set()
    stuck.current = false
    setPath([])
    setHintDot(null)
  }

  useEffect(() => {
    if (!hints) return
    const at = pathRef.current.length ? pathRef.current[pathRef.current.length - 1] : null
    const h = kolamHint(p, drawnRef.current, at)
    if (h === null) setNote('No way to finish from here. Start over.')
    else {
      setNote(at === null ? 'Start at the green dot.' : 'Go to the green dot next.')
      setHintDot(h)
    }
  }, [hints, p])

  const touch = (x: number, y: number) => {
    if (locked || stuck.current) return
    let dot = -1
    for (let v = 0; v < p.cols * p.rows; v++) {
      if (!inBox(v)) continue
      const q = pos(v)
      if (Math.hypot(q.x - x, q.y - y) < gap * 0.38) dot = v
    }
    if (dot < 0) return
    const cur = pathRef.current
    if (!cur.length) {
      if (!onLine.has(dot)) return
      pathRef.current = [dot]
      setPath([dot])
      setHintDot(null)
      setNote(null)
      Haptics.selectionAsync()
      return
    }
    const at = cur[cur.length - 1]
    if (dot === at || !kolamMoves(p, drawnRef.current, at).includes(dot)) return
    drawnRef.current = new Set(drawnRef.current).add(kolamEdgeKey(at, dot))
    pathRef.current = [...cur, dot]
    setPath(pathRef.current)
    setHintDot(null)
    setNote(null)
    Haptics.selectionAsync()
    if (drawnRef.current.size === p.edges.length) onFinish({ solved: true, mistakes: mistakes.current })
    else if (!kolamMoves(p, drawnRef.current, dot).length) {
      // Stranded with lines still to draw: that's a mistake, and the drawing clears.
      stuck.current = true
      mistakes.current++
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setNote('Stuck with lines left over. Try a different order.')
      setTimeout(restart, 900)
    }
  }

  const drawn = new Set(path.slice(1).map((v, i) => kolamEdgeKey(path[i], v)))
  const at = path.length ? path[path.length - 1] : null
  return (
    <View style={{ width: size, alignItems: 'center', gap: 10 }}>
      <Text style={[styles.moves, note && { color: colors.text }]}>{note ?? `Lines ${drawn.size} of ${p.edges.length}`}</Text>
      <View
        style={[styles.floor, { width: W, height: H }]}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => touch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        onResponderMove={(e) => touch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
      >
        <Canvas style={{ width: W, height: H }} pointerEvents="none">
          {p.edges.map(([a, b], i) => {
            const A = pos(a)
            const B = pos(b)
            const done = drawn.has(kolamEdgeKey(a, b))
            return done ? (
              <Group key={i}>
                <Line p1={vec(A.x, A.y)} p2={vec(B.x, B.y)} color={colors.gold} strokeWidth={9} strokeCap="round" opacity={0.35}>
                  <BlurMask blur={4} style="normal" />
                </Line>
                <Line p1={vec(A.x, A.y)} p2={vec(B.x, B.y)} color={colors.gold} strokeWidth={5} strokeCap="round" />
              </Group>
            ) : (
              <Line key={i} p1={vec(A.x, A.y)} p2={vec(B.x, B.y)} color={CHALK} strokeWidth={2.5} strokeCap="round" opacity={0.45}>
                <DashPathEffect intervals={[6, 6]} />
              </Line>
            )
          })}
          {Array.from({ length: p.cols * p.rows }, (_, v) => {
            if (!inBox(v)) return null
            const q = pos(v)
            return <Circle key={v} cx={q.x} cy={q.y} r={onLine.has(v) ? 6 : 3} color={CHALK} opacity={onLine.has(v) ? 0.95 : 0.3} />
          })}
          {at !== null && <Circle cx={pos(at).x} cy={pos(at).y} r={12} color={colors.gold} style="stroke" strokeWidth={3} />}
          {hintDot !== null && <Circle cx={pos(hintDot).x} cy={pos(hintDot).y} r={14} color={colors.good} style="stroke" strokeWidth={4} />}
        </Canvas>
      </View>
      <Pressable onPress={() => !locked && restart()} style={styles.small}>
        <Text style={styles.smallText}>⟲ Start over</Text>
      </Pressable>
    </View>
  )
}

// ── Petal Colours ───────────────────────────────────────────────────────────────────────────

function petalPath(pt: Petal, cx: number, R: number) {
  const p = Skia.PathBuilder.Make()
  if (pt.ring === 0) {
    p.addCircle(cx, cx, pt.r1 * R - 2)
    return p.build()
  }
  const N = 18
  const inner = pt.r0 * R + 2
  for (let k = 0; k <= N; k++) {
    // The outer edge bulges at the middle, like a petal.
    const t = k / N
    const a = pt.a0 + (pt.a1 - pt.a0) * (0.02 + 0.96 * t) - Math.PI / 2
    const rr = pt.r1 * R * (0.95 + 0.05 * Math.sin(Math.PI * t)) - 2
    if (k === 0) p.moveTo(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr)
    else p.lineTo(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr)
  }
  for (let k = N; k >= 0; k--) {
    const a = pt.a0 + (pt.a1 - pt.a0) * (0.02 + 0.96 * (k / N)) - Math.PI / 2
    p.lineTo(cx + Math.cos(a) * inner, cx + Math.sin(a) * inner)
  }
  p.close()
  return p.build()
}

export function PetalsView({ seed, difficulty, size, hints, locked, onReady, onFinish }: OwnViewProps) {
  const p = useMemo(() => makePetals(seed, difficulty), [seed, difficulty])
  const [col, setCol] = useState<(number | null)[]>(() => p.answer.map((c, i) => (p.given.includes(i) ? c : null)))
  const [picked, setPicked] = useState(0)
  const [flash, setFlash] = useState<{ i: number; good: boolean } | null>(null)
  const mistakes = useRef(0)
  const nb = useMemo(() => {
    const m: number[][] = p.petals.map(() => [])
    for (const [a, b] of p.touches) (m[a].push(b), m[b].push(a))
    return m
  }, [p])
  useEffect(() => onReady(), [onReady])

  const S = Math.min(size, 340)
  const cx = S / 2
  const R = S / 2 - 4
  const paths = useMemo(() => p.petals.map((pt) => petalPath(pt, cx, R)), [p, cx, R])

  const check = (next: (number | null)[]) => {
    if (next.every((c, i) => c === p.answer[i])) onFinish({ solved: true, mistakes: mistakes.current })
  }

  // Each hint puts one petal right (a wrong one first, if any).
  useEffect(() => {
    if (!hints) return
    setCol((cur) => {
      const i = cur.findIndex((c, k) => c !== null && c !== p.answer[k])
      const j = i >= 0 ? i : cur.findIndex((c) => c === null)
      if (j < 0) return cur
      const next = cur.slice()
      next[j] = p.answer[j]
      setFlash({ i: j, good: true })
      setTimeout(() => setFlash(null), 500)
      setTimeout(() => check(next), 0)
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hints, p])

  const tap = (x: number, y: number) => {
    if (locked) return
    const dx = x - cx
    const dy = y - cx
    const r = Math.hypot(dx, dy) / R
    let a = Math.atan2(dx, -dy)
    if (a < 0) a += Math.PI * 2
    const i = p.petals.findIndex((pt) => r >= pt.r0 && r < pt.r1 && (pt.ring === 0 || (((a - pt.a0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) < pt.a1 - pt.a0))
    if (i < 0 || p.given.includes(i)) return
    if (col[i] === picked) {
      const next = col.slice()
      next[i] = null
      setCol(next)
      return
    }
    if (nb[i].some((j) => col[j] === picked)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      mistakes.current++
      setFlash({ i, good: false })
      setTimeout(() => setFlash(null), 450)
      return
    }
    Haptics.selectionAsync()
    const next = col.slice()
    next[i] = picked
    setCol(next)
    check(next)
  }

  const left = col.filter((c) => c === null).length
  return (
    <View style={{ width: size, alignItems: 'center', gap: 10 }}>
      <Text style={styles.moves}>{left ? `${left} petal${left > 1 ? 's' : ''} to colour` : 'Something clashes? Tap a petal again to clear it.'}</Text>
      <Pressable onPress={(e) => tap(e.nativeEvent.locationX, e.nativeEvent.locationY)}>
        <Canvas style={{ width: S, height: S }}>
          <Circle cx={cx} cy={cx} r={R + 2} color={FLOOR} />
          {p.petals.map((pt, i) => {
            const c = col[i]
            return (
              <Group key={i}>
                <Path path={paths[i]} color={c === null ? '#2A2148' : RANGOLI_COLORS[c]} />
                <Path path={paths[i]} color={c === null ? '#FFFFFF40' : '#00000033'} style="stroke" strokeWidth={1.5} />
              </Group>
            )
          })}
          {/* A small chalk dot marks the petals that came coloured. */}
          {p.given.map((i) => {
            const pt = p.petals[i]
            const a = (pt.a0 + pt.a1) / 2 - Math.PI / 2
            const rr = pt.ring === 0 ? 0 : ((pt.r0 + pt.r1) / 2) * R
            return <Circle key={`g${i}`} cx={cx + Math.cos(a) * rr} cy={cx + Math.sin(a) * rr} r={3} color={FLOOR} opacity={0.7} />
          })}
          {flash && <Path path={paths[flash.i]} color={flash.good ? colors.good : colors.bad} opacity={0.55} />}
        </Canvas>
      </Pressable>
      <Palette count={p.colors} picked={picked} onPick={setPicked} />
    </View>
  )
}

const styles = StyleSheet.create({
  floor: { backgroundColor: FLOOR, borderRadius: 18, borderWidth: 1, borderColor: colors.border },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF55' },
  blank: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  q: { color: colors.gold, fontWeight: '900' },
  axis: { position: 'absolute', backgroundColor: colors.gold, opacity: 0.35 },
  palette: { flexDirection: 'row', gap: 12 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: 'transparent' },
  swatchOn: { borderColor: '#FFFFFF', transform: [{ scale: 1.12 }] },
  moves: { color: colors.muted, fontSize: 13, fontWeight: '800' },
  small: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.panel },
  smallText: { color: colors.muted, fontSize: 14, fontWeight: '800' },
})
