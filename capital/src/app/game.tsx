import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { actingPlayer, currentPlayer, goalById, playerById, stakesOf } from 'src/common/core/capital'
import { ActionPanel } from 'src/components/ActionPanel'
import { Board } from 'src/components/Board'
import { Dice } from 'src/components/Dice'
import { EventFeed } from 'src/components/EventFeed'
import { GameOver } from 'src/components/GameOver'
import { PlayerBar } from 'src/components/PlayerBar'
import { BankSheet } from 'src/components/BankSheet'
import { CompanySheet } from 'src/components/CompanySheet'
import { PitchScreen } from 'src/components/PitchScreen'
import { DealScreen } from 'src/components/DealScreen'
import { QuarterReport } from 'src/components/QuarterReport'
import { Portfolio } from 'src/components/Portfolio'
import { humans, replayKind, startGame, viewer, boardOf } from 'src/game/start'
import { CoachTip, useTips } from 'src/components/Guide'
import { goalText, TIPS } from 'src/game/guide'
import { loadGame, type SavedGame } from 'src/game/storage'
import { useCapitalGame } from 'src/game/useCapitalGame'
import { BOARD_THEMES, colors, displayName, playerColors, squareStyle } from 'src/theme'

export default function GameScreen() {
  const [saved, setSaved] = useState<SavedGame | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    loadGame().then((s) => (s ? setSaved(s) : router.replace('/')))
  }, [])

  if (!saved) {
    return (
      <View style={[styles.safe, { justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.gold} />
      </View>
    )
  }

  const playAgain = async () => {
    setSaved(await startGame(replayKind(saved.game, saved)))
    setRound((r) => r + 1)
  }

  return <GameView key={round} saved={saved} onPlayAgain={playAgain} />
}

function GameView({ saved, onPlayAgain }: { saved: SavedGame; onPlayAgain: () => void }) {
  const { game, dispatch, busy, rolling, dice, highlight, latest, progress, stats, speed, setSpeed, paused, setPaused, setHeld, botActing, boardTheme } =
    useCapitalGame(saved)
  const [companyOpen, setCompanyOpen] = useState<string | null>(null)
  const [bankOpen, setBankOpen] = useState(false)
  const [newsOpen, setNewsOpen] = useState(false)
  const goal = saved.goalId ? goalById(saved.goalId) : null
  // Your quarter closed: show the report card (once per quarter).
  const [reportSeq, setReportSeq] = useState<number | null>(null)
  const seenReport = useRef(game.events.length)
  useEffect(() => {
    const fresh = game.events.slice(seenReport.current)
    seenReport.current = game.events.length
    const mine = fresh.find((e) => e.kind === 'quarter' && !playerById(game, e.playerId).persona)
    if (mine) setReportSeq(mine.seq)
  }, [game])
  /** Whose portfolio sheet is open, if any. */
  const [portfolioOf, setPortfolioOf] = useState<string | null>(null)
  const [pitchOpen, setPitchOpen] = useState(false)
  // A new offer for a person opens the full-screen pitch.
  const pitching = (game.phase.kind === 'buyDecision' || game.phase.kind === 'stakeOffer') && !actingPlayer(game).persona
  useEffect(() => setPitchOpen(pitching), [pitching, game.events.length])
  // Rivals wait while you're looking at something.
  useEffect(
    () => setHeld(portfolioOf !== null || companyOpen !== null || newsOpen || reportSeq !== null),
    [portfolioOf, companyOpen, newsOpen, reportSeq, setHeld],
  )
  const { width } = useWindowDimensions()
  const boardSize = Math.min(width - 24, 400)

  const p = currentPlayer(game)
  const me = viewer(game)
  const tips = useTips()
  const actor = game.phase.kind === 'gameOver' ? null : actingPlayer(game)
  const tipKey = actor && !actor.persona && TIPS[game.phase.kind] && tips.isNew(game.phase.kind) ? game.phase.kind : null
  const multi = humans(game).length > 1
  const over = game.phase.kind === 'gameOver'
  const landed = highlight !== null ? game.board[highlight] : null

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.headerLink}>‹ Home</Text>
        </Pressable>
        <Text style={styles.headerTitle}>
          {boardOf(game).emoji} {game.mode === 'daily' ? `Daily · ${saved.dailyDate}` : boardOf(game).name}
        </Text>
        <Pressable onPress={() => setPortfolioOf(me.id)} hitSlop={12}>
          <Text style={styles.headerLink}>
            💼 {me.holdings.length + stakesOf(game, me).length} 📜 {me.contracts.length}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {over ? (
          <GameOver game={game} saved={saved} stats={stats} onPlayAgain={onPlayAgain} onHome={() => router.back()} onCompany={setCompanyOpen} />
        ) : null}

        <PlayerBar game={game} onSelect={setPortfolioOf} />

        <Pressable onPress={() => router.push('/howto')} style={styles.goal}>
          <Text style={styles.goalText} numberOfLines={2}>
            {goalText(game)}
          </Text>
          <Text style={{ fontSize: 16 }}>❓</Text>
        </Pressable>

        {game.market.headline || goal ? (
          <View style={styles.strip}>
            {game.market.headline ? (
              <Pressable onPress={() => setNewsOpen(!newsOpen)} style={[styles.news, { flex: 1 }]}>
                <Text style={styles.newsTitle} numberOfLines={newsOpen ? undefined : 2}>
                  📰 {game.market.headline.emoji} {game.market.headline.title}
                </Text>
                {newsOpen ? <Text style={styles.newsText}>{game.market.headline.text} Lasts until the next headline.</Text> : null}
              </Pressable>
            ) : null}
            {goal ? (
              <View style={[styles.news, { flex: 1 }]}>
                <Text style={styles.newsTitle} numberOfLines={2}>
                  🎯 {goal.emoji} {goal.text}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.boardWrap}>
          <Board game={game} size={boardSize} progress={progress} highlight={highlight} palette={BOARD_THEMES[boardTheme]?.colors}>
            <Dice value={dice} rolling={rolling} size={Math.round(boardSize * 0.17)} />
            <Text style={styles.centerText}>
              {rolling
                ? 'Rolling…'
                : landed
                  ? `${squareStyle[landed].emoji} ${squareStyle[landed].label}`
                  : !over && (multi || p.persona)
                    ? `${displayName(p)}'s turn`
                    : ' '}
            </Text>
            {!over && (multi || p.persona) ? <View style={[styles.turnDot, { backgroundColor: playerColors[game.current] }]} /> : null}
          </Board>
        </View>

        {over ? null : (
          <>
            {tipKey ? <CoachTip key={tipKey} tip={TIPS[tipKey]} onDismiss={() => tips.dismiss(tipKey)} /> : null}
            <ActionPanel game={game} busy={busy} dispatch={dispatch} onOpenPitch={() => setPitchOpen(true)} onOpenBank={() => setBankOpen(true)} />
            <View style={styles.controls}>
              {(['relaxed', 'normal', 'fast'] as const).map((v) => (
                <Pressable key={v} onPress={() => setSpeed(v)} style={[styles.chip, speed === v && styles.chipOn]}>
                  <Text style={[styles.chipText, speed === v && styles.chipTextOn]}>
                    {v === 'relaxed' ? '🐢 Relaxed' : v === 'normal' ? 'Normal' : '⏩ Fast'}
                  </Text>
                </Pressable>
              ))}
              <View style={{ flex: 1 }} />
              {botActing || paused ? (
                <Pressable onPress={() => setPaused(!paused)} style={[styles.chip, paused && styles.chipOn]}>
                  <Text style={[styles.chipText, paused && styles.chipTextOn]}>{paused ? '▶ Resume' : '⏸ Pause'}</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        )}

        <EventFeed game={game} events={latest} onCompany={setCompanyOpen} />
      </ScrollView>

      <QuarterReport game={game} event={reportSeq !== null ? game.events[reportSeq] : null} onClose={() => setReportSeq(null)} />
      <PitchScreen
        key={game.phase.kind === 'buyDecision' || game.phase.kind === 'stakeOffer' ? game.phase.companyId : 'none'}
        game={game} visible={pitchOpen && pitching} busy={busy} dispatch={dispatch} onPeek={() => setPitchOpen(false)} />
      <DealScreen game={game} busy={busy} dispatch={dispatch} />
      <BankSheet
        game={game}
        player={currentPlayer(game)}
        visible={bankOpen && game.phase.kind === 'awaitRoll' && !currentPlayer(game).persona}
        busy={busy}
        dispatch={dispatch}
        onClose={() => setBankOpen(false)}
      />
      <CompanySheet game={game} companyId={companyOpen} onClose={() => setCompanyOpen(null)} />
      <Portfolio
        game={game}
        player={portfolioOf ? playerById(game, portfolioOf) : me}
        visible={portfolioOf !== null}
        onClose={() => setPortfolioOf(null)}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  goal: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.panel, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  goalText: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '700' },
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  headerLink: { color: colors.muted, fontSize: 16, fontWeight: '600' },
  headerTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  content: { padding: 12, gap: 12, paddingBottom: 40 },
  boardWrap: { alignItems: 'center' },
  centerText: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 12 },
  strip: { flexDirection: 'row', gap: 6 },
  news: { backgroundColor: colors.panel, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.border },
  newsTitle: { color: colors.text, fontSize: 13, fontWeight: '800' },
  newsText: { color: colors.muted, fontSize: 13, marginTop: 4 },
  controls: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  chip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.panel },
  chipOn: { backgroundColor: colors.panelHi, borderWidth: 1, borderColor: colors.gold },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  chipTextOn: { color: colors.text },
  turnDot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
})
