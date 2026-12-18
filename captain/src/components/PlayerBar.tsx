import { StyleSheet, Text, View } from 'react-native'
import { netWorth, type GameState } from 'src/common/core/captain'
import { colorOf, colors, displayName, gold } from 'src/theme'

/** One chip per captain: fleet value (the score), hull, gold in hand and cargo at a glance. */
export function PlayerBar({ game, activeId }: { game: GameState; activeId: string }) {
  return (
    <View style={styles.row}>
      {game.players.map((p) => {
        const c = colorOf(game, p.id)
        const hull = p.ship.hull / p.ship.hullMax
        const active = p.id === activeId
        return (
          <View key={p.id} style={[styles.chip, { borderColor: active ? c : colors.border }, active && { backgroundColor: colors.panelHi }]}>
            <Text style={[styles.name, { color: c }]} numberOfLines={1}>
              {displayName(p)}
            </Text>
            <Text style={styles.worth}>
              {gold(netWorth(game, p))} <Text style={styles.caption}>value</Text>
            </Text>
            <View style={styles.hullTrack}>
              <View style={[styles.hullBar, { width: `${hull * 100}%`, backgroundColor: hull > 0.5 ? colors.good : hull > 0.25 ? colors.warn : colors.bad }]} />
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              💰{gold(p.gold)} {p.cargo.map((x) => x.emoji).join('') || '📦–'}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, backgroundColor: colors.panel, borderRadius: 12, borderWidth: 2, padding: 8, gap: 3 },
  name: { fontSize: 13, fontWeight: '900' },
  worth: { color: colors.text, fontSize: 16, fontWeight: '900' },
  hullTrack: { height: 5, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  hullBar: { height: 5 },
  meta: { color: colors.muted, fontSize: 11 },
  caption: { color: colors.muted, fontSize: 11, fontWeight: '700' },
})
