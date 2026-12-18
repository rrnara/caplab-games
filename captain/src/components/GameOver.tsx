import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { netWorth, playerById, type GameState } from 'src/common/core/captain'
import type { Stats } from 'src/game/storage'
import { colorOf, colors, displayName, gold } from 'src/theme'
import { Button, Card } from './ui'

export function GameOver({ game, stats, onAgain, onHome }: { game: GameState; stats: Stats | null; onAgain: () => void; onHome: () => void }) {
  const ph = game.phase
  if (ph.kind !== 'gameOver') return null
  const winner = ph.winnerId ? playerById(game, ph.winnerId) : null
  const ranked = [...game.players].sort((a, b) => netWorth(game, b) - netWorth(game, a))
  const human = game.players.find((p) => !p.persona)
  const won = !!winner && !winner.persona
  return (
    <Animated.View entering={FadeInDown.springify()} style={{ gap: 10 }}>
      <Card style={{ borderColor: won ? colors.gold : colors.border, borderWidth: 2 }}>
        <Text style={styles.big}>{won ? '🏆 You rule the trade winds!' : `🏁 ${winner ? displayName(winner) : 'Nobody'} wins`}</Text>
        <Text style={styles.hint}>{ph.reason === 'admiral' ? `First to ${gold(game.settings.admiralGold ?? 0)}: Admiral of the Fleet.` : 'The voyage is over. Richest fleet wins.'}</Text>
        {ranked.map((p, i) => (
          <View key={p.id} style={styles.rank}>
            <Text style={[styles.rankName, { color: colorOf(game, p.id) }]}>
              {i + 1}. {displayName(p)}
            </Text>
            <Text style={styles.rankWorth}>{gold(netWorth(game, p))}</Text>
          </View>
        ))}
      </Card>
      {human ? (
        <Card>
          <Text style={styles.section}>Your voyage</Text>
          <Text style={styles.stat}>📦 Deliveries: {human.stats.delivered}</Text>
          <Text style={styles.stat}>⚔️ Raids won: {human.stats.raidsWon} · lost: {human.stats.raidsLost}</Text>
          <Text style={styles.stat}>🏴‍☠️ Plunder: {gold(human.stats.plunder)}</Text>
          <Text style={styles.stat}>
            🌟 Puzzle crits: {human.stats.crits}/{human.stats.puzzles}
          </Text>
          {stats ? <Text style={[styles.hint, { marginTop: 6 }]}>Career: {stats.wins}/{stats.played} wins · best fleet {gold(stats.bestWorth)}</Text> : null}
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} label="Sail again" onPress={onAgain} />
        <Button style={{ flex: 1 }} label="Home" color={colors.panelHi} onPress={onHome} />
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  big: { color: colors.text, fontSize: 22, fontWeight: '900' },
  hint: { color: colors.muted, fontSize: 13, marginTop: 2, marginBottom: 8 },
  rank: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  rankName: { fontSize: 16, fontWeight: '800' },
  rankWorth: { color: colors.text, fontSize: 16, fontWeight: '800' },
  section: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4 },
  stat: { color: colors.text, fontSize: 14, marginTop: 2 },
})
