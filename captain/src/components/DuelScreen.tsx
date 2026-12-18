import { useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  actingPlayer,
  CARDS,
  cardDifficulty,
  duelSeed,
  PUZZLE_NAMES,
  playable,
  playerById,
  TUNING,
  hintsAffordable,
  type Action,
  type Exchange,
  type GameState,
  type Player,
  type Quality,
} from 'src/common/core/captain'
import { colorOf, colors, displayName, gold } from 'src/theme'
import { PuzzleHost, QUALITY_LABEL } from 'src/common/ui/puzzles/PuzzleHost'
import { CoachTip, useTips } from './Guide'
import { TIPS } from 'src/game/guide'
import { Button } from './ui'

interface Props {
  game: GameState
  busy: boolean
  dispatch: (a: Action) => void
}

/** Full-screen raid duel. Shown when a person is attacking or defending. */
export function DuelScreen({ game, busy, dispatch }: Props) {
  const ph = game.phase
  const visible = (ph.kind === 'duel' || ph.kind === 'duelOver') && [ph.attackerId, ph.defenderId].some((id) => !playerById(game, id).persona)
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      {/* Gestures inside a Modal need their own root on Android. */}
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
        {visible ? <DuelBody game={game} busy={busy} dispatch={dispatch} /> : null}
      </GestureHandlerRootView>
    </Modal>
  )
}

function DuelBody({ game, busy, dispatch }: Props) {
  const ph = game.phase
  const { width } = useWindowDimensions()
  if (ph.kind !== 'duel' && ph.kind !== 'duelOver') return null
  const a = playerById(game, ph.attackerId)
  const d = playerById(game, ph.defenderId)
  const actor = actingPlayer(game)
  const history = ph.history

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>⚔️ Raid on the high seas</Text>
        <View style={styles.vs}>
          <ShipCard game={game} p={a} role="Attacker" />
          <Text style={styles.vsText}>vs</Text>
          <ShipCard game={game} p={d} role="Defender" />
        </View>

        {history.map((ex, i) => (
          <ExchangeRow key={i} n={i + 1} ex={ex} a={a} d={d} />
        ))}

        {ph.kind === 'duelOver' ? (
          <Result game={game} busy={busy} dispatch={dispatch} />
        ) : actor.persona ? (
          <Animated.View entering={FadeIn} style={styles.waiting}>
            <ActivityIndicator color={colors.gold} />
            <Text style={styles.waitText}>
              {displayName(actor)} {ph.attack ? 'is bracing for impact…' : 'is lining up a shot…'}
            </Text>
          </Animated.View>
        ) : (
          <YourMove key={`${ph.raid}-${ph.exchange}-${ph.attack ? 'd' : 'a'}`} game={game} me={actor} busy={busy} dispatch={dispatch} width={width - 32} />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function ShipCard({ game, p, role }: { game: GameState; p: Player; role: string }) {
  const pct = p.ship.hull / p.ship.hullMax
  return (
    <View style={[styles.ship, { borderColor: colorOf(game, p.id) }]}>
      <Text style={styles.role}>{role}</Text>
      <Text style={styles.shipName} numberOfLines={1}>
        {displayName(p)}
      </Text>
      <View style={styles.hullTrack}>
        <View style={[styles.hullBar, { width: `${pct * 100}%`, backgroundColor: pct > 0.5 ? colors.good : pct > 0.25 ? colors.warn : colors.bad }]} />
      </View>
      <Text style={styles.hullText}>
        Hull {p.ship.hull}/{p.ship.hullMax} · {gold(p.gold)}
      </Text>
    </View>
  )
}

const Q = ({ q }: { q: Quality }) => <Text style={[styles.q, { color: QUALITY_LABEL[q].color }]}>{QUALITY_LABEL[q].text}</Text>

function ExchangeRow({ n, ex, a, d }: { n: number; ex: Exchange; a: Player; d: Player }) {
  const A = CARDS[ex.attackCard]
  const D = CARDS[ex.defendCard]
  return (
    <Animated.View entering={FadeInDown.springify()} style={styles.exchange}>
      <Text style={styles.exN}>Exchange {n}</Text>
      <View style={styles.exRow}>
        <View style={styles.exSide}>
          <Text style={styles.exCard}>
            {A.emoji} {A.name}
          </Text>
          <Q q={ex.attackQ} />
        </View>
        <Text style={styles.exVs}>→</Text>
        <View style={styles.exSide}>
          <Text style={styles.exCard}>
            {D.emoji} {D.name}
          </Text>
          <Q q={ex.defendQ} />
        </View>
      </View>
      <Text style={styles.exResult}>
        {ex.dodged ? `🌀 ${d.name} dodges!` : `💥 ${d.name} takes ${ex.damage}`}
        {ex.dodged && ex.damage ? ` (burn ${ex.damage})` : ''}
        {ex.recoil ? `  ·  ${a.name} takes ${ex.recoil}` : ''}
        {ex.stolen ? `  ·  🏴‍☠️ ${ex.stolen}g grabbed` : ''}
        {ex.burn ? `  ·  🔥 burning` : ''}
      </Text>
    </Animated.View>
  )
}

function YourMove({ game, me, busy, dispatch, width }: { game: GameState; me: Player; busy: boolean; dispatch: (a: Action) => void; width: number }) {
  const ph = game.phase
  const [pick, setPick] = useState<string | null>(null)
  const tips = useTips()
  if (ph.kind !== 'duel') return null
  const attacking = !ph.attack
  const cards = playable(me, attacking ? 'weapon' : 'shield', attacking ? ph.usedA : ph.usedD)
  const others = game.players.filter((p) => !p.persona).length > 1

  if (pick) {
    const c = CARDS[pick]
    const mult = TUNING.qualityMult
    return (
      <Animated.View entering={FadeIn} style={styles.puzzle}>
        <PuzzleHost
          kind={c.puzzle}
          difficulty={cardDifficulty(c)}
          seed={duelSeed(game, ph.raid, ph.exchange, attacking ? 'attack' : 'defend')}
          size={width}
          stakes={c.dodge ? 'crit dodges, miss blocks nothing' : `${c.name} ×${mult.crit} / ×${mult.ok} / ×${mult.miss}`}
          hintCost={TUNING.hintCost}
          hintBudget={hintsAffordable(me)}
          onDone={(quality, hints) => dispatch({ type: 'duelPlay', cardId: pick, quality, ...(hints ? { hints } : {}) })}
        />
      </Animated.View>
    )
  }

  const tribute = Math.round(me.gold * TUNING.surrenderTribute)
  const tipKey = attacking ? 'duelAttack' : 'duelDefend'
  return (
    <Animated.View entering={FadeIn} style={{ gap: 10 }}>
      {tips.isNew(tipKey) ? <CoachTip key={tipKey} tip={TIPS[tipKey]} onDismiss={() => tips.dismiss(tipKey)} /> : null}
      <Text style={styles.prompt}>
        {others ? `${me.name}: ` : ''}
        {attacking ? `Exchange ${ph.exchange}: choose your weapon` : `Exchange ${ph.exchange}: choose your defence`}
      </Text>
      <Text style={styles.sub}>Each card can be played once per raid. Solve its puzzle to power it up.</Text>
      {cards.map((id) => {
        const c = CARDS[id]
        const pz = PUZZLE_NAMES[c.puzzle]
        return (
          <Pressable key={id} disabled={busy} onPress={() => setPick(id)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}>
            <Text style={styles.cardEmoji}>{c.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardName}>
                {c.name} <Text style={styles.power}>{c.kind === 'weapon' ? `⚔️ ${c.power}` : `🛡️ ${c.power}`}</Text>
              </Text>
              <Text style={styles.cardText}>{c.text}</Text>
              <Text style={styles.cardPuzzle}>
                {pz.emoji} {pz.name} {'★'.repeat(cardDifficulty(c))}
              </Text>
            </View>
          </Pressable>
        )
      })}
      {!attacking && ph.exchange > 1 ? (
        <Button label={`Strike your colours 🏳️`} sub={`Pay ${gold(tribute)} and end the raid`} color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'surrender' })} />
      ) : null}
    </Animated.View>
  )
}

function Result({ game, busy, dispatch }: Props) {
  const ph = game.phase
  if (ph.kind !== 'duelOver') return null
  const a = playerById(game, ph.attackerId)
  const d = playerById(game, ph.defenderId)
  const me = !a.persona ? a : d
  const iAttacked = me.id === a.id
  const loot = `${gold(ph.gold)}${ph.cargo ? ` and ${ph.cargo.emoji} ${ph.cargo.goods}` : ''}`
  let title = ''
  let text = ''
  let good = false
  switch (ph.outcome) {
    case 'sunk':
      good = iAttacked
      title = iAttacked ? '🏴‍☠️ You sank them!' : '💀 Your ship was sunk'
      text = iAttacked ? `Plunder: ${loot}. ${d.name} is towed to port.` : `${a.name} took ${loot}. You've been towed to port.`
      break
    case 'plundered':
      good = iAttacked
      title = iAttacked ? '💰 Raid won' : '😣 You were plundered'
      text = iAttacked ? `You out-gunned ${d.name}: ${loot}.` : `${a.name} got away with ${loot}.`
      break
    case 'repelled':
      good = !iAttacked
      title = iAttacked ? '🛡️ They held out' : '🛡️ Raid repelled!'
      text = iAttacked ? `${d.name} gave as good as they got. No plunder.` : `You fought ${a.name} off. Nothing lost.`
      break
    case 'surrender':
      good = iAttacked
      title = iAttacked ? '🏳️ They surrendered' : '🏳️ You struck your colours'
      text = `${gold(ph.gold)} paid in tribute.`
      break
    case 'attackerSunk':
      good = !iAttacked
      title = iAttacked ? '💀 They sank you!' : '🎉 You sank the raider!'
      text = iAttacked ? `You lost ${gold(ph.gold)} and were towed to port.` : `You salvaged ${gold(ph.gold)}.`
      break
  }
  return (
    <Animated.View entering={FadeInDown.springify()} style={[styles.result, { borderColor: good ? colors.good : colors.bad }]}>
      <Text style={styles.resultTitle}>{title}</Text>
      <Text style={styles.resultText}>{text}</Text>
      {actingPlayer(game).persona ? null : <Button label="Back to the chart" color={colors.gold} disabled={busy} onPress={() => dispatch({ type: 'ack' })} />}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  vs: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vsText: { color: colors.muted, fontWeight: '900' },
  ship: { flex: 1, backgroundColor: colors.panel, borderRadius: 14, borderWidth: 2, padding: 10, gap: 4 },
  role: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  shipName: { color: colors.text, fontSize: 16, fontWeight: '900' },
  hullTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  hullBar: { height: 8, borderRadius: 4 },
  hullText: { color: colors.muted, fontSize: 12 },
  exchange: { backgroundColor: colors.panel, borderRadius: 12, padding: 10, gap: 4, borderWidth: 1, borderColor: colors.border },
  exN: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exSide: { flex: 1 },
  exCard: { color: colors.text, fontWeight: '800' },
  exVs: { color: colors.muted },
  q: { fontSize: 12, fontWeight: '900' },
  exResult: { color: colors.text, fontSize: 13, marginTop: 2 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 18, justifyContent: 'center' },
  waitText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  prompt: { color: colors.gold, fontSize: 17, fontWeight: '900', marginTop: 4 },
  sub: { color: colors.muted, fontSize: 13 },
  card: { flexDirection: 'row', gap: 12, backgroundColor: colors.panelHi, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.border },
  cardEmoji: { fontSize: 30 },
  cardName: { color: colors.text, fontSize: 16, fontWeight: '900' },
  power: { color: colors.gold, fontSize: 14 },
  cardText: { color: colors.muted, fontSize: 13, marginTop: 2 },
  cardPuzzle: { color: colors.calm, fontSize: 12, fontWeight: '700', marginTop: 4 },
  puzzle: { backgroundColor: colors.panel, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border },
  result: { backgroundColor: colors.panel, borderRadius: 16, padding: 16, gap: 10, borderWidth: 2 },
  resultTitle: { color: colors.text, fontSize: 22, fontWeight: '900' },
  resultText: { color: colors.text, fontSize: 15 },
})
