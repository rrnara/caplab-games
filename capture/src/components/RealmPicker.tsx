import { Canvas, Path } from '@shopify/react-native-skia'
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { makeBoard, REALMS, type RealmDef } from 'src/common/core/capture'
import { boardHeight, hexCenter, hexPath, hexSize } from 'src/game/hex'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors, playerColors, TERRAIN_COLOR } from 'src/theme'

const SIZE = 92

/** A small map of the realm (one sample; real campaigns vary by seed). */
export function RealmPreview({ realm, size = SIZE }: { realm: RealmDef; size?: number }) {
  const radius = 4
  const cells = useMemo(() => makeBoard(7, radius, ['p0', 'p1', 'p2'], realm), [realm])
  const s = hexSize(radius, size)
  const h = boardHeight(radius, size)
  return (
    <Canvas style={{ width: size, height: size }}>
      {cells.map((c, i) => {
        const { x, y } = hexCenter(c.q, c.r, s, size, h)
        const color = c.terrain === 'kingdom' ? playerColors[Number(c.kingdomOf!.slice(1))] : TERRAIN_COLOR[c.terrain]
        return <Path key={i} path={hexPath(x, y + (size - h) / 2, s - 0.6)} color={color} />
      })}
    </Canvas>
  )
}

/** Choose the realm for new campaigns. Saved as a preference; "Surprise me" picks one each time. */
export function RealmPicker({ onChange }: { onChange?: (id: string) => void }) {
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => {
    loadPrefs().then((p) => setPick(p.realm ?? 'random'))
  }, [])
  const choose = (id: string) => {
    Haptics.selectionAsync()
    setPick(id)
    savePrefs({ realm: id })
    onChange?.(id)
  }
  const chosen = REALMS.find((r) => r.id === pick)
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        Realm · <Text style={{ color: colors.text }}>{chosen ? `${chosen.emoji} ${chosen.name}` : '🎲 Surprise me'}</Text>
      </Text>
      <Text style={styles.blurb}>{chosen ? chosen.blurb : 'A different realm each campaign'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable onPress={() => choose('random')} style={[styles.option, pick === 'random' && styles.on]}>
          <View style={styles.random}>
            <Text style={{ fontSize: 38 }}>🎲</Text>
          </View>
          <Text style={styles.name}>Surprise me</Text>
        </Pressable>
        {REALMS.map((r) => (
          <Pressable key={r.id} onPress={() => choose(r.id)} style={[styles.option, pick === r.id && styles.on]}>
            <RealmPreview realm={r} />
            <Text style={styles.name} numberOfLines={1}>
              {r.emoji} {r.name}
            </Text>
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
  option: { padding: 6, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', width: SIZE + 16 },
  on: { borderColor: colors.gold, backgroundColor: colors.panel },
  random: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 12, fontWeight: '800', marginTop: 4 },
})
