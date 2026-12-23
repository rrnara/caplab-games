import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Canvas, Group, useClock } from '@shopify/react-native-skia'
import type { SpeciesId } from 'src/common/core/capybara'
import { colors } from 'src/theme'
import { Capybara } from './Critters'
import { Accessory, Guest } from './Guests'
import { AdSlot } from 'src/common/ui/AdSlot'

/** A full page with a title and a close button back to the pond. */
export function Page({ title, emoji, children, scroll = true }: { title: string; emoji: string; children: ReactNode; scroll?: boolean }) {
  const insets = useSafeAreaInsets()
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))
  return (
    <View style={{ flex: 1, backgroundColor: colors.page, paddingTop: insets.top }}>
      <AdSlot app="capybara" />
      <View style={styles.header}>
        <Text style={styles.title}>
          {emoji} {title}
        </Text>
        <Pressable onPress={close} hitSlop={12} style={styles.close}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 12 }}>{children}</ScrollView>
      ) : (
        <View style={{ flex: 1, paddingBottom: insets.bottom }}>{children}</View>
      )}
    </View>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function Section({ children }: { children: ReactNode }) {
  return <Text style={styles.section}>{children}</Text>
}

export function Button({
  label,
  onPress,
  color = colors.accent,
  disabled,
  small,
  style,
}: {
  label: string
  onPress: () => void
  color?: string
  disabled?: boolean
  small?: boolean
  style?: ViewStyle
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: color, opacity: disabled ? 0.4 : pressed ? 0.85 : 1, paddingVertical: small ? 8 : 12, paddingHorizontal: small ? 12 : 16 },
        pressed && { transform: [{ scale: 0.97 }] },
        style,
      ]}
    >
      <Text style={[styles.buttonText, small && { fontSize: 14 }]}>{label}</Text>
    </Pressable>
  )
}

export function Chip({ label, on, onPress, tint }: { label: string; on?: boolean; onPress?: () => void; tint?: string }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.chip, on && styles.chipOn, tint ? { borderColor: tint } : null]}>
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  )
}

/** A small live drawing of an animal, for cards and the almanac. */
export function Portrait({ species, accessory, size = 72, sleepy }: { species: SpeciesId; accessory?: string; size?: number; sleepy?: boolean }) {
  const clock = useClock()
  const capy = species === 'capybara'
  // Capybaras span about x -86…130, y -130…0; guests vary in height.
  const h = PORTRAIT_HEIGHT[species] ?? 40
  const k = capy ? (size * 0.74) / 216 : (size * 0.58) / h
  const tx = capy ? size / 2 - 22 * k : size / 2
  const ty = capy ? size / 2 + 64 * k : size / 2 + (h / 2) * k
  return (
    <View style={[styles.portrait, { width: size, height: size, borderRadius: size / 2 }]}>
      <Canvas style={{ width: size, height: size }}>
        <Group transform={[{ translateX: tx }, { translateY: ty }, { scale: k }]}>
          {capy ? (
            <Capybara clock={clock} sleepy={sleepy} head={accessory ? <Accessory kind={accessory} /> : undefined} />
          ) : (
            <Guest species={species} clock={clock} />
          )}
        </Group>
      </Canvas>
    </View>
  )
}

/** Rough drawn height of each guest, so portraits fill their circle. */
const PORTRAIT_HEIGHT: Partial<Record<SpeciesId, number>> = {
  duckling: 24,
  turtle: 22,
  frog: 22,
  koi: 16,
  butterfly: 30,
  egret: 48,
  rabbit: 52,
  capuchin: 46,
  snowmonkey: 46,
  cat: 30,
  kingfisher: 26,
  caracara: 32,
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 10 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 16, fontWeight: '800', color: colors.text },
  card: { backgroundColor: colors.panel, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 8 },
  section: { fontSize: 13, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 8 },
  button: { borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: 'white', fontWeight: '800', fontSize: 16 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.panelHi, borderWidth: 2, borderColor: 'transparent' },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.panel },
  chipText: { fontSize: 14, fontWeight: '700', color: colors.text },
  portrait: { backgroundColor: '#DDEFE6', overflow: 'hidden' },
})

export const text = StyleSheet.create({
  h: { fontSize: 18, fontWeight: '800', color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  small: { fontSize: 13, color: colors.muted, lineHeight: 18 },
})
