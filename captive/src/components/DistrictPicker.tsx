import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { DISTRICTS, makeTiles, spiral, type DistrictDef, type TileKind } from 'src/common/core/captive'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors } from 'src/theme'

const SIZE = 92
const TILE_COLOR: Record<TileKind, string> = { street: colors.street, tram: '#3E8E7E', hideout: '#7A5A9E', fog: '#8A93A8' }

/** A tiny map of the district's streets (one sample; real matches vary by seed). */
export function DistrictPreview({ district, size = SIZE }: { district: DistrictDef; size?: number }) {
  const tiles = useMemo(() => makeTiles(7, district), [district])
  const cells = useMemo(() => spiral(district.size), [district])
  const cell = size / district.size
  return (
    <View style={{ width: size, height: size }}>
      {cells.map(([c, r], i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: c * cell + 1,
            top: r * cell + 1,
            width: cell - 2,
            height: cell - 2,
            borderRadius: 3,
            backgroundColor: i === tiles.length ? colors.gold : TILE_COLOR[tiles[i].kind],
          }}
        />
      ))}
    </View>
  )
}

/** Choose the district for new matches. Saved as a preference; "Surprise me" picks one each time. */
export function DistrictPicker() {
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => {
    loadPrefs().then((p) => setPick(p.district ?? 'random'))
  }, [])
  const choose = (id: string) => {
    Haptics.selectionAsync()
    setPick(id)
    savePrefs({ district: id })
  }
  const chosen = DISTRICTS.find((d) => d.id === pick)
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        District · <Text style={{ color: colors.text }}>{chosen ? `${chosen.emoji} ${chosen.name}` : '🎲 Surprise me'}</Text>
      </Text>
      <Text style={styles.blurb}>{chosen ? chosen.blurb : 'A different district each match'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable onPress={() => choose('random')} style={[styles.option, pick === 'random' && styles.on]}>
          <View style={styles.random}>
            <Text style={{ fontSize: 38 }}>🎲</Text>
          </View>
          <Text style={styles.name}>Surprise me</Text>
        </Pressable>
        {DISTRICTS.map((d) => (
          <Pressable key={d.id} onPress={() => choose(d.id)} style={[styles.option, pick === d.id && styles.on]}>
            <DistrictPreview district={d} />
            <Text style={styles.name} numberOfLines={1}>
              {d.emoji} {d.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.legend}>
        <Text style={{ color: TILE_COLOR.tram }}>■</Text> tram <Text style={{ color: TILE_COLOR.hideout }}>■</Text> hideout{' '}
        <Text style={{ color: TILE_COLOR.fog }}>■</Text> fog <Text style={{ color: colors.gold }}>■</Text> the Lamp
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  blurb: { color: colors.muted, fontSize: 13 },
  row: { gap: 10, paddingVertical: 6 },
  option: { padding: 6, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', width: SIZE + 16 },
  on: { borderColor: colors.gold, backgroundColor: colors.panel },
  random: { width: SIZE, height: SIZE, borderRadius: 14, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 12, fontWeight: '800', marginTop: 4 },
  legend: { color: colors.muted, fontSize: 11 },
})
