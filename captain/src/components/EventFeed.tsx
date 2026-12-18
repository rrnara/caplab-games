import { StyleSheet, Text, View } from 'react-native'
import type { GameEvent, GameState } from 'src/common/core/captain'
import { colorOf, colors } from 'src/theme'

/** Latest log lines, newest first, colour-coded by captain. */
export function EventFeed({ game, limit = 14 }: { game: GameState; limit?: number }) {
  const events = game.events.filter((e) => e.kind !== 'roll' && e.kind !== 'course').slice(-limit).reverse()
  if (!events.length) return null
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Ship's log</Text>
      {events.map((e: GameEvent, i) => (
        <View key={`${game.events.length}-${i}`} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: colorOf(game, e.playerId) }]} />
          <Text style={[styles.text, e.big && styles.big]}>
            {e.emoji} {e.text}
          </Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.panel, borderRadius: 16, padding: 12, gap: 6, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  text: { color: colors.text, fontSize: 13, flex: 1 },
  big: { fontWeight: '800' },
})
