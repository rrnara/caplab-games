// Full-screen deal puzzles: hostile takeovers (raider vs owner) and funding-round negotiation.
// Shown whenever a person is on either side, so they can play their board or watch the result.
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  actingPlayer,
  dealSeed,
  hintsAffordable,
  playerById,
  SECTORS,
  TUNING,
  type Action,
  type GameState,
  type Player,
  type Quality,
} from 'src/common/core/capital'
import { PuzzleHost, QUALITY_LABEL } from 'src/common/ui/puzzles/PuzzleHost'
import { CAPITAL_SKIN } from 'src/game/puzzleSkin'
import { TIPS } from 'src/game/guide'
import { colorOf, colors, displayName, money, pct } from 'src/theme'
import { CoachTip, useTips } from './Guide'
import { Button } from './ui'

interface Props {
  game: GameState
  busy: boolean
  dispatch: (a: Action) => void
}

/** Is a person playing or watching a deal puzzle right now? */
export function dealVisible(game: GameState) {
  const ph = game.phase
  if (ph.kind === 'negotiation') return !actingPlayer(game).persona
  if (ph.kind === 'takeover' || ph.kind === 'takeoverOver') return [ph.bidderId, ph.ownerId].some((id) => !playerById(game, id).persona)
  return false
}

export function DealScreen({ game, busy, dispatch }: Props) {
  const visible = dealVisible(game)
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      {/* Gestures inside a Modal need their own root on Android. */}
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
        {visible ? <DealBody game={game} busy={busy} dispatch={dispatch} /> : null}
      </GestureHandlerRootView>
    </Modal>
  )
}

function DealBody({ game, busy, dispatch }: Props) {
  const ph = game.phase
  const { width } = useWindowDimensions()
  if (ph.kind === 'negotiation') return <Negotiation game={game} busy={busy} dispatch={dispatch} width={width - 32} />
  if (ph.kind !== 'takeover' && ph.kind !== 'takeoverOver') return null
  const c = game.companies[ph.companyId]
  const raider = playerById(game, ph.bidderId)
  const owner = playerById(game, ph.ownerId)
  const actor = actingPlayer(game)
  const h = owner.holdings.find((x) => x.companyId === c.id) ?? raider.holdings.find((x) => x.companyId === c.id)

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>⚔️ Hostile takeover</Text>
        <Text style={styles.subtitle}>
          {SECTORS[c.sector].emoji} {c.name}
          {h ? ` · worth ${money(h.value)}` : ''}
        </Text>
        <View style={styles.vs}>
          <SideCard game={game} p={raider} role="Raider" q={ph.raider} />
          <Text style={styles.vsText}>vs</Text>
          <SideCard game={game} p={owner} role="Owner" q={ph.kind === 'takeoverOver' ? ph.defender : undefined} />
        </View>

        {ph.kind === 'takeoverOver' ? (
          <TakeoverResult game={game} busy={busy} dispatch={dispatch} />
        ) : actor.persona ? (
          <Animated.View entering={FadeIn} style={styles.waiting}>
            <ActivityIndicator color={colors.gold} />
            <Text style={styles.waitText}>
              {displayName(actor)} {ph.raider ? 'is rallying shareholders to defend…' : 'is courting shareholders…'}
            </Text>
          </Animated.View>
        ) : (
          <TakeoverMove key={`${ph.companyId}-${ph.raider ? 'owner' : 'raider'}`} game={game} me={actor} busy={busy} dispatch={dispatch} width={width - 32} />
        )}
        <OutcomeTable />
      </ScrollView>
    </SafeAreaView>
  )
}

function SideCard({ game, p, role, q }: { game: GameState; p: Player; role: string; q?: Quality }) {
  return (
    <View style={[styles.side, { borderColor: colorOf(game, p.id) }]}>
      <Text style={styles.role}>{role}</Text>
      <Text style={styles.sideName} numberOfLines={1}>
        {displayName(p)}
      </Text>
      <Text style={styles.sideCash}>{money(p.cash)} cash</Text>
      {q ? (
        <Text style={[styles.q, { color: QUALITY_LABEL[q].color }]}>
          {QUALITY_LABEL[q].emoji} {QUALITY_LABEL[q].text}
        </Text>
      ) : (
        <Text style={styles.qPending}>…</Text>
      )}
    </View>
  )
}

/** Who wins what, by how far the raider out-solves the owner. */
function OutcomeTable() {
  const rows: [string, string][] = [
    ['Raider 2 grades better', `🏴 Takeover: raider buys it at value`],
    ['Raider 1 grade better', `📈 Raider buys a ${pct(TUNING.hostile.stakePct)} stake`],
    ['Same grade', `🛡️ Defended: raider pays ${pct(TUNING.hostile.fee)} legal fees`],
    ['Owner does better', `💥 Backfire: raider pays the owner a ${pct(TUNING.hostile.breakFee)} break fee`],
  ]
  return (
    <View style={styles.table}>
      <Text style={styles.tableTitle}>How it's decided · grades: 🌟 critical › ✅ solid › 💢 fumbled</Text>
      {rows.map(([a, b]) => (
        <View key={a} style={styles.tableRow}>
          <Text style={styles.tableA}>{a}</Text>
          <Text style={styles.tableB}>{b}</Text>
        </View>
      ))}
      <Text style={styles.tableNote}>Whatever happens, a company that survives can't be bid on again until next quarter.</Text>
    </View>
  )
}

function TakeoverMove({ game, me, busy, dispatch, width }: { game: GameState; me: Player; busy: boolean; dispatch: (a: Action) => void; width: number }) {
  const ph = game.phase
  const tips = useTips()
  if (ph.kind !== 'takeover') return null
  const attacking = !ph.raider
  const tipKey = attacking ? 'takeoverAttack' : 'takeoverDefend'
  const others = game.players.filter((p) => !p.persona).length > 1
  return (
    <Animated.View entering={FadeIn} style={{ gap: 10 }}>
      {tips.isNew(tipKey) ? <CoachTip key={tipKey} tip={TIPS[tipKey]} onDismiss={() => tips.dismiss(tipKey)} /> : null}
      <Text style={styles.prompt}>
        {others ? `${me.name}: ` : ''}
        {attacking ? 'Win over the shareholders!' : `Defend ${game.companies[ph.companyId].name}!`}
      </Text>
      <View style={styles.puzzle}>
        <PuzzleHost
          kind={ph.puzzle}
          difficulty={ph.difficulty}
          seed={dealSeed(game, ph.companyId, attacking ? 'raider' : 'owner')}
          size={width - 24}
          stakes={attacking ? 'beat the owner by 2 grades to seize it' : `match the raider (${QUALITY_LABEL[ph.raider!].text}) to hold on`}
          hintCost={TUNING.hintCost}
          hintBudget={hintsAffordable(me)}
          onDone={(quality, hints) => dispatch({ type: 'takeoverPlay', quality, ...(hints ? { hints } : {}) })}
        />
      </View>
    </Animated.View>
  )
}

function TakeoverResult({ game, busy, dispatch }: Props) {
  const ph = game.phase
  if (ph.kind !== 'takeoverOver') return null
  const c = game.companies[ph.companyId]
  const raider = playerById(game, ph.bidderId)
  const owner = playerById(game, ph.ownerId)
  // From the point of view of the person watching (the raider, if both are people).
  const iRaided = !raider.persona
  let title = ''
  let text = ''
  let good = false
  switch (ph.outcome) {
    case 'takeover':
      good = iRaided
      title = iRaided ? `🏴 ${c.name} is yours!` : `😱 You lost ${c.name}`
      text = iRaided ? `You paid ${owner.name} ${money(ph.amount)}, its value: no premium.` : `${raider.name} paid you ${money(ph.amount)} and took it over.`
      break
    case 'stake':
      good = iRaided
      title = iRaided ? `📈 You grabbed a ${pct(ph.pct ?? 0)} stake` : `🛡️ You kept ${c.name}`
      text = iRaided ? `Paid ${money(ph.amount)}. You now share in its growth and payouts.` : `But ${raider.name} bought ${pct(ph.pct ?? 0)} of it for ${money(ph.amount)}.`
      break
    case 'defended':
      good = !iRaided
      title = iRaided ? '🛡️ They fought you off' : '🛡️ Takeover defeated!'
      text = iRaided ? `Legal fees: ${money(ph.amount)}.` : `${raider.name} pays ${money(ph.amount)} in legal fees.`
      break
    case 'backfire':
      good = !iRaided
      title = iRaided ? '💥 It backfired!' : '💥 You crushed the raid!'
      text = iRaided ? `You pay ${owner.name} a ${money(ph.amount)} break fee.` : `${raider.name} pays you a ${money(ph.amount)} break fee.`
      break
  }
  if (ph.outcome !== 'takeover') text += ` ${c.name} is safe from bids until next quarter.`
  return (
    <Animated.View entering={FadeInDown.springify()} style={[styles.result, { borderColor: good ? colors.good : colors.bad }]}>
      <Text style={styles.resultTitle}>{title}</Text>
      <Text style={styles.resultText}>{text}</Text>
      {actingPlayer(game).persona ? null : <Button label="Back to the board" color={colors.gold} disabled={busy} onPress={() => dispatch({ type: 'ack' })} />}
    </Animated.View>
  )
}

function Negotiation({ game, busy, dispatch, width }: Props & { width: number }) {
  const ph = game.phase
  const tips = useTips()
  if (ph.kind !== 'negotiation') return null
  const c = game.companies[ph.companyId]
  const owner = playerById(game, ph.ownerId)
  const me = actingPlayer(game)
  const crit = Math.round(ph.price * (1 - TUNING.negotiate.crit))
  const ok = Math.round(ph.price * (1 - TUNING.negotiate.ok))
  const pz = CAPITAL_SKIN.names[ph.puzzle]
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>🤝 Negotiation</Text>
        <Text style={styles.subtitle}>
          {SECTORS[c.sector].emoji} {c.name} · {pct(ph.pct)} of {displayName(owner)}'s company, asking {money(ph.price)}
        </Text>
        {tips.isNew('negotiate') ? <CoachTip tip={TIPS.negotiate} onDismiss={() => tips.dismiss('negotiate')} /> : null}
        <View style={styles.table}>
          <Text style={styles.tableTitle}>
            {pz.emoji} {pz.name}: how well you do sets the price
          </Text>
          <Row a="🌟 Critical" b={`${money(crit)} (−${pct(TUNING.negotiate.crit)})`} />
          <Row a="✅ Solid" b={`${money(ok)} (−${pct(TUNING.negotiate.ok)})`} />
          <Row a="💢 Fumbled" b="The founders walk away: no deal" />
        </View>
        <View style={styles.puzzle}>
          <PuzzleHost
            kind={ph.puzzle}
            difficulty={ph.difficulty}
            seed={dealSeed(game, ph.companyId, 'buyer')}
            size={width - 24}
            stakes={`${money(crit)} / ${money(ok)} / no deal`}
            hintCost={TUNING.hintCost}
            hintBudget={hintsAffordable(me)}
            onDone={(quality, hints) => dispatch({ type: 'negotiatePlay', quality, ...(hints ? { hints } : {}) })}
          />
        </View>
        {busy ? <ActivityIndicator color={colors.gold} /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const Row = ({ a, b }: { a: string; b: string }) => (
  <View style={styles.tableRow}>
    <Text style={styles.tableA}>{a}</Text>
    <Text style={styles.tableB}>{b}</Text>
  </View>
)

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: colors.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  vs: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vsText: { color: colors.muted, fontWeight: '900' },
  side: { flex: 1, backgroundColor: colors.panel, borderRadius: 14, borderWidth: 2, padding: 10, gap: 3 },
  role: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  sideName: { color: colors.text, fontSize: 16, fontWeight: '900' },
  sideCash: { color: colors.muted, fontSize: 12 },
  q: { fontSize: 13, fontWeight: '900', marginTop: 2 },
  qPending: { color: colors.muted, fontSize: 13, fontWeight: '900', marginTop: 2 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 18, justifyContent: 'center' },
  waitText: { color: colors.text, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  prompt: { color: colors.gold, fontSize: 17, fontWeight: '900', marginTop: 4 },
  puzzle: { backgroundColor: colors.panel, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border },
  table: { backgroundColor: colors.panel, borderRadius: 14, padding: 12, gap: 6, borderWidth: 1, borderColor: colors.border },
  tableTitle: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  tableRow: { flexDirection: 'row', gap: 10 },
  tableA: { color: colors.text, fontSize: 13, fontWeight: '800', width: 130 },
  tableB: { color: colors.text, fontSize: 13, flex: 1 },
  tableNote: { color: colors.muted, fontSize: 12, marginTop: 2 },
  result: { backgroundColor: colors.panel, borderRadius: 16, padding: 16, gap: 10, borderWidth: 2 },
  resultTitle: { color: colors.text, fontSize: 22, fontWeight: '900' },
  resultText: { color: colors.text, fontSize: 15 },
})
