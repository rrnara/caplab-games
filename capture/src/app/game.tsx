import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { actingPlayer, bestShot, capitalOf, currentPlayer, illegal, TUNING, type GameState } from 'src/common/core/capture'
import { ActionPanel } from 'src/components/ActionPanel'
import { AttackScreen } from 'src/components/AttackScreen'
import { CellInfo } from 'src/components/CellInfo'
import { EventFeed } from 'src/components/EventFeed'
import { GameOver } from 'src/components/GameOver'
import { GarrisonSheet } from 'src/components/GarrisonSheet'
import { CoachTip, useTips } from 'src/components/Guide'
import { HexBoard } from 'src/components/HexBoard'
import { PlayerBar } from 'src/components/PlayerBar'
import { Button } from 'src/components/ui'
import { goalText, TIPS } from 'src/game/guide'
import { humans, startGame } from 'src/game/start'
import { loadGame, type SavedGame, type Speed } from 'src/game/storage'
import { useCaptureGame } from 'src/game/useCaptureGame'
import { colorOf, colors, gold } from 'src/theme'

export default function GameScreen() {
  const [saved, setSaved] = useState<SavedGame | null>(null)
  useEffect(() => {
    loadGame().then((s) => (s ? setSaved(s) : router.replace('/')))
  }, [])
  if (!saved) return <View style={styles.safe} />
  return <Game key={saved.game.seed} saved={saved} onRestart={setSaved} />
}

const SPEEDS: { id: Speed; label: string }[] = [
  { id: 'relaxed', label: '🐢' },
  { id: 'normal', label: '🐎' },
  { id: 'fast', label: '⚡' },
]

function Game({ saved, onRestart }: { saved: SavedGame; onRestart: (s: SavedGame) => void }) {
  const { width } = useWindowDimensions()
  const boardW = width - 24
  const g = useCaptureGame(saved, boardW)
  const { game } = g
  const ph = game.phase
  const actor = ph.kind === 'gameOver' ? null : actingPlayer(game)
  const me = actor && !actor.persona ? actor : null
  const people = humans(game)
  // Whose secrets the screen may show: the person playing, or the only person at the table.
  const viewer = me ?? (people.length === 1 ? people[0] : null)

  const [selected, setSelected] = useState<number | null>(null)
  const [garrisonCell, setGarrisonCell] = useState<number | null>(null)
  const [revealedTurn, setRevealedTurn] = useState<number | null>(null)
  const covered = !!me && people.length > 1 && revealedTurn !== game.turn
  useEffect(() => setSelected(null), [game.turn, ph.kind])
  useEffect(() => g.setHeld(garrisonCell !== null || covered), [garrisonCell, covered, g])

  // Your chance on each square worth a fight.
  const badges = useMemo(() => {
    const out: Record<number, { text: string; color: string }> = {}
    if (!me || ph.kind !== 'move') return out
    for (const cell of ph.targets) {
      const shot = bestShot(game, me, cell)
      if (!shot) continue
      if (shot.mode === 'siege') out[cell] = { text: `−${Math.round(shot.damage ?? 0)}`, color: colors.gold }
      else if (shot.chance >= 1) out[cell] = { text: '✓', color: colors.good }
      else out[cell] = { text: `${Math.round(shot.chance * 100)}%`, color: shot.chance >= 0.65 ? colors.good : shot.chance >= 0.35 ? colors.warn : colors.bad }
    }
    return out
  }, [game, me, ph])
  const pop = useMemo(() => popFor(game), [game])

  // What rivals did since your last turn, shown when your turn starts.
  const [waitedSeen, setWaitedSeen] = useState<number | null>(null)
  const waited = useMemo(() => {
    if (!me || ph.kind !== 'awaitRoll' || game.turn <= game.players.length) return []
    const since = game.turn - game.players.length
    return game.events.filter((e) => e.turn > since && e.turn < game.turn && e.playerId !== me.id && (e.big || /\byour\b/i.test(e.text)) && e.kind !== 'income')
  }, [game, me, ph.kind])
  const capHit = waited.some((e) => /your capital/i.test(e.text))
  const myCap = me ? game.cells[capitalOf(game, me.id)] : null

  const tips = useTips()
  const tipKey = !me ? null : ph.kind === 'awaitRoll' ? 'roll' : ph.kind === 'move' ? 'move' : ph.kind === 'market' ? 'market' : null
  const tip = tipKey && tips.isNew(tipKey) && !covered ? tipKey : null

  const targets = me && ph.kind === 'move' ? ph.targets : []
  const sel = selected !== null ? game.cells[selected] : null
  const canMarch = selected !== null && targets.includes(selected) && !g.busy
  const canGarrison =
    !!me && ph.kind === 'market' && sel?.owner === me.id && sel.terrain !== 'peril' && (me.shields.length > 0 || !!sel.garrison)
  const canScout = !!me && ph.kind === 'market' && selected !== null && !illegal(game, { type: 'scout', cell: selected })

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={styles.back}>‹ Home</Text>
          </Pressable>
          <Text style={styles.round}>
            Round {Math.min(game.round, game.settings.rounds)}
            {game.settings.goal?.mode === 'race' ? '' : `/${game.settings.rounds}`}
          </Text>
          <View style={styles.controls}>
            {SPEEDS.map((s) => (
              <Pressable key={s.id} onPress={() => g.setSpeed(s.id)} style={[styles.chip, g.speed === s.id && styles.chipOn]}>
                <Text style={styles.chipText}>{s.label}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => g.setPaused(!g.paused)} style={[styles.chip, g.paused && styles.chipOn]}>
              <Text style={styles.chipText}>{g.paused ? '▶' : '⏸'}</Text>
            </Pressable>
          </View>
        </View>

        <PlayerBar game={game} activeId={currentPlayer(game).id} />
        <Pressable onPress={() => router.push('/howto')} style={styles.goal}>
          <Text style={styles.goalText} numberOfLines={2}>
            {goalText(game)}
          </Text>
          <Text style={styles.goalHelp}>❓</Text>
        </Pressable>

        {ph.kind === 'gameOver' ? (
          <GameOver game={game} stats={g.stats} onHome={() => router.replace('/')} onAgain={async () => onRestart(await startGame({ kind: 'quick' }))} />
        ) : null}

        <HexBoard
          game={game}
          width={boardW}
          height={g.boardH}
          size={g.size}
          armies={g.armies}
          targets={targets}
          selected={selected}
          viewer={viewer}
          activeId={currentPlayer(game).id}
          badges={badges}
          pop={pop}
          onPick={(i) => setSelected(i === selected ? null : i)}
        />

        {waited.length && waitedSeen !== game.turn && !covered ? (
          <Pressable onPress={() => setWaitedSeen(game.turn)} style={[styles.waited, capHit && { borderColor: colors.bad }]}>
            {capHit && myCap ? (
              <Text style={styles.alert}>
                ⚠️ Your capital is under siege! Walls {myCap.owner === me?.id ? `${myCap.fort}/${TUNING.fortMax}` : 'fallen'}
              </Text>
            ) : null}
            <Text style={styles.waitedTitle}>While you waited</Text>
            {waited.slice(-6).map((e, i) => (
              <Text key={i} style={styles.waitedLine}>
                <Text style={{ color: colorOf(game, e.playerId) }}>●</Text> {e.emoji} {e.text}
              </Text>
            ))}
            <Text style={styles.waitedHint}>Tap to dismiss</Text>
          </Pressable>
        ) : null}
        {selected !== null ? (
          <CellInfo
            game={game}
            cell={selected}
            viewer={viewer}
            onClose={() => setSelected(null)}
            onMarch={canMarch ? () => g.dispatch({ type: 'move', cell: selected }) : undefined}
            onGarrison={canGarrison ? () => setGarrisonCell(selected) : undefined}
            onScout={canScout ? () => g.dispatch({ type: 'scout', cell: selected }) : undefined}
          />
        ) : null}
        {tip ? <CoachTip key={tip} tip={TIPS[tip]} onDismiss={() => tips.dismiss(tip)} /> : null}
        <ActionPanel game={game} busy={g.busy} rolling={g.rolling} dice={g.dice} dispatch={g.dispatch} onGarrison={setGarrisonCell} />
        <EventFeed game={game} />
      </ScrollView>

      <AttackScreen game={game} busy={g.busy} dispatch={g.dispatch} />
      {me ? <GarrisonSheet game={game} me={me} cell={garrisonCell} onClose={() => setGarrisonCell(null)} dispatch={g.dispatch} /> : null}
      <Modal visible={covered} animationType="fade">
        <SafeAreaView style={styles.cover}>
          <Text style={styles.coverEmoji}>🏰</Text>
          <Text style={styles.coverTitle}>Pass the phone to {me?.name}</Text>
          <Text style={styles.coverText}>Garrisons and traps are secret. Everyone else, look away.</Text>
          <Button big label={`I’m ${me?.name}`} onPress={() => setRevealedTurn(game.turn)} />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  )
}

/** The burst of text over a square when an attack resolves. */
function popFor(game: GameState) {
  const ph = game.phase
  if (ph.kind !== 'attackOver') return null
  const r = ph.result
  const id = `${game.turn}-${r.cell}-${game.events.length}`
  const good = colors.good
  if (!r.success) return { id, cell: r.cell, text: r.mode === 'peril' ? '💢 Driven back' : '🛡️ Held!', color: colors.bad }
  const text =
    r.mode === 'peril'
      ? `🏆 +${gold(r.gold)}`
      : r.mode === 'raid'
        ? `🏴 +${gold(r.gold)}`
        : r.mode === 'conquer'
          ? '⚔️ Taken!'
          : r.fortLeft === 0
            ? '👑 Falls!'
            : `🏰 −${r.damage}`
  return { id, cell: r.cell, text, color: r.mode === 'siege' && r.fortLeft ? colors.gold : good }
}

const styles = StyleSheet.create({
  waited: { backgroundColor: colors.panel, borderRadius: 14, borderWidth: 2, borderColor: colors.border, padding: 12, gap: 4 },
  alert: { color: colors.bad, fontSize: 16, fontWeight: '900' },
  waitedTitle: { color: colors.muted, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  waitedLine: { color: colors.text, fontSize: 13 },
  waitedHint: { color: colors.muted, fontSize: 11, textAlign: 'right' },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.panel, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  goalText: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '700' },
  goalHelp: { fontSize: 16 },
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 12, gap: 10, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { color: colors.muted, fontSize: 16, fontWeight: '700' },
  round: { color: colors.text, fontSize: 15, fontWeight: '900' },
  controls: { flexDirection: 'row', gap: 4 },
  chip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.panel },
  chipOn: { backgroundColor: colors.panelHi, borderWidth: 1, borderColor: colors.gold },
  chipText: { fontSize: 14 },
  cover: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  coverEmoji: { fontSize: 64 },
  coverTitle: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  coverText: { color: colors.muted, fontSize: 15, textAlign: 'center' },
})
