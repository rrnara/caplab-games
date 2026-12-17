import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  insurancePremium,
  legalActions,
  loanRoom,
  SECTORS,
  TUNING,
  type Action,
  type GameState,
  type Player,
} from 'src/common/core/capital'
import { colors, money, pct } from 'src/theme'
import { Button } from './ui'

interface Props {
  game: GameState
  player: Player
  visible: boolean
  busy: boolean
  dispatch: (a: Action) => void
  onClose: () => void
}

/** Before rolling: take or repay a loan, or insure a company. */
export function BankSheet({ game, player: p, visible, busy, dispatch, onClose }: Props) {
  const legal = new Set(legalActions(game).map((a) => JSON.stringify(a)))
  const can = (a: Action) => !busy && legal.has(JSON.stringify(a))
  const room = loanRoom(game, p)
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <Text style={styles.title}>🏦 The Bank</Text>
        <Text style={styles.sub}>Cash {money(p.cash)}</Text>

        <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 10, paddingVertical: 12 }}>
          <Text style={styles.section}>Loans</Text>
          <Text style={styles.body}>
            {p.debt ? `You owe ${money(p.debt)}. ` : ''}Borrow up to {pct(TUNING.loanLimit)} of what your companies are worth. Debt grows{' '}
            {pct(TUNING.loanRate)} every lap and counts against your net worth.
          </Text>
          <View style={styles.row}>
            <Button
              style={{ flex: 1 }}
              label={`Borrow ${money(TUNING.loanChunk)}`}
              sub={room >= TUNING.loanChunk ? `${money(room)} available` : 'Own more companies to borrow'}
              color={colors.warn}
              disabled={!can({ type: 'borrow' })}
              onPress={() => dispatch({ type: 'borrow' })}
            />
            <Button
              style={{ flex: 1 }}
              label={`Repay ${money(Math.min(TUNING.loanChunk, p.debt || TUNING.loanChunk))}`}
              sub={p.debt ? undefined : 'No debt'}
              color={colors.good}
              disabled={!can({ type: 'repay' })}
              onPress={() => dispatch({ type: 'repay' })}
            />
          </View>

          <Text style={styles.section}>Insurance</Text>
          <Text style={styles.body}>
            Pay {pct(TUNING.insurancePremium)} of a company's value and the insurer covers its next tax bill or fine.
          </Text>
          {p.holdings.length === 0 ? <Text style={styles.body}>You don't own any companies yet.</Text> : null}
          {p.holdings.map((h) => {
            const c = game.companies[h.companyId]
            const a: Action = { type: 'insure', companyId: c.id }
            return (
              <View key={c.id} style={styles.company}>
                <Text style={styles.emoji}>{SECTORS[c.sector].emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{c.name}</Text>
                  <Text style={styles.sub}>Risk {'●'.repeat(c.risk)}{'○'.repeat(3 - c.risk)}</Text>
                </View>
                {h.insured ? (
                  <Text style={styles.insured}>🛡️ Insured</Text>
                ) : (
                  <Button label={`Insure ${money(insurancePremium(h))}`} color={colors.panelHi} disabled={!can(a)} onPress={() => dispatch(a)} />
                )}
              </View>
            )
          })}
        </ScrollView>
        <Button label="Done" onPress={onClose} />
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  section: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 4 },
  body: { color: colors.text, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10 },
  company: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: 14, padding: 10 },
  emoji: { fontSize: 24 },
  name: { color: colors.text, fontSize: 15, fontWeight: '700' },
  insured: { color: colors.good, fontWeight: '800' },
})
