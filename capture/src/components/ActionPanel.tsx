import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { actingPlayer, capitalOf, CARDS, illegal, rollBonus, TUNING, type Action, type GameState } from 'src/common/core/capture'
import { colors, displayName, gold } from 'src/theme'
import { Dice } from './Dice'
import { Button, Card } from './ui'

interface Props {
  game: GameState
  busy: boolean
  rolling: boolean
  dice: number | null
  dispatch: (a: Action) => void
  onGarrison: (cell: number) => void
}

/** What to do now: roll, pick a square, or shop and guard at the market. */
export function ActionPanel({ game, busy, rolling, dice, dispatch, onGarrison }: Props) {
  const ph = game.phase
  if (ph.kind === 'gameOver') return null
  const me = actingPlayer(game)
  if (me.persona) {
    return (
      <Card style={styles.row}>
        <ActivityIndicator color={colors.gold} />
        <Text style={styles.wait}>{displayName(me)} is planning…</Text>
      </Card>
    )
  }

  if (ph.kind === 'awaitRoll' || ph.kind === 'move') {
    return (
      <Card style={styles.row}>
        <Dice value={dice} rolling={rolling} size={52} />
        <View style={{ flex: 1, gap: 6 }}>
          {ph.kind === 'awaitRoll' ? (
            <>
              <Text style={styles.prompt}>Your turn, {me.name}</Text>
              <Button label="Roll 🎲" disabled={busy} onPress={() => dispatch({ type: 'roll' })} />
            </>
          ) : (
            <>
              <Text style={styles.prompt}>
                March up to {ph.roll}
                {rollBonus(game, me.id) ? <Text style={styles.sub}> (🗼 +{rollBonus(game, me.id)})</Text> : null}
              </Text>
              <Text style={styles.sub}>Tap a glowing square, then March here. Red ones are a fight (your chance to win is shown). Rival land costs 2 steps to cross.</Text>
            </>
          )}
        </View>
      </Card>
    )
  }

  if (ph.kind !== 'market') return null
  const cap = capitalOf(game, me.id)
  const capCell = game.cells[cap]
  const unguardedCap = capCell.owner === me.id && !capCell.garrison
  return (
    <Animated.View entering={FadeIn} style={{ gap: 8 }}>
      <Card style={{ gap: 8 }}>
        <Text style={styles.prompt}>🛒 Market · {gold(me.gold)}</Text>
        {ph.offers.length ? (
          ph.offers.map((o) => {
            const c = CARDS[o.cardId]
            const why = illegal(game, { type: 'buy', offerId: o.id })
            return (
              <View key={o.id} style={styles.offer}>
                <Text style={styles.offerEmoji}>{c.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.offerName}>
                    {c.name} <Text style={styles.power}>{c.kind === 'weapon' ? `⚔️ ${c.power}` : `🛡️ +${c.power}`}</Text>
                  </Text>
                  <Text style={styles.sub}>{c.text}</Text>
                </View>
                <Button label={gold(o.price)} color={colors.panelHi} disabled={busy || !!why} onPress={() => dispatch({ type: 'buy', offerId: o.id })} />
              </View>
            )
          })
        ) : (
          <Text style={styles.sub}>No offers: the market only trades with rulers who gained land this turn. Claim, conquer or beat a peril to shop.</Text>
        )}
      </Card>
      <Card style={{ gap: 8 }}>
        <Text style={styles.prompt}>🛡️ Defend</Text>
        <Text style={styles.sub}>
          {me.shields.length
            ? `${me.shields.length} spare shield${me.shields.length > 1 ? 's' : ''} (${me.shields.map((s) => CARDS[s].emoji).join(' ')}). Tap one of your squares to garrison it and set a trap.`
            : 'Tap one of your garrisoned squares to change its trap, or buy a shield above.'}
        </Text>
        {unguardedCap && me.shields.length ? <Button label="Garrison my capital 🏰" color={colors.calm} disabled={busy} onPress={() => onGarrison(cap)} /> : null}
        {capCell.owner === me.id ? (
          <Button
            label={`Fortify capital +${TUNING.fortifyGain}`}
            sub={`${gold(TUNING.fortifyCost)} · walls ${capCell.fort}/${TUNING.fortMax}`}
            color={colors.panelHi}
            disabled={busy || !!illegal(game, { type: 'fortify' })}
            onPress={() => dispatch({ type: 'fortify' })}
          />
        ) : null}
      </Card>
      <Button big label="End turn" disabled={busy} onPress={() => dispatch({ type: 'endTurn' })} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wait: { color: colors.text, fontSize: 15, fontWeight: '700' },
  prompt: { color: colors.gold, fontSize: 16, fontWeight: '900' },
  sub: { color: colors.muted, fontSize: 12 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  offerEmoji: { fontSize: 26 },
  offerName: { color: colors.text, fontSize: 15, fontWeight: '800' },
  power: { color: colors.gold, fontSize: 13 },
})
