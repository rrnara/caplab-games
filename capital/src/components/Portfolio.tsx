import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  SECTORS,
  holdingValue,
  lapBonus,
  netWorth,
  ownerShare,
  setBonus,
  stakesOf,
  type GameState,
  type Player,
} from 'src/common/core/capital'
import { colorOf, colors, displayName, money, pct } from 'src/theme'
import { trend } from './ActionPanel'
import { Button, Pips } from './ui'
import { ValueChart } from './ValueChart'

interface Props {
  game: GameState
  player: Player
  visible: boolean
  onClose: () => void
}

export function Portfolio({ game, player, visible, onClose }: Props) {
  const mine = !player.persona && game.players.filter((p) => !p.persona).length === 1
  const stakes = stakesOf(game, player)
  const color = colorOf(game, player.id)
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { borderTopColor: color }]}>
        <Text style={styles.title}>{mine ? 'Your portfolio' : `${displayName(player)}'s portfolio`}</Text>
        <Text style={styles.sub}>
          Net worth {money(netWorth(game, player))} · cash {money(player.cash)} · next lap bonus {money(lapBonus(game, player))}
          {player.debt ? ` · owes the bank ${money(player.debt)}` : ''}
        </Text>
        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
          <Text style={styles.section}>Companies</Text>
          {player.holdings.length === 0 ? (
            <Text style={styles.empty}>None yet. Land on 🚀 to buy one, or bid on 🏛️.</Text>
          ) : (
            player.holdings.map((h) => {
              const c = game.companies[h.companyId]
              const share = ownerShare(h)
              return (
                <View key={h.companyId} style={[styles.row, { borderColor: color }]}>
                  <Text style={styles.emoji}>{SECTORS[c.sector].emoji}</Text>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.name}>
                      {c.name}
                      {h.insured ? ' 🛡️' : ''}
                      {h.float ? ' 🔔' : ''}
                      {setBonus(game, player, c.sector) > 1 ? ' 🧩' : ''}
                    </Text>
                    <Pips level={c.growth} color={colors.good} label="Growth" />
                    <Pips level={c.risk} color={colors.bad} label="Risk" />
                    {h.stakes.length ? (
                      <View style={styles.dots}>
                        {h.stakes.map((st) => (
                          <View key={st.playerId} style={[styles.dot, { backgroundColor: colorOf(game, st.playerId) }]} />
                        ))}
                        <Text style={styles.sub}>investors own {pct(1 - share)}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.value}>{money(holdingValue(game, h) * share)}</Text>
                    <Text style={[styles.sub, { color: trendColor(h.history) }]}>{trend(h.history)}</Text>
                    {h.history.length > 1 ? (
                      <ValueChart history={h.history} baseline={c.price} width={80} height={28} color={color} compact />
                    ) : null}
                  </View>
                </View>
              )
            })
          )}

          {stakes.length ? (
            <>
              <Text style={styles.section}>Stakes in rivals</Text>
              {stakes.map((o) => {
                const c = game.companies[o.holding.companyId]
                return (
                  <View key={c.id} style={[styles.row, { borderColor: colorOf(game, o.owner.id) }]}>
                    <Text style={styles.emoji}>{SECTORS[c.sector].emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>
                        {pct(o.pct)} of {c.name}
                      </Text>
                      <Text style={styles.sub}>run by {displayName(o.owner)}</Text>
                      <Text style={[styles.sub, { color: trendColor(o.holding.history) }]}>{trend(o.holding.history)}</Text>
                    </View>
                    <Text style={styles.value}>{money(holdingValue(game, o.holding) * o.pct)}</Text>
                  </View>
                )
              })}
            </>
          ) : null}

          <Text style={styles.section}>Contracts</Text>
          {player.contracts.length === 0 ? (
            <Text style={styles.empty}>One arrives every lap. Each pays when any company in its sector gets an Income card.</Text>
          ) : (
            <>
              {player.contracts.map((k) => (
                <View key={k.id} style={styles.row}>
                  <Text style={styles.emoji}>📜</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>
                      {SECTORS[k.sector].emoji} {SECTORS[k.sector].label} contract
                    </Text>
                    <Text style={styles.sub}>Pays when any {SECTORS[k.sector].label} company gets an Income card</Text>
                  </View>
                  <Text style={styles.value}>{money(k.value)}</Text>
                </View>
              ))}
              <Text style={styles.sub}>Unused contracts are worth nothing when the game ends.</Text>
            </>
          )}
        </ScrollView>
        <Button label="Close" color={colors.panelHi} onPress={onClose} style={{ marginBottom: 8 }} />
      </View>
    </Modal>
  )
}

const trendColor = (h: number[]) => (h.length < 2 ? colors.muted : h.at(-1)! >= h.at(-2)! ? colors.good : colors.bad)

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 3,
    padding: 20,
    paddingBottom: 36,
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  section: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 6 },
  empty: { color: colors.muted, fontSize: 14, paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bg,
    borderRadius: 14,
    padding: 12,
    borderWidth: 2,
    borderColor: colors.border,
  },
  emoji: { fontSize: 28 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  value: { color: colors.gold, fontSize: 17, fontWeight: '800' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
})
