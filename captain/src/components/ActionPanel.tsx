import { useState } from 'react'
import { Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  actingPlayer,
  CARDS,
  currentPlayer,
  distance,
  holdFree,
  legalActions,
  nextHop,
  PERSONAS,
  playerById,
  portById,
  repairCost,
  routeBetween,
  routeById,
  routesFrom,
  otherEnd,
  seaEventById,
  TUNING,
  hintsAffordable,
  UPGRADE_INFO,
  type Action,
  type GameState,
  type Player,
} from 'src/common/core/captain'
import { colorOf, colors, displayName, gold } from 'src/theme'
import { Dice } from './Dice'
import { PuzzleHost } from 'src/common/ui/puzzles/PuzzleHost'
import { Button, Card } from './ui'

interface Props {
  game: GameState
  busy: boolean
  rolling: boolean
  dice: number | null
  dispatch: (a: Action) => void
  /** Pause rivals while a puzzle is open. */
  setHeld: (v: boolean) => void
}

export function ActionPanel({ game, busy, rolling, dice, dispatch, setHeld }: Props) {
  const ph = game.phase
  const p = actingPlayer(game)
  if (ph.kind === 'gameOver') return null
  if (p.persona) return <BotTurn game={game} p={p} />
  const legal = legalActions(game)
  const can = (a: Action) => legal.some((x) => JSON.stringify(x) === JSON.stringify(a))
  const multi = game.players.filter((x) => !x.persona).length > 1
  const who = multi ? <Text style={[styles.who, { color: colorOf(game, p.id) }]}>{p.name}'s turn</Text> : null

  switch (ph.kind) {
    case 'port':
      return (
        <View style={styles.gap}>
          {who}
          <PortPanel game={game} p={p} busy={busy} can={can} dispatch={dispatch} />
        </View>
      )
    case 'awaitRoll': {
      const r = p.at.kind === 'sea' ? routeById(game, p.at.route) : p.heading && p.at.kind === 'port' ? routeBetween(game, p.at.port, p.heading) : null
      const to = p.at.kind === 'sea' && r ? otherEnd(r, p.at.from) : p.heading
      const left = r ? r.length - (p.at.kind === 'sea' ? p.at.step : 0) : 0
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          {who}
          <Card style={styles.rollCard}>
            <Dice value={dice} rolling={rolling} size={58} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>🧭 {to ? portById(game, to).name : 'At sea'}</Text>
              <Text style={styles.hint}>
                {left} steps to port{p.ship.speed ? ` · sails +${p.ship.speed}` : ''}
                {r?.rough ? ' · rough waters ⚠️' : ''}
              </Text>
            </View>
          </Card>
          <Button big label="Roll 🎲" disabled={busy} onPress={() => dispatch({ type: 'roll' })} />
        </Animated.View>
      )
    }
    case 'raidChoice':
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          {who}
          <Card style={{ borderColor: colors.bad }}>
            <Text style={styles.cardTitle}>🏴‍☠️ A rival ship is in range</Text>
            <Text style={styles.hint}>
              Raid them: three exchanges of cards and puzzles. Win to plunder gold, and maybe cargo. Sink them for the big haul.
            </Text>
          </Card>
          {ph.targets.map((id) => {
            const t = playerById(game, id)
            return (
              <Card key={id} style={[styles.targetRow, { borderColor: colorOf(game, id) }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{displayName(t)}</Text>
                  <Text style={styles.hint}>
                    Hull {t.ship.hull}/{t.ship.hullMax} · {gold(t.gold)} · {t.cargo.map((c) => c.emoji).join(' ') || 'empty hold'}
                  </Text>
                </View>
                <Button label="Raid ⚔️" color={colors.bad} disabled={busy} onPress={() => dispatch({ type: 'raid', targetId: id })} />
              </Card>
            )
          })}
          <Button label="Sail on" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'noRaid' })} />
        </Animated.View>
      )
    case 'challenge':
      return <Challenge game={game} busy={busy} dispatch={dispatch} setHeld={setHeld} who={who} />
    case 'duel':
    case 'duelOver':
      return (
        <Card>
          <Text style={styles.cardTitle}>⚔️ Raid under way…</Text>
        </Card>
      )
  }
}

const emojis = (cargo: { emoji: string }[]) => cargo.map((c) => c.emoji).join('')

function PortPanel({ game, p, busy, can, dispatch }: { game: GameState; p: Player; busy: boolean; can: (a: Action) => boolean; dispatch: (a: Action) => void }) {
  const ph = game.phase
  if (ph.kind !== 'port' || p.at.kind !== 'port') return null
  const here = p.at.port
  const port = portById(game, here)
  return (
    <Animated.View entering={FadeIn} style={styles.gap}>
      <Card>
        <Text style={styles.cardTitle}>⚓ {port.name}</Text>
        <Text style={styles.hint}>
          Hold {p.ship.hold - holdFree(p)}/{p.ship.hold} · Hull {p.ship.hull}/{p.ship.hullMax} · {gold(p.gold)}
          {ph.rolled ? ' · trade, then end your turn' : ' · set a course to sail this turn'}
        </Text>
        {p.cargo.length ? (
          <Text style={[styles.hint, { color: colors.text, marginTop: 4 }]}>
            Aboard: {p.cargo.map((c) => `${c.emoji} → ${portById(game, c.to).name} pays ${gold(c.reward)}`).join('  ·  ')}
          </Text>
        ) : null}
      </Card>

      {ph.cargo.length ? <Text style={styles.section}>Cargo for hire</Text> : null}
      {ph.cargo.map((c) => (
        <Card key={c.id} style={styles.row}>
          <Text style={styles.rowEmoji}>{c.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>
              {c.goods} → {portById(game, c.to).name}
            </Text>
            <Text style={styles.hint}>
              <Text style={styles.pays}>pays {gold(c.reward)}</Text>
              {` on delivery`}
            </Text>
            <Text style={styles.hint}>
              {`${distance(game, here, c.to)} steps · ${gold(c.reward / Math.max(1, distance(game, here, c.to)))}/step · ${c.size === 2 ? '2 slots' : '1 slot'}`}
            </Text>
          </View>
          <Button
            label="Load"
            color={colors.good}
            disabled={busy || !can({ type: 'takeCargo', cargoId: c.id })}
            onPress={() => dispatch({ type: 'takeCargo', cargoId: c.id })}
          />
        </Card>
      ))}

      {ph.offers.length ? <Text style={styles.section}>Shipwright & armoury</Text> : null}
      {ph.offers.map((o) => {
        const c = o.kind === 'card' ? CARDS[o.cardId] : null
        const u = o.kind === 'upgrade' ? UPGRADE_INFO[o.upgrade] : null
        return (
          <Card key={o.id} style={styles.row}>
            <Text style={styles.rowEmoji}>{c ? c.emoji : u!.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {c ? c.name : u!.name}
                {c ? <Text style={styles.power}> {c.kind === 'weapon' ? `⚔️ ${c.power}` : `🛡️ ${c.power}`}</Text> : null}
              </Text>
              <Text style={styles.hint}>{c ? `${c.tier} ${c.kind} · ${c.text}` : u!.text}</Text>
            </View>
            <Button label={`Buy ${gold(o.price)}`} color={colors.gold} disabled={busy || !can({ type: 'buy', offerId: o.id })} onPress={() => dispatch({ type: 'buy', offerId: o.id })} />
          </Card>
        )
      })}

      {p.ship.hull < p.ship.hullMax ? (
        <Button
          label={`Repair hull 🔧 ${gold(Math.min(repairCost(p), Math.floor(p.gold / TUNING.repairPerHull) * TUNING.repairPerHull))}`}
          sub={`${p.ship.hull}/${p.ship.hullMax} → ${Math.min(p.ship.hullMax, p.ship.hull + Math.floor(p.gold / TUNING.repairPerHull))}/${p.ship.hullMax}`}
          color={colors.warn}
          disabled={busy || !can({ type: 'repair' })}
          onPress={() => dispatch({ type: 'repair' })}
        />
      ) : null}

      {ph.rolled ? (
        <Button
          big
          label="End turn ⚓"
          sub="You’ll choose your course and roll at the start of your next turn"
          disabled={busy || !can({ type: 'endTurn' })}
          onPress={() => dispatch({ type: 'endTurn' })}
        />
      ) : (
        <>
      <Text style={styles.section}>Set course (or tap a glowing port)</Text>
      <View style={styles.courses}>
        {routesFrom(game, here).map((r) => {
          const to = otherEnd(r, here)
          const helps = p.cargo.filter((c) => nextHop(game, here, c.to) === to)
          const delivers = helps.filter((c) => c.to === to).reduce((n, c) => n + c.reward, 0)
          const later = helps.filter((c) => c.to !== to).reduce((n, c) => n + c.reward, 0)
          return (
            <Button
              key={to}
              style={styles.course}
              label={`${portById(game, to).name}${r.rough ? ' ⚠️' : ''}`}
              sub={[
                `${r.length} steps`,
                delivers ? `${emojis(helps.filter((c) => c.to === to))} delivers ${gold(delivers)}` : null,
                later ? `${emojis(helps.filter((c) => c.to !== to))} ${gold(later)} further on` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              color={helps.length ? colors.calm : colors.panelHi}
              disabled={busy}
              onPress={() => dispatch({ type: 'setCourse', to })}
            />
          )
        })}
      </View>
        </>
      )}
    </Animated.View>
  )
}

function Challenge({ game, busy, dispatch, setHeld, who }: { game: GameState; busy: boolean; dispatch: (a: Action) => void; setHeld: (v: boolean) => void; who: React.ReactNode }) {
  const ph = game.phase
  const [open, setOpen] = useState(false)
  const { width } = useWindowDimensions()
  if (ph.kind !== 'challenge') return null
  const e = seaEventById(ph.eventId)
  const p = currentPlayer(game)
  const rough = p.at.kind === 'sea' && routeById(game, p.at.route).rough
  const stake = rough ? 1.5 : 1
  const r = e.reward!
  const close = () => {
    setOpen(false)
    setHeld(false)
  }
  return (
    <Animated.View entering={FadeIn} style={styles.gap}>
      {who}
      <Card style={{ borderColor: colors.gold }}>
        <Text style={styles.cardTitle}>
          {e.emoji} {e.title}
        </Text>
        <Text style={styles.hint}>{e.text}</Text>
        <Text style={[styles.hint, { color: colors.text, marginTop: 6 }]}>
          🌟 {gold(r.crit * stake)} · ✅ {gold(r.ok * stake)} · 💢 {r.missHull ? `${Math.round(r.missHull * stake)} hull` : 'nothing'}
        </Text>
      </Card>
      <View style={styles.rowGap}>
        <Button
          style={{ flex: 1 }}
          label="Take it on"
          color={colors.gold}
          disabled={busy}
          onPress={() => {
            setHeld(true)
            setOpen(true)
          }}
        />
        <Button style={{ flex: 1 }} label="Sail past" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'skip' })} />
      </View>
      <Modal visible={open} animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
        <SafeAreaView style={styles.modal}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Text style={styles.cardTitle}>
              {e.emoji} {e.title}
            </Text>
            <PuzzleHost
              kind={ph.puzzle}
              difficulty={ph.difficulty}
              seed={ph.seed}
              size={width - 32}
              hintCost={TUNING.hintCost}
              hintBudget={hintsAffordable(p)}
              onDone={(quality, hints) => {
                close()
                dispatch({ type: 'challenge', quality, ...(hints ? { hints } : {}) })
              }}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </Animated.View>
  )
}

function BotTurn({ game, p }: { game: GameState; p: Player }) {
  const ph = game.phase
  const persona = PERSONAS[p.persona!]
  let doing = 'is thinking…'
  switch (ph.kind) {
    case 'port':
      doing = `is trading in ${p.at.kind === 'port' ? portById(game, p.at.port).name : 'port'}…`
      break
    case 'awaitRoll':
      doing = 'is sailing…'
      break
    case 'raidChoice':
      doing = 'eyes a nearby ship…'
      break
    case 'challenge':
      doing = `weighs up the ${seaEventById(ph.eventId).title.toLowerCase()}…`
      break
    case 'duel':
      doing = `is in a raid: ${playerById(game, ph.attackerId).name} vs ${playerById(game, ph.defenderId).name}, exchange ${ph.exchange}…`
      break
    case 'duelOver':
      doing = 'counts the plunder…'
      break
  }
  return (
    <Animated.View entering={FadeIn}>
      <Card style={[styles.botCard, { borderColor: colorOf(game, p.id) }]}>
        <Text style={styles.botEmoji}>{persona.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>
            {p.name} {doing}
          </Text>
          <Text style={styles.hint}>{persona.blurb}</Text>
        </View>
      </Card>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  rowGap: { flexDirection: 'row', gap: 10 },
  who: { fontSize: 15, fontWeight: '900' },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  hint: { color: colors.muted, fontSize: 13, marginTop: 2 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  rowEmoji: { fontSize: 26 },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  power: { color: colors.gold, fontSize: 13 },
  pays: { color: colors.gold, fontWeight: '800' },
  courses: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  course: { flexGrow: 1, minWidth: '45%' },
  rollCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2 },
  botCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2 },
  botEmoji: { fontSize: 34 },
  modal: { flex: 1, backgroundColor: colors.bg },
})
