import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { finalScore, playerById, ranking, type GameState } from 'src/common/core/capture'
import type { Stats } from 'src/game/storage'
import { colorOf, colors, displayName, gold } from 'src/theme'
import { Button, Card } from './ui'

const REASON = {
  kingdoms: 'Two capitals held: the realm is theirs.',
  land: 'Their realm reached the land target.',
  rounds: 'The campaign is over. Most land (averaged over the last round) wins.',
}

export function GameOver({ game, stats, onAgain, onHome }: { game: GameState; stats: Stats | null; onAgain: () => void; onHome: () => void }) {
  const ph = game.phase
  if (ph.kind !== 'gameOver') return null
  const winner = ph.winnerId ? playerById(game, ph.winnerId) : null
  const human = game.players.find((p) => !p.persona)
  const won = !!winner && !winner.persona
  return (
    <Animated.View entering={FadeInDown.springify()} style={{ gap: 10 }}>
      <Card style={{ borderColor: won ? colors.gold : colors.border, borderWidth: 2 }}>
        <Text style={styles.big}>{won ? `👑 ${winner.name === 'You' ? 'You rule' : `${winner.name} rules`} the realm!` : `🏁 ${winner ? displayName(winner) : 'Nobody'} wins`}</Text>
        <Text style={styles.hint}>{REASON[ph.reason]}</Text>
        {ranking(game).map((p, i) => (
          <View key={p.id} style={styles.rank}>
            <Text style={[styles.rankName, { color: colorOf(game, p.id) }]}>
              {i + 1}. {displayName(p)}
            </Text>
            <Text style={styles.rankScore}>
              {finalScore(game, p.id)} land · {gold(p.gold)}
            </Text>
          </View>
        ))}
      </Card>
      {human ? (
        <Card>
          <Text style={styles.section}>Your campaign</Text>
          <Text style={styles.stat}>🚩 Claimed {human.stats.claimed} · ⚔️ conquered {human.stats.conquered} · 🏴 raids {human.stats.raids}</Text>
          <Text style={styles.stat}>🐉 Perils cleared {human.stats.perils} · 👑 capitals taken {human.stats.kingdoms}</Text>
          <Text style={styles.stat}>
            💰 Plunder {gold(human.stats.plunder)} · 🌟 crits {human.stats.crits}/{human.stats.puzzles}
          </Text>
          {stats ? <Text style={[styles.hint, { marginTop: 6 }]}>Career: {stats.wins}/{stats.played} wins · best realm {stats.bestLand} land</Text> : null}
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} label="New campaign" onPress={onAgain} />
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
  rankScore: { color: colors.text, fontSize: 15, fontWeight: '800' },
  section: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4 },
  stat: { color: colors.text, fontSize: 14, marginTop: 2 },
})
