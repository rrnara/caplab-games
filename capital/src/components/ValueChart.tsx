import { Canvas, DashPathEffect, Line, Path, vec } from '@shopify/react-native-skia'
import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, money } from 'src/theme'

export interface Projection {
  low: number
  mid: number
  high: number
}

interface Props {
  /** Values so far (purchase, then one per lap). The last point is "now". */
  history: number[]
  /** One entry per future lap. */
  projection?: Projection[]
  /** Dotted reference line, e.g. the list price. */
  baseline?: number
  width: number
  height: number
  color: string
  /** Hide labels for a sparkline. */
  compact?: boolean
}

/** Value over laps: solid line for what happened, shaded band + dashed median for what might. */
export function ValueChart({ history, projection = [], baseline, width, height, color, compact }: Props) {
  const geo = useMemo(() => {
    const all = [...history, ...projection.flatMap((p) => [p.low, p.high]), ...(baseline ? [baseline] : [])]
    const min = Math.min(...all) * 0.95
    const max = Math.max(...all) * 1.05
    const n = history.length + projection.length
    const padX = compact ? 2 : 8
    const x = (i: number) => padX + (i / Math.max(1, n - 1)) * (width - padX * 2)
    const y = (v: number) => height - 4 - ((v - min) / (max - min || 1)) * (height - 8)

    // SVG path strings: Skia accepts them directly.
    const line = (vals: number[], start: number) =>
      vals.map((v, i) => `${i ? 'L' : 'M'} ${x(start + i)} ${y(v)}`).join(' ')
    const now = history.length - 1
    const past = line(history, 0)
    const future = projection.length ? line([history[now], ...projection.map((p) => p.mid)], now) : null
    let band: string | null = null
    if (projection.length) {
      const top = projection.map((p, i) => `L ${x(now + 1 + i)} ${y(p.high)}`)
      const bottom = projection.map((p, i) => `L ${x(now + 1 + i)} ${y(p.low)}`).reverse()
      band = [`M ${x(now)} ${y(history[now])}`, ...top, ...bottom, 'Z'].join(' ')
    }
    return { past, future, band, baseY: baseline ? y(baseline) : null, nowX: x(now) }
  }, [history, projection, baseline, width, height, compact])

  const last = projection.at(-1)
  return (
    <View>
      <Canvas style={{ width, height }}>
        {geo.baseY !== null ? (
          <Line p1={vec(0, geo.baseY)} p2={vec(width, geo.baseY)} color={colors.border} strokeWidth={1}>
            <DashPathEffect intervals={[3, 4]} />
          </Line>
        ) : null}
        {geo.band ? <Path path={geo.band} color={color} opacity={0.18} /> : null}
        {geo.future ? (
          <Path path={geo.future} style="stroke" strokeWidth={2} color={color} opacity={0.8}>
            <DashPathEffect intervals={[6, 5]} />
          </Path>
        ) : null}
        <Path path={geo.past} style="stroke" strokeWidth={compact ? 2 : 3} color={color} strokeJoin="round" strokeCap="round" />
      </Canvas>
      {!compact && last ? (
        <View style={styles.legend}>
          <Text style={styles.label}>Now {money(history.at(-1)!)}</Text>
          <Text style={styles.label}>
            In {projection.length} {projection.length === 1 ? 'lap' : 'laps'}: {money(last.low)} – {money(last.high)}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
})
