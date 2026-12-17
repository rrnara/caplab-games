import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { findOwner, type GameState } from 'src/common/core/capital'
import { colorOf, colors, displayName, money, pct } from 'src/theme'
import { CompanyCard } from './ActionPanel'
import { Button } from './ui'
import { ValueChart } from './ValueChart'

/** One company up close: owner, investors and how its value has moved. */
export function CompanySheet({ game, companyId, onClose }: { game: GameState; companyId: string | null; onClose: () => void }) {
  const { width } = useWindowDimensions()
  const c = companyId ? game.companies[companyId] : null
  const owned = c ? findOwner(game, c.id) : null
  return (
    <Modal visible={!!c} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      {c ? (
        <View style={styles.sheet}>
          <CompanyCard game={game} company={c} />
          {owned ? (
            <>
              <Text style={styles.section}>Value since {displayName(owned.owner)} bought it</Text>
              {owned.holding.history.length > 1 ? (
                <ValueChart
                  history={owned.holding.history}
                  baseline={c.price}
                  width={width - 40}
                  height={110}
                  color={colorOf(game, owned.owner.id)}
                />
              ) : (
                <Text style={styles.sub}>Just bought — no laps yet.</Text>
              )}
              {owned.holding.stakes.map((st) => {
                const inv = game.players.find((p) => p.id === st.playerId)!
                return (
                  <Text key={st.playerId} style={styles.sub}>
                    {displayName(inv)} owns {pct(st.pct)}
                  </Text>
                )
              })}
            </>
          ) : (
            <Text style={styles.sub}>Back on the market at {money(c.price)}. Anyone can draw it from a 🚀 square.</Text>
          )}
          <Button label="Close" color={colors.panelHi} onPress={onClose} style={{ marginTop: 12 }} />
        </View>
      ) : null}
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, gap: 8 },
  section: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 8 },
  sub: { color: colors.muted, fontSize: 13 },
})
