import { memo, useEffect, useMemo, useRef } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import { dangerAt, spiral, TILE_INFO, TOKENS, type GameState, type MoveOption } from 'src/common/core/captive'
import { colors, tokenColor } from 'src/theme'

const STEP_MS = 85

interface Props {
  game: GameState
  width: number
  /** The viewer's own fugitive, marked with a star (null: show no secrets). */
  mine: number | null
  /** Tokens that can be pushed now, with where they'd land. */
  options?: MoveOption[]
  selected: number | null
  onPick: (token: number) => void
}

/** Mix two #rrggbb colours. */
function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t)
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`
}

const spirals = new Map<number, [number, number][]>()
const cellsFor = (size: number) => {
  let c = spirals.get(size)
  if (!c) spirals.set(size, (c = spiral(size)))
  return c
}

export function Board({ game, width, mine, options, selected, onPick }: Props) {
  const CELLS = cellsFor(game.size)
  const cell = width / game.size
  const L = game.tiles.length
  const center = (i: number) => {
    const [c, r] = CELLS[Math.min(i, L)]
    return { x: c * cell + cell / 2, y: r * cell + cell / 2 }
  }
  const heat = useMemo(() => game.tiles.map((_, i) => dangerAt(game.tiles, i)), [game.tiles])
  const chosen = options?.find((o) => o.token === selected)
  // The selected token's route, lit up square by square.
  const route = new Set<number>()
  if (chosen) {
    const from = game.tokens[chosen.token].pos
    for (let i = from + 1; i <= Math.min(chosen.land, L); i++) route.add(i)
    route.add(Math.min(chosen.to, L))
  }

  // Stacked tokens share a square: nudge them apart.
  const stackIndex: Record<number, number> = {}
  const stackCount: Record<number, number> = {}
  for (const t of game.tokens) if (!t.out) stackCount[t.pos] = (stackCount[t.pos] ?? 0) + 1
  const last = game.history.at(-1)
  const moverSteps = last ? Math.max(0, last.to - (last.before[last.token] ?? 0)) : 0

  return (
    <View style={{ width, height: width }}>
      {game.tiles.map((t, i) => {
        const { x, y } = center(i)
        const fill = mix(colors.street, '#7A5518', Math.min(1, heat[i] * 1.4))
        const lit = route.has(i)
        return (
          <View
            key={i}
            style={[
              styles.cell,
              { left: x - cell / 2 + 1.5, top: y - cell / 2 + 1.5, width: cell - 3, height: cell - 3, backgroundColor: fill },
              lit && { borderColor: chosen ? tokenColor(chosen.token) : colors.gold, borderWidth: 2 },
            ]}
          >
            <Text style={styles.steps}>{L - i}</Text>
            {t.kind !== 'street' ? (
              <>
                <Text style={{ fontSize: cell * 0.36 }}>{TILE_INFO[t.kind].emoji}</Text>
                <Text style={styles.jump}>{t.kind === 'tram' ? `+${t.jump}` : t.kind === 'hideout' ? `−${t.jump}` : `±${t.jump}`}</Text>
              </>
            ) : null}
          </View>
        )
      })}
      <Lamp x={center(L).x} y={center(L).y} size={cell} hot={!!chosen && chosen.catchChance > 0} />
      {options?.map((o) => {
        if (o.token === selected || o.catchChance === 1) return null
        const { x, y } = center(Math.min(o.tile === 'fog' ? o.land : o.to, L - 1))
        return <View key={`g${o.token}`} pointerEvents="none" style={[styles.ghost, { left: x - cell * 0.18, top: y + cell * 0.12, width: cell * 0.36, height: cell * 0.2, backgroundColor: tokenColor(o.token) }]} />
      })}
      {game.tokens.map((t) => {
        if (t.out && !(last?.caught && last.token === t.id)) return null
        const k = stackIndex[t.pos] ?? 0
        stackIndex[t.pos] = k + 1
        const n = stackCount[t.pos] ?? 1
        const off = n > 1 ? (k - (n - 1) / 2) * cell * 0.22 : 0
        return (
          <TokenPiece
            key={t.id}
            id={t.id}
            pos={t.pos}
            out={t.out}
            game={game}
            cell={cell}
            offset={off}
            mine={mine === t.id}
            selectable={!!options?.some((o) => o.token === t.id)}
            selected={selected === t.id}
            delay={last?.bumped === t.id ? moverSteps * STEP_MS : 0}
            onPick={onPick}
          />
        )
      })}
    </View>
  )
}

const Lamp = memo(function Lamp({ x, y, size, hot }: { x: number; y: number; size: number; hot: boolean }) {
  const pulse = useSharedValue(0)
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), -1, true)
  }, [pulse])
  const glow = useAnimatedStyle(() => ({ opacity: 0.18 + pulse.value * 0.22, transform: [{ scale: 1 + pulse.value * 0.15 }] }))
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.glow, { left: x - size * 0.7, top: y - size * 0.7, width: size * 1.4, height: size * 1.4, borderRadius: size }, hot && { backgroundColor: colors.bad }, glow]} />
      <View style={[styles.lamp, { left: x - size / 2 + 2, top: y - size / 2 + 2, width: size - 4, height: size - 4 }]}>
        <Text style={{ fontSize: size * 0.5 }}>🏮</Text>
      </View>
    </>
  )
})

function TokenPiece(props: {
  id: number
  pos: number
  out: boolean
  game: GameState
  cell: number
  offset: number
  mine: boolean
  selectable: boolean
  selected: boolean
  delay: number
  onPick: (id: number) => void
}) {
  const { id, pos, out, game, cell, offset, mine, selectable, selected, delay, onPick } = props
  const L = game.tiles.length
  const CELLS = cellsFor(game.size)
  const pt = (i: number) => {
    const [c, r] = CELLS[Math.min(i, L)]
    return { x: c * cell + cell / 2 + offset, y: r * cell + cell / 2 }
  }
  const start = pt(pos)
  const x = useSharedValue(start.x)
  const y = useSharedValue(start.y)
  const fade = useSharedValue(1)
  const lift = useSharedValue(1)
  const prev = useRef(pos)

  useEffect(() => {
    const from = prev.current
    prev.current = pos
    const to = pt(pos)
    if (pos > from && pos - from <= 24) {
      // Walk forward square by square (a tram ride keeps walking).
      const steps = Array.from({ length: pos - from }, (_, k) => pt(from + k + 1))
      x.value = withSequence(...steps.map((p) => withTiming(p.x, { duration: STEP_MS })))
      y.value = withSequence(...steps.map((p) => withTiming(p.y, { duration: STEP_MS })))
      lift.value = withSequence(withTiming(1.25, { duration: 120 }), withDelay(steps.length * STEP_MS, withTiming(1, { duration: 160 })))
    } else {
      x.value = withDelay(delay, withTiming(to.x, { duration: 380 }))
      y.value = withDelay(delay, withTiming(to.y, { duration: 380 }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, offset, cell])

  useEffect(() => {
    fade.value = out ? withDelay(900, withTiming(0, { duration: 500 })) : 1
  }, [out, fade])

  const size = cell * 0.7
  const style = useAnimatedStyle(() => ({
    left: x.value - size / 2,
    top: y.value - size / 2,
    opacity: fade.value,
    transform: [{ scale: lift.value }],
  }))
  return (
    <Animated.View style={[styles.tokenWrap, { width: size, height: size, zIndex: selected ? 5 : 2 }, style]}>
      <Pressable onPress={() => onPick(id)} hitSlop={4} style={{ flex: 1 }}>
        <View
          style={[
            styles.token,
            { borderRadius: size / 2, borderColor: tokenColor(id), backgroundColor: '#0E1018' },
            selectable && { borderWidth: 3 },
            selected && { borderColor: colors.text, borderWidth: 3.5, shadowColor: tokenColor(id), shadowOpacity: 1, shadowRadius: 10 },
          ]}
        >
          <Text style={{ fontSize: size * 0.5 }}>{TOKENS[id].emoji}</Text>
        </View>
        {mine ? (
          <View style={styles.star}>
            <Text style={{ fontSize: size * 0.28 }}>⭐</Text>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  cell: { position: 'absolute', borderRadius: 7, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#2E3448' },
  steps: { position: 'absolute', top: 1, left: 3, color: '#8088A6', fontSize: 9, fontWeight: '700' },
  jump: { position: 'absolute', bottom: 0, right: 3, color: colors.text, fontSize: 10, fontWeight: '900' },
  glow: { position: 'absolute', backgroundColor: colors.gold },
  lamp: { position: 'absolute', borderRadius: 999, backgroundColor: '#3A2C12', borderWidth: 2, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  ghost: { position: 'absolute', borderRadius: 4, opacity: 0.85 },
  tokenWrap: { position: 'absolute' },
  token: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  star: { position: 'absolute', right: -4, top: -6 },
})
