// The profile's shape: one spoke per Capability, longer for higher levels.
import { Canvas, Circle, Line, Path, vec } from '@shopify/react-native-skia'
import { Text, View } from 'react-native'
import { CAPABILITIES, levelOf, type Profile } from 'src/common/core/capable'
import { CAP_STYLE, colors } from 'src/theme'

export function Radar({ profile, size }: { profile: Profile; size: number }) {
  const levels = CAPABILITIES.map((c) => levelOf(profile.xp[c]).level)
  // Scale to the best level (at least 10), so early profiles still show a shape.
  const top = Math.max(10, ...levels)
  const pad = 34
  const c = size / 2
  const R = c - pad
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / CAPABILITIES.length
  const at = (i: number, r: number) => ({ x: c + r * Math.cos(angle(i)), y: c + r * Math.sin(angle(i)) })

  /** SVG path through the given radius per spoke. */
  const poly = (radii: number[]) => radii.map((r, i) => `${i ? 'L' : 'M'} ${at(i, r).x} ${at(i, r).y}`).join(' ') + ' Z'
  const shape = poly(levels.map((l) => R * Math.max(0.08, l / top)))
  const ring = (f: number) => poly(CAPABILITIES.map(() => R * f))

  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={{ width: size, height: size }}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <Path key={f} path={ring(f)} style="stroke" strokeWidth={1} color={colors.border} />
        ))}
        {CAPABILITIES.map((_, i) => {
          const p = at(i, R)
          return <Line key={i} p1={vec(c, c)} p2={vec(p.x, p.y)} color={colors.border} strokeWidth={1} />
        })}
        <Path path={shape} color="#7C6CFF55" />
        <Path path={shape} style="stroke" strokeWidth={2.5} color="#B4AAFF" />
        {levels.map((l, i) => {
          const p = at(i, R * Math.max(0.08, l / top))
          return <Circle key={i} cx={p.x} cy={p.y} r={5} color={CAP_STYLE[CAPABILITIES[i]].color} />
        })}
      </Canvas>
      {CAPABILITIES.map((cap, i) => {
        const p = at(i, R + 18)
        return (
          <View key={cap} style={{ position: 'absolute', left: p.x - 30, top: p.y - 16, width: 60, alignItems: 'center' }}>
            <Text style={{ fontSize: 16 }}>{CAP_STYLE[cap].emoji}</Text>
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '800' }}>Lv {levels[i]}</Text>
          </View>
        )
      })}
    </View>
  )
}
