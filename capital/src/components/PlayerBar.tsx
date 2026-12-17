import { Pressable, StyleSheet, Text, View } from 'react-native'
import { netWorth, stakesOf, type GameState } from 'src/common/core/capital'
import { colors, displayName, money, playerColors } from 'src/theme'

/** Tap a chip to see that player's companies, stakes and contracts. */
export function PlayerBar({ game, onSelect }: { game: GameState; onSelect: (playerId: string) => void }) {
  const over = game.phase.kind === 'gameOver'
  return (
    <View style={styles.row}>
      {game.players.map((p, i) => {
        const active = !over && i === game.current
        return (
          <Pressable
            key={p.id}
            onPress={() => onSelect(p.id)}
            style={({ pressed }) => [
              styles.chip,
              active && { borderColor: playerColors[i], backgroundColor: colors.panelHi },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.head}>
              <View style={[styles.dot, { backgroundColor: playerColors[i] }]} />
              <Text style={[styles.name, !p.persona && { color: colors.gold }]} numberOfLines={1}>
                {displayName(p)}
              </Text>
            </View>
            <Text style={styles.worth}>{money(netWorth(game, p))}</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {p.status === 'bankrupt'
                ? 'Bankrupt'
                : p.status === 'finished'
                  ? 'Finished'
                  : `${money(p.cash)} cash · lap ${Math.min(p.laps + 1, game.settings.lapCap)}`}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              💼{p.holdings.length + stakesOf(game, p).length} 📜{p.contracts.length}
              {p.debt ? ` 🏦${money(p.debt)}` : ''}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  chip: {
    flex: 1,
    backgroundColor: colors.panel,
    borderRadius: 12,
    padding: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { color: colors.text, fontWeight: '700', fontSize: 13, flexShrink: 1 },
  worth: { color: colors.text, fontWeight: '800', fontSize: 16, marginTop: 3, fontVariant: ['tabular-nums'] },
  sub: { color: colors.muted, fontSize: 10, marginTop: 1 },
})
