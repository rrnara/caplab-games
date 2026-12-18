import { Canvas, Circle, Path } from '@shopify/react-native-skia'
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { BOARDS, buildBoard, DEFAULT_SETTINGS, type BoardDef } from 'src/common/core/capital'
import { createRng } from 'src/common/core/rng'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors, squareStyle } from 'src/theme'

const SIZE = 92

/** A small ring in the board's square colours (one sample shuffle; real games vary by seed). */
export function BoardPreview({ board, size = SIZE }: { board: BoardDef; size?: number }) {
  const ring = useMemo(() => buildBoard({ ...DEFAULT_SETTINGS, ...board.settings }, createRng(11)), [board])
  const c = size / 2
  const r = size / 2 - 9
  const step = (2 * Math.PI) / ring.length
  return (
    <Canvas style={{ width: size, height: size }}>
      <Circle cx={c} cy={c} r={size / 2} color={colors.panel} />
      {ring.map((kind, i) => {
        const a0 = -Math.PI / 2 + (i - 0.5) * step + 0.03
        const a1 = a0 + step - 0.06
        const path = `M ${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}`
        return <Path key={i} path={path} style="stroke" strokeWidth={12} color={squareStyle[kind].color} />
      })}
    </Canvas>
  )
}

/** Choose the board layout for new games. Saved as a preference. */
export function BoardPicker() {
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => {
    loadPrefs().then((p) => setPick(p.boardLayout))
  }, [])
  const choose = async (id: string) => {
    Haptics.selectionAsync()
    setPick(id)
    savePrefs({ ...(await loadPrefs()), boardLayout: id })
  }
  const chosen = BOARDS.find((b) => b.id === pick)

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>
        Board · <Text style={{ color: colors.text }}>{chosen ? `${chosen.emoji} ${chosen.name}` : '🎲 Surprise me'}</Text>
      </Text>
      <Text style={styles.blurb}>{chosen ? chosen.blurb : 'A different board each game'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable onPress={() => choose('random')} style={[styles.option, pick === 'random' && styles.on]}>
          <View style={styles.random}>
            <Text style={{ fontSize: 38 }}>🎲</Text>
          </View>
          <Text style={styles.name}>Surprise me</Text>
        </Pressable>
        {BOARDS.map((b) => (
          <Pressable key={b.id} onPress={() => choose(b.id)} style={[styles.option, pick === b.id && styles.on]}>
            <BoardPreview board={b} />
            <Text style={styles.name} numberOfLines={1}>
              {b.name}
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
