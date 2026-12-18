import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { actingPlayer, currentPlayer, otherEnd, routesFrom } from 'src/common/core/captain'
import { ActionPanel } from 'src/components/ActionPanel'
import { CoachTip, useTips } from 'src/components/Guide'
import { goalText, TIPS } from 'src/game/guide'
import { DuelScreen } from 'src/components/DuelScreen'
import { EventFeed } from 'src/components/EventFeed'
import { GameOver } from 'src/components/GameOver'
import { PlayerBar } from 'src/components/PlayerBar'
import { SeaChart } from 'src/components/SeaChart'
import { mapOf, startGame } from 'src/game/start'
import { loadGame, type SavedGame, type Speed } from 'src/game/storage'
import { useCaptainGame } from 'src/game/useCaptainGame'
import { colors } from 'src/theme'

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
  { id: 'normal', label: '⛵' },
  { id: 'fast', label: '⚡' },
]

function Game({ saved, onRestart }: { saved: SavedGame; onRestart: (s: SavedGame) => void }) {
  const { width } = useWindowDimensions()
  const mapW = width - 24
  const g = useCaptainGame(saved, mapW)
  const { game } = g
  const actor = game.phase.kind === 'gameOver' ? null : actingPlayer(game)
  const me = actor && !actor.persona ? actor : null

  const courseOptions = useMemo(() => {
    if (!me || game.phase.kind !== 'port' || game.phase.rolled || me.at.kind !== 'port' || g.busy) return []
    const here = me.at.port
    return routesFrom(game, here).map((r) => otherEnd(r, here))
  }, [me, game, g.busy])

  const tips = useTips()
  const ph = game.phase
  const tipKey = !me
    ? null
    : ph.kind === 'port'
      ? ph.rolled
        ? 'portArrived'
        : 'port'
      : ph.kind === 'awaitRoll'
        ? 'roll'
        : ph.kind === 'raidChoice' || ph.kind === 'challenge'
          ? ph.kind
          : null
  const tip = tipKey && tips.isNew(tipKey) ? tipKey : null

  const destinations = useMemo(() => {
    const viewer = me ?? game.players.find((p) => !p.persona)
    const out: Record<string, string> = {}
    for (const c of viewer?.cargo ?? []) out[c.to] = (out[c.to] ?? '') + c.emoji
    return out
  }, [me, game])

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Text style={styles.back}>‹ Home</Text>
          </Pressable>
          <Text style={styles.round}>
            {mapOf(game).emoji} Round {Math.min(game.round, game.settings.rounds)}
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

        {game.phase.kind === 'gameOver' ? (
          <GameOver
            game={game}
            stats={g.stats}
            onHome={() => router.replace('/')}
            onAgain={async () => onRestart(await startGame({ kind: 'quick' }))}
          />
        ) : null}

        <SeaChart
          game={game}
          width={mapW}
          height={g.mapH}
          ships={g.ships}
          courseOptions={courseOptions}
          onPickPort={(to) => g.dispatch({ type: 'setCourse', to })}
          destinations={destinations}
          activeId={currentPlayer(game).id}
        />

        {tip ? <CoachTip key={tip} tip={TIPS[tip]} onDismiss={() => tips.dismiss(tip)} /> : null}
        <ActionPanel game={game} busy={g.busy} rolling={g.rolling} dice={g.dice} dispatch={g.dispatch} setHeld={g.setHeld} />
        <EventFeed game={game} />
      </ScrollView>
      <DuelScreen game={game} busy={g.busy} dispatch={g.dispatch} />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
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
})
