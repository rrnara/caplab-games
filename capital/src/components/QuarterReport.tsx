import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SECTORS, verdictFor, VERDICTS, type GameEvent, type GameState } from 'src/common/core/capital'
import { colors, money, signedMoney } from 'src/theme'
import { Button } from './ui'

/** End-of-quarter report card: each company's results and what they did to its value. */
export function QuarterReport({ game, event, onClose }: { game: GameState; event: GameEvent | null; onClose: () => void }) {
  const p = event ? game.players.find((x) => x.id === event.playerId) : null
  // Fees and interest logged right after the results.
  const after = event ? game.events.slice(event.seq + 1, event.seq + 8) : []
  const fees = after.find((e) => e.kind === 'lap' && e.playerId === event?.playerId)
  const quarter = event?.text.match(/^Q(\d+)/)?.[1]
  return (
    <Modal visible={!!event && !!p} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      {p ? (
        <View style={styles.card}>
          <Text style={styles.kicker}>📊 Quarterly results</Text>
          <Text style={styles.title}>Quarter {quarter} closes</Text>
          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
            {p.holdings
              .filter((h) => h.history.length > 1)
              .map((h, i) => {
                const c = game.companies[h.companyId]
                const prev = h.history.at(-2)!
                const change = h.value / prev - 1
                const v = VERDICTS[verdictFor(c, change)]
                return (
                  <Animated.View key={c.id} entering={FadeInDown.delay(i * 140).springify()} style={styles.row}>
                    <Text style={styles.emoji}>{SECTORS[c.sector].emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{c.name}</Text>
                      <Text style={styles.verdict}>
                        {v.emoji} {v.label}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.change, { color: change >= 0 ? colors.good : colors.bad }]}>
                        {change >= 0 ? '+' : '−'}
                        {Math.round(Math.abs(change) * 100)}%
                      </Text>
                      <Text style={styles.sub}>now {money(h.value)}</Text>
                    </View>
                  </Animated.View>
                )
              })}
          </ScrollView>
          {fees?.amount ? (
            <View style={styles.fees}>
              <Text style={styles.feesText}>🔁 Management fees</Text>
              <Text style={[styles.feesText, { color: colors.good }]}>{signedMoney(fees.amount)}</Text>
            </View>
          ) : null}
          {p.debt ? <Text style={styles.sub}>🏦 Loan interest added: you now owe {money(p.debt)}</Text> : null}
          <Button label="Continue" onPress={onClose} style={{ marginTop: 12 }} />
        </View>
      ) : null}
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  card: { marginTop: 'auto', marginBottom: 'auto', marginHorizontal: 20, backgroundColor: colors.panel, borderRadius: 20, padding: 20, borderWidth: 2, borderColor: colors.gold },
  kicker: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: 12, padding: 10 },
  emoji: { fontSize: 26 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  verdict: { color: colors.muted, fontSize: 13, marginTop: 2 },
  change: { fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  fees: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  feesText: { color: colors.text, fontSize: 15, fontWeight: '700' },
})
