import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { colors } from 'src/theme'

export function Button({
  label,
  onPress,
  tone = 'primary',
  disabled,
  style,
  small,
}: {
  label: string
  onPress: () => void
  tone?: 'primary' | 'plain' | 'good' | 'quiet'
  disabled?: boolean
  style?: ViewStyle
  small?: boolean
}) {
  const bg = tone === 'primary' ? colors.waterDeep : tone === 'good' ? colors.good : tone === 'quiet' ? 'transparent' : colors.panel
  const fg = tone === 'plain' || tone === 'quiet' ? colors.text : '#FFFFFF'
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        small && { paddingVertical: 8, paddingHorizontal: 12 },
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        tone === 'plain' && { borderWidth: 1.5, borderColor: colors.border },
        style,
      ]}
    >
      <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: fg }]}>{label}</Text>
    </Pressable>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export const Stars = ({ n, size = 16, of = 3 }: { n: number; size?: number; of?: number }) => (
  <Text style={{ fontSize: size, letterSpacing: 1 }}>
    {Array.from({ length: of }, (_, i) => (i < n ? '⭐' : '☆')).join('')}
  </Text>
)

const styles = StyleSheet.create({
  button: { borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', shadowColor: '#0B2A44', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  buttonText: { fontSize: 18, fontWeight: '900' },
  card: { backgroundColor: colors.panel, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.border },
})
