import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { Level } from 'src/common/core/capital'
import { colors } from 'src/theme'

interface ButtonProps {
  label: string
  sub?: string
  onPress: () => void
  color?: string
  disabled?: boolean
  style?: ViewStyle
  big?: boolean
}

/** Dark text on light buttons, light text on dark ones. */
function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
  return lum > 140 ? colors.bg : colors.text
}

export function Button({ label, sub, onPress, color = colors.gold, disabled, style, big }: ButtonProps) {
  const fg = textOn(color)
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: color, opacity: disabled ? 0.35 : pressed ? 0.8 : 1, paddingVertical: big ? 18 : 12 },
        pressed && { transform: [{ scale: 0.97 }] },
        style,
      ]}
    >
      <Text style={[styles.buttonLabel, { color: fg }, big && { fontSize: 20 }]}>{label}</Text>
      {sub ? <Text style={[styles.buttonSub, { color: fg }]}>{sub}</Text> : null}
    </Pressable>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>
}

/** ●●○ style meter for growth / risk. */
export function Pips({ level, color, label }: { level: Level; color: string; label: string }) {
  return (
    <View style={styles.pipsRow}>
      <Text style={styles.pipsLabel}>{label}</Text>
      {[1, 2, 3].map((i) => (
        <View key={i} style={[styles.pip, { backgroundColor: i <= level ? color : colors.border }]} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  button: { borderRadius: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { color: colors.bg, fontSize: 16, fontWeight: '800' },
  buttonSub: { color: colors.bg, fontSize: 12, fontWeight: '600', opacity: 0.75, marginTop: 2 },
  card: { backgroundColor: colors.panel, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border },
  pipsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pipsLabel: { color: colors.muted, fontSize: 12, width: 48 },
  pip: { width: 10, height: 10, borderRadius: 5 },
})
