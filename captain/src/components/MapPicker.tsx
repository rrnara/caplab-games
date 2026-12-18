import { Canvas, Circle, Path, RoundedRect } from '@shopify/react-native-skia'
import * as Haptics from 'expo-haptics'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { MAPS, type MapDef } from 'src/common/core/captain'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors } from 'src/theme'

const W = 104
const H = 108

/** A small sketch of a chart: islands and routes, rough waters in orange. */
export function MapPreview({ map, w = W, h = H }: { map: MapDef; w?: number; h?: number }) {
  const pad = 10
  const pt = (id: string) => {
    const p = map.ports.find((x) => x.id === id)!
    return { x: pad + p.x * (w - 2 * pad), y: pad + p.y * (h - 2 * pad) }
  }
  return (
    <Canvas style={{ width: w, height: h }}>
      <RoundedRect x={0} y={0} width={w} height={h} r={10} color={colors.sea} />
      {map.routes.map(([a, b, rough, bend]) => {
        const A = pt(a)
        const B = pt(b)
        const c = { x: (A.x + B.x) / 2 - (B.y - A.y) * bend * 2, y: (A.y + B.y) / 2 + (B.x - A.x) * bend * 2 }
        return (
          <Path
            key={`${a}-${b}`}
            path={`M ${A.x} ${A.y} Q ${c.x} ${c.y} ${B.x} ${B.y}`}
            style="stroke"
            strokeWidth={1.6}
            color={rough ? colors.rough : '#CFE9F7'}
            opacity={0.8}
          />
        )
      })}
      {map.ports.map((p) => {
        const { x, y } = pt(p.id)
        return <Circle key={p.id} cx={x} cy={y} r={4.5} color={colors.sand} />
      })}
    </Canvas>
  )
}

/** Choose the chart for new voyages. Saved as a preference. */
export function MapPicker() {
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => {
    loadPrefs().then((p) => setPick(p.map))
  }, [])
  const choose = (id: string) => {
    Haptics.selectionAsync()
    setPick(id)
    savePrefs({ map: id })
  }
  const chosen = MAPS.find((m) => m.id === pick)

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        Sea chart · <Text style={{ color: colors.text }}>{chosen ? `${chosen.emoji} ${chosen.name}` : '🎲 Surprise me'}</Text>
      </Text>
      <Text style={styles.blurb}>{chosen ? chosen.blurb : 'A different chart each voyage'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable onPress={() => choose('random')} style={[styles.option, pick === 'random' && styles.on]}>
          <View style={[styles.random, { width: W, height: H }]}>
            <Text style={{ fontSize: 40 }}>🎲</Text>
          </View>
          <Text style={styles.name}>Surprise me</Text>
        </Pressable>
        {MAPS.map((m) => (
          <Pressable key={m.id} onPress={() => choose(m.id)} style={[styles.option, pick === m.id && styles.on]}>
            <MapPreview map={m} />
            <Text style={styles.name} numberOfLines={1}>
              {m.name}
            </Text>
            <Text style={styles.ports}>{m.ports.length} ports</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  blurb: { color: colors.muted, fontSize: 13 },
  row: { gap: 10, paddingVertical: 6 },
  option: { padding: 5, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', width: W + 14 },
  on: { borderColor: colors.gold, backgroundColor: colors.panel },
  random: { borderRadius: 10, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 12, fontWeight: '800', marginTop: 4 },
  ports: { color: colors.muted, fontSize: 11 },
})
