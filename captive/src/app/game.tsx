import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { currentPlayer, deduce, type Player } from 'src/common/core/captive'
import { Board } from 'src/components/Board'
import { CoachTip, useTips } from 'src/components/Guide'
import { ActionPanel, EventFeed, GameOver, LampRow, RoundOver, ScoreBar, SecretCard, TokenCard } from 'src/components/Panels'
import { Button } from 'src/components/ui'
import { TIPS, type TipKey } from 'src/game/guide'
import { districtOf, humans, startGame } from 'src/game/start'
import { loadGame, type SavedGame, type Speed } from 'src/game/storage'
import { useCaptiveGame } from 'src/game/useCaptiveGame'
import { colors } from 'src/theme'

export default function GameScreen() {
  const [saved, setSaved] = useState<SavedGame | null>(null)
  useFocusEffect(
    useCallback(() => {
      loadGame().then((s) => (s ? setSaved(s) : router.replace('/')))
    }, []),
  )
  if (!saved) return <ActivityIndicator style={{ flex: 1, backgroundColor: colors.bg }} color={colors.gold} />
  return <Game key={saved.game.seed} saved={saved} onRestart={setSaved} />
}

const SPEEDS: Speed[] = ['relaxed', 'normal', 'fast']
const SPEED_ICON: Record<Speed, string> = { relaxed: '🐢', normal: '▶︎', fast: '⏩' }

function Game({ saved, onRestart }: { saved: SavedGame; onRestart: (s: SavedGame) => void }) {
  const { width } = useWindowDimensions()
  const boardW = Math.min(width - 24, 520)
  const g = useCaptiveGame(saved)
  const { game } = g
  const ph = game.phase
  const people = humans(game)
  const onTurn = currentPlayer(game)
  const playing = ph.kind === 'awaitRoll' || ph.kind === 'choose'
  const myTurn = playing && !onTurn.persona ? onTurn : null

  // Pass & play: hide secrets until the person on turn takes the phone.
  const [revealedTurn, setRevealedTurn] = useState<string | null>(null)
  const turnKey = `${game.round}:${game.turn}`
  const covered = !!myTurn && people.length > 1 && revealedTurn !== turnKey
  useEffect(() => g.setHeld(covered), [covered, g])
  const viewer: Player | null = people.length === 1 ? people[0] : myTurn && !covered ? myTurn : null
  const mine = viewer ? viewer.fugitive : null

  const [selected, setSelected] = useState<number | null>(null)
  const [why, setWhy] = useState(false)
  useEffect(() => setSelected(null), [turnKey, ph.kind])
  const select = (t: number | null) => {
    setSelected(t)
    setWhy(false)
  }
  // Tapping a hunch % opens its reasoning and scrolls to it.
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const cardY = useRef(0)
  const showWhy = (t: number) => {
    setSelected(t)
    setWhy(true)
    setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, cardY.current - 60), animated: true }), 80)
  }
  const hunches = useMemo(() => (viewer ? deduce(game, viewer.id) : null), [game, viewer])

  const tips = useTips()
  const tipKey: TipKey | null =
    ph.kind === 'roundOver' ? 'dawn' : viewer?.caught ? 'hunter' : myTurn && ph.kind === 'choose' ? 'choose' : myTurn ? 'firstTurn' : null
  const tip = tipKey && tips.isNew(tipKey) && !covered ? tipKey : null

  const cycleSpeed = () => g.setSpeed(SPEEDS[(SPEEDS.indexOf(g.speed) + 1) % SPEEDS.length])
  const choosing = !!myTurn && ph.kind === 'choose'

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView ref={scroller} contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Pressable onPress={() => router.replace('/')} hitSlop={10}>
            <Text style={styles.home}>‹ Home</Text>
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.night}>
              🌙 Night {game.round}/{game.settings.rounds}
            </Text>
            <Text style={styles.district}>
              {districtOf(game).emoji} {districtOf(game).name}
            </Text>
          </View>
          <View style={styles.chips}>
            <Pressable onPress={cycleSpeed} style={styles.chip}>
              <Text style={styles.chipText}>{SPEED_ICON[g.speed]}</Text>
            </Pressable>
            <Pressable onPress={() => g.setPaused(!g.paused)} style={styles.chip}>
              <Text style={styles.chipText}>{g.paused ? '▶' : '⏸'}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/howto')} style={styles.chip}>
              <Text style={styles.chipText}>❓</Text>
            </Pressable>
          </View>
        </View>

        <ScoreBar game={game} />
        {ph.kind === 'gameOver' ? (
          <GameOver game={game} stats={g.stats} onHome={() => router.replace('/')} onAgain={async () => onRestart(await startGame({ kind: 'quick' }))} />
        ) : null}
        {viewer && playing ? <SecretCard game={game} me={viewer} /> : null}
        {tip ? <CoachTip key={tip} tip={TIPS[tip]} onDismiss={() => tips.dismiss(tip)} /> : null}
        {ph.kind === 'roundOver' ? <RoundOver game={game} onNext={() => g.dispatch({ type: 'next' })} /> : null}

        <View style={styles.boardWrap}>
          <Board
            game={game}
            width={boardW}
            mine={mine}
            options={choosing && ph.kind === 'choose' ? ph.options : undefined}
            selected={selected}
            onPick={(t) => select(t === selected && !choosing ? null : t)}
          />
        </View>
        <LampRow game={game} />

        <ActionPanel
          game={game}
          me={myTurn && !covered ? myTurn : null}
          busy={g.busy}
          rolling={g.rolling}
          dice={g.dice}
          selected={selected}
          hunches={hunches}
          mine={mine}
          onSelect={select}
          onWhy={showWhy}
          dispatch={g.dispatch}
        />
        <View onLayout={(e) => (cardY.current = e.nativeEvent.layout.y)}>
          {selected !== null && !covered ? (
            <TokenCard
              game={game}
              token={selected}
              hunch={hunches?.[selected] ?? null}
              mine={mine}
              viewerId={viewer?.id ?? null}
              why={why}
              onToggleWhy={() => setWhy(!why)}
              onClose={() => select(null)}
            />
          ) : null}
        </View>
        <EventFeed game={game} />
      </ScrollView>

      {covered && myTurn ? (
        <Animated.View entering={FadeIn} style={styles.cover}>
          <Text style={styles.coverEmoji}>🏮</Text>
          <Text style={styles.coverTitle}>Pass the phone to {myTurn.name}</Text>
          <Text style={styles.coverText}>Your fugitive is secret. Everyone else, look away.</Text>
          <Button big label={`I’m ${myTurn.name}`} onPress={() => setRevealedTurn(turnKey)} />
        </Animated.View>
      ) : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 12, gap: 10, paddingBottom: 40 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  home: { color: colors.gold, fontSize: 15, fontWeight: '800' },
  night: { color: colors.text, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  district: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { backgroundColor: colors.panel, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6, borderWidth: 1, borderColor: colors.border },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '900' },
  boardWrap: { alignItems: 'center' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 },
  coverEmoji: { fontSize: 64 },
  coverTitle: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  coverText: { color: colors.muted, fontSize: 15, textAlign: 'center' },
})
