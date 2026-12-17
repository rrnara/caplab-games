import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { PERSONAS, playerById, reactionFor, type GameEvent, type GameState } from 'src/common/core/capital'
import { colorOf, colors, displayName, signedMoney } from 'src/theme'

// Shown on the decision panel instead, or not worth a card.
const HIDDEN = new Set<GameEvent['kind']>(['roll', 'offer', 'stakeOffer', 'gameOver'])
/** Turns shown in full; older ones collapse behind a button. */
const OPEN_TURNS = 3

interface Props {
  game: GameState
  events: GameEvent[]
  /** Tap a company mentioned in an event to inspect it. */
  onCompany: (companyId: string) => void
}

/** Everything since your last move, grouped by turn: "🦊 Fox · rolled 4", then what happened. */
export function EventFeed({ game, events, onCompany }: Props) {
  const [showAll, setShowAll] = useState(false)
  const turns = groupByTurn(events).filter((t) => t.events.some((e) => !HIDDEN.has(e.kind)))
  if (!turns.length) return null
  const hidden = showAll ? 0 : Math.max(0, turns.length - OPEN_TURNS)

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Since your last move</Text>
      {hidden ? (
        <Pressable onPress={() => setShowAll(true)} style={styles.more}>
          <Text style={styles.moreText}>
            Show {hidden} earlier {hidden === 1 ? 'turn' : 'turns'}
          </Text>
        </Pressable>
      ) : null}
      {turns.slice(hidden).map((t) => {
        const player = playerById(game, t.playerId)
        const roll = t.events.find((e) => e.kind === 'roll')
        return (
          <View key={t.turn} style={[styles.turn, { borderLeftColor: colorOf(game, player.id) }]}>
            <Text style={styles.turnHead}>
              {displayName(player)}
              {roll ? <Text style={styles.turnSub}> · rolled {roll.amount}</Text> : null}
            </Text>
            {t.events
              .filter((e) => !HIDDEN.has(e.kind))
              .map((e, i) => (
                <EventRow key={e.seq} game={game} e={e} index={i} turnPlayer={player.id} onCompany={onCompany} />
              ))}
          </View>
        )
      })}
    </View>
  )
}

function EventRow({
  game,
  e,
  index,
  turnPlayer,
  onCompany,
}: {
  game: GameState
  e: GameEvent
  index: number
  turnPlayer: string
  onCompany: (id: string) => void
}) {
  const big = e.big || e.kind === 'zillionaire' || e.kind === 'bankrupt'
  // Off-turn events (an owner answering a bid, an investor's dividend) name who they happened to.
  const other = e.playerId !== turnPlayer ? playerById(game, e.playerId) : null
  const Wrapper = e.companyId ? Pressable : View
  return (
    <Animated.View entering={(big ? ZoomIn : FadeInDown).delay(Math.min(index, 3) * 90).springify()}>
      <Wrapper
        onPress={e.companyId ? () => onCompany(e.companyId!) : undefined}
        style={[styles.card, big && styles.big, other && { borderLeftColor: colorOf(game, other.id), borderLeftWidth: 4 }]}
      >
        <Text style={styles.emoji}>{e.emoji}</Text>
        <View style={{ flex: 1 }}>
          {other ? <Text style={styles.who}>{displayName(other)}</Text> : null}
          <Text style={[styles.text, big && { fontWeight: '800' }]}>
            {e.text}
            {e.companyId ? <Text style={styles.link}> ›</Text> : null}
          </Text>
        </View>
        {typeof e.amount === 'number' && e.amount !== 0 && e.kind !== 'roll' ? (
          <Text style={[styles.amount, { color: e.amount > 0 ? colors.good : colors.bad }]}>{signedMoney(e.amount)}</Text>
        ) : null}
      </Wrapper>
      <Bubble game={game} e={e} />
    </Animated.View>
  )
}

/** A rival's in-character reaction, as a speech bubble under the event. */
function Bubble({ game, e }: { game: GameState; e: GameEvent }) {
  const r = reactionFor(game, e)
  if (!r) return null
  const who = playerById(game, r.playerId)
  return (
    <View style={[styles.bubble, { borderColor: colorOf(game, who.id) }]}>
      <Text style={styles.bubbleEmoji}>{PERSONAS[who.persona!].emoji}</Text>
      <Text style={styles.bubbleText}>“{r.line}”</Text>
    </View>
  )
}

function groupByTurn(events: GameEvent[]) {
  const out: { turn: number; playerId: string; events: GameEvent[] }[] = []
  for (const e of events) {
    let g = out.at(-1)
    if (!g || g.turn !== e.turn) {
      // The turn belongs to whoever rolled (events can be logged for other players during it).
      g = { turn: e.turn, playerId: e.kind === 'roll' ? e.playerId : e.playerId, events: [] }
      out.push(g)
    }
    if (e.kind === 'roll') g.playerId = e.playerId
    g.events.push(e)
  }
  return out
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  title: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  more: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.panel },
  moreText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  turn: { gap: 6, borderLeftWidth: 4, paddingLeft: 8 },
  turnHead: { color: colors.text, fontSize: 14, fontWeight: '800' },
  turnSub: { color: colors.muted, fontWeight: '600' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.panel,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  big: { borderColor: colors.gold, borderWidth: 2, backgroundColor: colors.panelHi },
  emoji: { fontSize: 22 },
  who: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  text: { color: colors.text, fontSize: 14 },
  link: { color: colors.muted, fontWeight: '800' },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
    marginLeft: 18,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderTopLeftRadius: 2,
    borderWidth: 1,
    backgroundColor: colors.bg,
  },
  bubbleEmoji: { fontSize: 16 },
  bubbleText: { color: colors.text, fontSize: 13, fontStyle: 'italic' },
  amount: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
})
