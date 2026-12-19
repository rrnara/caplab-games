import { StyleSheet, Text, View } from 'react-native'
import { CARDS, capitalOf, finalScore, shieldsOwned, TUNING, weaponsOf, type GameState } from 'src/common/core/capture'
import { colorOf, colors, displayName, gold } from 'src/theme'

/**
 * One chip per ruler: land (the score), capital walls, gold, and every card they own. Cards are
 * public (bought in the open), so you can work out what might be hiding in a garrison.
 */
export function PlayerBar({ game, activeId }: { game: GameState; activeId: string }) {
  return (
    <View style={styles.row}>
      {game.players.map((p) => {
        const c = colorOf(game, p.id)
        const cap = game.cells[capitalOf(game, p.id)]
        const active = p.id === activeId
        return (
          <View key={p.id} style={[styles.chip, { borderColor: active ? c : colors.border }, active && { backgroundColor: colors.panelHi }]}>
            <Text style={[styles.name, { color: c }]} numberOfLines={1}>
              {displayName(p)}
            </Text>
            <Text style={styles.score}>
              {finalScore(game, p.id)} <Text style={styles.caption}>land</Text>
            </Text>
            {cap.owner === p.id ? (
              <View style={styles.wallTrack}>
                <View
                  style={[
                    styles.wallBar,
                    { width: `${((cap.fort ?? 0) / TUNING.fortMax) * 100}%`, backgroundColor: (cap.fort ?? 0) <= 6 ? colors.bad : cap.hit ? colors.warn : colors.good },
                  ]}
                />
                <Text style={styles.wallText}>🏰 {cap.fort}</Text>
              </View>
            ) : (
              <Text style={styles.meta}>🏚️ capital fallen</Text>
            )}
            <Text style={styles.meta} numberOfLines={1}>
              {gold(p.gold)}
            </Text>
            <Text style={styles.cards} numberOfLines={1}>
              {weaponsOf(p)
                .filter((w) => CARDS[w].tier !== 'basic')
                .map((w) => CARDS[w].emoji)
                .join('')}
              {' | '}
              {shieldsOwned(game, p)
                .map((s) => CARDS[s].emoji)
                .join('') || '–'}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, backgroundColor: colors.panel, borderRadius: 12, borderWidth: 2, padding: 7, gap: 2 },
  name: { fontSize: 12, fontWeight: '900' },
  score: { color: colors.text, fontSize: 17, fontWeight: '900' },
  caption: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 11 },
  cards: { fontSize: 11 },
  wallTrack: { height: 14, borderRadius: 7, backgroundColor: colors.border, overflow: 'hidden', justifyContent: 'center' },
  wallBar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  wallText: { color: colors.text, fontSize: 10, fontWeight: '900', paddingLeft: 5 },
})
