// Full-screen company pitch for buy and funding-round decisions: who they are, what you get,
// and where the value could go.
import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  actingPlayer,
  crimeEscapeChance,
  lapsToPlan,
  dealPuzzle,
  findOwner,
  hits,
  sectorCount,
  lapBonus,
  pitchFor,
  playerById,
  projectValue,
  SECTORS,
  TUNING,
  type Action,
  type Company,
  type GameState,
} from 'src/common/core/capital'
import { seedFromString } from 'src/common/core/rng'
import { colorOf, colors, displayName, money, pct } from 'src/theme'
import { Button, Pips } from './ui'
import { CAPITAL_SKIN } from 'src/game/puzzleSkin'
import { ValueChart } from './ValueChart'

interface Props {
  game: GameState
  visible: boolean
  busy: boolean
  dispatch: (a: Action) => void
  /** Close the pitch to look at the board; the decision stays open. */
  onPeek: () => void
}

/** Chance that a lap's change is negative (growth ± 2·volatility, triangular). */
export function lossChance(c: Company) {
  const t = -TUNING.growthRate[c.growth] / (2 * TUNING.volatility[c.risk])
  if (t <= -1) return 0
  return t < 0 ? (1 + t) ** 2 / 2 : 1 - (1 - t) ** 2 / 2
}

/** Typical swing range for one lap, e.g. "−30% to +70%". */
export function swingText(c: Company) {
  const g = TUNING.growthRate[c.growth]
  const v = 2 * TUNING.volatility[c.risk]
  const f = (x: number) => `${x < 0 ? '−' : '+'}${Math.round(Math.abs(x) * 100)}%`
  return `${f(g - v)} to ${f(g + v)}`
}

export function PitchScreen({ game, visible, busy, dispatch, onPeek }: Props) {
  const { width } = useWindowDimensions()
  const phase = game.phase
  const deal =
    phase.kind === 'buyDecision' || phase.kind === 'stakeOffer' ? phase : null
  const p = actingPlayer(game)
  const c = deal ? game.companies[deal.companyId] : null
  const owned = c ? findOwner(game, c.id) : null
  const history = owned ? owned.holding.history : c ? [c.price] : []
  const laps = Math.max(1, lapsToPlan(game, p) - p.laps)

  const projection = useMemo(
    () => (c ? projectValue(c, history.at(-1)!, laps, seedFromString(`${game.seed}:${c.id}:${history.length}`)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [c?.id, history.length, laps, game.seed],
  )

  const [insure, setInsure] = useState(false)
  if (!deal || !c || p.persona) return null

  const sector = SECTORS[c.sector]
  const isStake = deal.kind === 'stakeOffer'
  const share = isStake ? deal.pct : 1
  const price = isStake ? deal.price : c.price
  const value = history.at(-1)!
  const premium = Math.round(c.price * TUNING.insurancePremium)
  const withInsurance = !isStake && insure
  const total = price + (withInsurance ? premium : 0)
  const canAfford = p.cash >= total
  const owner = isStake ? playerById(game, deal.ownerId) : null
  const color = owner ? colorOf(game, owner.id) : colors.gold
  const avgIncome = Math.round(value * TUNING.incomeYield * (1 + TUNING.incomeUpside[c.risk] / 2) * share)
  const avgTax = Math.round(c.price * TUNING.taxRate * TUNING.taxRiskMult[c.risk] * share)
  const bonusGain = isStake
    ? 0
    : lapBonus(game, { ...p, holdings: [...p.holdings, { companyId: c.id, lapsHeld: 0, value, history: [], stakes: [] }] }) -
      lapBonus(game, p)
  const loss = lossChance(c)

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onPeek}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.top}>
          <Text style={styles.kicker}>{isStake ? `📣 Funding round · ${displayName(owner!)}'s company` : '🎤 The pitch'}</Text>
          <Pressable onPress={onPeek} hitSlop={12}>
            <Text style={styles.peek}>Board ↓</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <Animated.View entering={FadeInDown.springify()} style={styles.hero}>
            <Text style={styles.heroEmoji}>{sector.emoji}</Text>
            <Text style={styles.name}>{c.name}</Text>
            <Text style={styles.sector}>{sector.label}</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).springify()} style={[styles.quote, { borderLeftColor: color }]}>
            <Text style={styles.quoteText}>“{pitchFor(c)}”</Text>
            <Text style={styles.quoteBy}>— the founder</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(220).springify()} style={styles.ask}>
            <View>
              <Text style={styles.askLabel}>The ask</Text>
              <Text style={styles.askValue}>{money(price)}</Text>
              <Text style={styles.small}>{isStake ? `for ${pct(share)} of the company` : 'for the whole company'}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.askLabel}>Valued at</Text>
              <Text style={[styles.askValue, { color: colors.text }]}>{money(value)}</Text>
              <Text style={styles.small}>you have {money(p.cash)}</Text>
            </View>
          </Animated.View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Value outlook</Text>
            <Text style={styles.small}>
              {owned && history.length > 1 ? 'Solid: how it has done. ' : ''}Shaded: where it lands 8 times in 10.
            </Text>
            <View style={{ marginTop: 10 }}>
              <ValueChart history={history} projection={projection} baseline={c.price} width={width - 64} height={150} color={color} />
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.statRow}>
              <Pips level={c.growth} color={colors.good} label="Growth" />
              <Text style={styles.stat}>avg +{Math.round(TUNING.growthRate[c.growth] * 100)}% a lap</Text>
            </View>
            <View style={styles.statRow}>
              <Pips level={c.risk} color={colors.bad} label="Risk" />
              <Text style={styles.stat}>swings {swingText(c)}</Text>
            </View>
            <Text style={[styles.small, { marginTop: 6 }]}>
              {loss === 0
                ? 'Has never had a losing lap. Slow and steady.'
                : `Loses value about ${Math.max(1, Math.round(loss * 10))} laps in 10.`}
            </Text>
          </View>

          {hits(game, c) ? (
            <View style={[styles.card, { borderColor: colors.gold }]}>
              <Text style={styles.cardTitle}>
                {hits(game, c)!.emoji} In the news: {hits(game, c)!.title}
              </Text>
              <Text style={styles.small}>{hits(game, c)!.text}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>What you get</Text>
            {isStake ? (
              <>
                <Fact emoji="📈" text={`${pct(share)} of every Income payout (about ${money(avgIncome)} each)`} />
                <Fact emoji="🧾" text={`${pct(share)} of its tax bills and fines`} />
                <Fact emoji="🎯" text={`${owner!.name} runs it: lap bonus and crime decisions stay with them`} />
                <Fact emoji="🏛️" text="Sell your stake on the Exchange any time" />
              </>
            ) : (
              <>
                <Fact emoji="🔁" text={`Lap bonus +${money(bonusGain)} every lap`} />
                <Fact emoji="📈" text={`Income cards pay about ${money(avgIncome)}`} />
                <Fact emoji="🧾" text={`Tax cards cost about ${money(avgTax)}`} />
                <Fact emoji="🚨" text={`${Math.round(crimeEscapeChance(c) * 100)}% chance to beat a criminal charge`} />
                {sectorCount(p, game, c.sector) >= 1 ? (
                  <Fact
                    emoji="🧩"
                    text={`Your ${sectorCount(p, game, c.sector) + 1}${sectorCount(p, game, c.sector) === 1 ? 'nd' : 'rd'} ${sector.label} company: all your ${sector.label} income ×${
                      sectorCount(p, game, c.sector) >= 2 ? TUNING.setBonus[3] : TUNING.setBonus[2]
                    }`}
                  />
                ) : null}
              </>
            )}
          </View>
        </ScrollView>

        {!isStake ? (
          <Pressable
            onPress={() => setInsure(!insure)}
            style={[styles.insure, insure && { borderColor: colors.good }]}
          >
            <Text style={styles.insureBox}>{insure ? '☑️' : '⬜️'}</Text>
            <Text style={styles.insureText}>
              🛡️ Also insure it for {money(premium)}: covers its next tax bill or fine
            </Text>
          </Pressable>
        ) : null}
        {isStake ? <NegotiateButton game={game} price={price} cash={p.cash} busy={busy} dispatch={dispatch} /> : null}
        <View style={styles.footer}>
          <Button
            style={{ flex: 1 }}
            big
            label={`I'm in — ${money(total)}`}
            sub={canAfford ? (withInsurance ? 'incl. insurance' : undefined) : 'Not enough cash'}
            color={colors.good}
            disabled={!canAfford || busy}
            onPress={() => dispatch(isStake ? { type: 'buyStake' } : withInsurance ? { type: 'buy', insure: true } : { type: 'buy' })}
          />
          <Button
            style={{ flex: 1 }}
            big
            label="I'm out"
            color={colors.panelHi}
            disabled={busy}
            onPress={() => dispatch(isStake ? { type: 'pass' } : { type: 'decline' })}
          />
        </View>
      </SafeAreaView>
    </Modal>
  )
}

/** Haggle over a funding-round price with a puzzle. Shared by the pitch and the action panel. */
export function NegotiateButton({
  game,
  price,
  cash,
  busy,
  dispatch,
  flush,
}: {
  game: GameState
  price: number
  cash: number
  busy: boolean
  dispatch: (a: Action) => void
  /** No outer margins (inside a padded panel). */
  flush?: boolean
}) {
  if (game.phase.kind !== 'stakeOffer') return null
  const { puzzle, difficulty } = dealPuzzle(game, game.phase.companyId)
  const pz = CAPITAL_SKIN.names[puzzle]
  const best = Math.round(price * (1 - TUNING.negotiate.crit))
  return (
    <Button
      style={flush ? undefined : { marginHorizontal: 16, marginBottom: 8 }}
      label={`Negotiate 🤝 — as low as ${money(best)}`}
      sub={`${pz.emoji} ${pz.name} ${'★'.repeat(difficulty)} · crit −${pct(TUNING.negotiate.crit)}, solid −${pct(TUNING.negotiate.ok)}, fumble: they walk`}
      color={colors.panelHi}
      disabled={busy || cash < best}
      onPress={() => dispatch({ type: 'negotiate' })}
    />
  )
}

function Fact({ emoji, text }: { emoji: string; text: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factEmoji}>{emoji}</Text>
      <Text style={styles.factText}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10 },
  kicker: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', flex: 1 },
  peek: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  content: { padding: 16, gap: 14, paddingBottom: 24 },
  hero: { alignItems: 'center', paddingVertical: 8 },
  heroEmoji: { fontSize: 72 },
  name: { color: colors.text, fontSize: 34, fontWeight: '900', marginTop: 4 },
  sector: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  quote: { backgroundColor: colors.panel, borderRadius: 16, padding: 16, borderLeftWidth: 5 },
  quoteText: { color: colors.text, fontSize: 17, fontStyle: 'italic', lineHeight: 24 },
  quoteBy: { color: colors.muted, fontSize: 13, marginTop: 8, textAlign: 'right' },
  ask: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.panelHi,
    borderRadius: 16,
    padding: 16,
  },
  askLabel: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  askValue: { color: colors.gold, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'] },
  small: { color: colors.muted, fontSize: 13, marginTop: 2 },
  card: { backgroundColor: colors.panel, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 4 },
  statRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 4 },
  stat: { color: colors.text, fontSize: 14, fontWeight: '700' },
  fact: { flexDirection: 'row', gap: 10, marginTop: 8, alignItems: 'flex-start' },
  factEmoji: { fontSize: 18 },
  factText: { color: colors.text, fontSize: 15, flex: 1, lineHeight: 21 },
  insure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
  },
  insureBox: { fontSize: 18 },
  insureText: { color: colors.text, fontSize: 14, flex: 1 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
})
