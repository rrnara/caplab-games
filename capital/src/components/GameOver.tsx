import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { goalById, netWorth, recapFor, returnOf, type GameState, type Investment } from 'src/common/core/capital'
import { humans, LADDER } from 'src/game/start'
import type { SavedGame, Stats } from 'src/game/storage'
import { BOARD_THEMES, colors, displayName, money, playerColors, signedMoney } from 'src/theme'
import { WorthRace } from './WorthRace'
import { Button, Card } from './ui'

interface Props {
  game: GameState
  saved: SavedGame
  stats: Stats | null
  onPlayAgain: () => void
  onHome: () => void
  onCompany: (companyId: string) => void
}

export function GameOver({ game, saved, stats, onPlayAgain, onHome, onCompany }: Props) {
  const { width } = useWindowDimensions()
  if (game.phase.kind !== 'gameOver') return null
  const { reason, winnerId } = game.phase
  const people = humans(game)
  const solo = people.length === 1
  const me = solo ? people[0] : null
  const winner = game.players.find((p) => p.id === winnerId) ?? null
  const ranked = [...game.players].sort((a, b) => netWorth(game, b) - netWorth(game, a))

  let emoji = '🏆'
  let title = winner ? `${displayName(winner)} wins!` : 'Everyone went bankrupt'
  if (me) {
    const won = winner?.id === me.id
    if (won) {
      emoji = reason === 'zillionaire' ? '👑' : '🏆'
      title = reason === 'zillionaire' ? `Zillionaire in ${me.laps} ${me.laps === 1 ? 'lap' : 'laps'}!` : 'You win!'
    } else if (me.status === 'bankrupt') {
      emoji = '💥'
      title = 'You went bankrupt'
    } else {
      emoji = reason === 'zillionaire' ? '👑' : '🥈'
      title = winner
        ? reason === 'zillionaire'
          ? `${displayName(winner)} hit Zillionaire`
          : `${displayName(winner)} wins`
        : 'Game over'
    }
  } else if (reason === 'zillionaire') {
    emoji = '👑'
  }

  const myWorth = me ? netWorth(game, me) : null
  const isBest = me !== null && stats?.bestNetWorth === myWorth

  return (
    <Animated.View entering={ZoomIn.springify()}>
      <Card style={styles.card}>
        <Text style={styles.emoji}>{emoji}</Text>
        <Text style={styles.title}>{title}</Text>
        {game.mode === 'daily' ? <Text style={styles.sub}>Daily Challenge</Text> : null}

        {me ? (
          <>
            <Text style={styles.worth}>{money(myWorth!)}</Text>
            <Text style={styles.sub}>your net worth{isBest ? ' · new personal best! 🎉' : ''}</Text>
          </>
        ) : null}

        <View style={styles.ranks}>
          {ranked.map((p, i) => (
            <View key={p.id} style={styles.rankRow}>
              <Text style={styles.rank}>{i + 1}</Text>
              <View style={[styles.dot, { backgroundColor: playerColors[game.players.indexOf(p)] }]} />
              <Text style={[styles.rankName, !p.persona && { color: colors.gold }]}>
                {displayName(p)}
                {p.status === 'bankrupt' ? ' 💥' : ''}
              </Text>
              <Text style={styles.rankWorth}>{money(netWorth(game, p))}</Text>
            </View>
          ))}
        </View>

        {me && saved.goalId ? <GoalResult game={game} goalId={saved.goalId} meId={me.id} /> : null}
        {me && saved.ladderRung !== undefined ? (
          <Text style={[styles.sub, { color: winner?.id === me.id ? colors.good : colors.muted, marginTop: 10 }]}>
            {winner?.id === me.id
              ? `🪜 ${LADDER[saved.ladderRung].name} beaten!${
                  saved.ladderRung + 1 < LADDER.length ? ` Next: ${LADDER[saved.ladderRung + 1].name}.` : ' You topped the ladder!'
                } Unlocked the ${BOARD_THEMES[LADDER[saved.ladderRung].theme].name} board.`
              : `🪜 ${LADDER[saved.ladderRung].name} still stands. Try again!`}
          </Text>
        ) : null}

        <Text style={styles.section}>The race</Text>
        <WorthRace game={game} width={width - 80} height={120} />

        <Recap game={game} playerId={(me ?? winner ?? game.players[0]).id} onCompany={onCompany} />

        <View style={styles.buttons}>
          <Button style={{ flex: 1 }} label="Play again" onPress={onPlayAgain} />
          <Button style={{ flex: 1 }} label="Home" color={colors.panelHi} onPress={onHome} />
        </View>
      </Card>
    </Animated.View>
  )
}

function GoalResult({ game, goalId, meId }: { game: GameState; goalId: string; meId: string }) {
  const goal = goalById(goalId)
  if (!goal) return null
  const done = goal.check(game, game.players.find((p) => p.id === meId)!)
  return (
    <Text style={[styles.sub, { color: done ? colors.good : colors.muted, marginTop: 10 }]}>
      🎯 {goal.text}: {done ? 'done! ✅' : 'missed'}
    </Text>
  )
}

/** The stories behind the number: best and worst bets, swings, run-ins with the law. */
function Recap({ game, playerId, onCompany }: { game: GameState; playerId: string; onCompany: (id: string) => void }) {
  const r = recapFor(game, playerId)
  const line = (label: string, inv: Investment | null) =>
    inv ? (
      <Pressable onPress={() => onCompany(inv.companyId)} style={styles.recapRow}>
        <Text style={styles.recapLabel}>{label}</Text>
        <Text style={styles.recapValue}>
          {game.companies[inv.companyId].name}
          {inv.stake ? ' (stake)' : ''}{' '}
          <Text style={{ color: returnOf(inv) >= 0 ? colors.good : colors.bad }}>
            {returnOf(inv) >= 0 ? '+' : ''}
            {Math.round(returnOf(inv) * 100)}%
          </Text>
        </Text>
      </Pressable>
    ) : null
  const stat = (label: string, value: string) => (
    <View style={styles.recapRow}>
      <Text style={styles.recapLabel}>{label}</Text>
      <Text style={styles.recapValue}>{value}</Text>
    </View>
  )
  return (
    <View style={styles.recap}>
      <Text style={styles.section}>Your game</Text>
      {line('🏅 Best investment', r.best)}
      {line('🪦 Worst investment', r.worst)}
      {r.biggestSwing
        ? stat(
            '🎢 Biggest swing',
            `${game.companies[r.biggestSwing.companyId].name} ${r.biggestSwing.change >= 0 ? '+' : '−'}${Math.round(Math.abs(r.biggestSwing.change) * 100)}%`,
          )
        : null}
      {r.dividends ? stat('🤝 Dividends from stakes', signedMoney(r.dividends)) : null}
      {r.contractCash ? stat('📜 Contracts cashed', signedMoney(r.contractCash)) : null}
      {r.rewards ? stat('🕵️ Whistleblower rewards', signedMoney(r.rewards)) : null}
      {r.timesReported ? stat('🚨 Times you were reported', String(r.timesReported)) : null}
      {r.finesPaid ? stat('🚔 Fines paid', money(r.finesPaid)) : null}
      {r.lawsuits ? stat('⚖️ Lawsuits', signedMoney(r.lawsuits)) : null}
      {r.ipoCash ? stat('🔔 IPO cash', money(r.ipoCash)) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', borderColor: colors.gold, borderWidth: 2, paddingVertical: 20 },
  emoji: { fontSize: 56 },
  title: { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 6, textAlign: 'center' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 4 },
  worth: { color: colors.gold, fontSize: 40, fontWeight: '900', marginTop: 10, fontVariant: ['tabular-nums'] },
  ranks: { alignSelf: 'stretch', marginTop: 16, gap: 8 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rank: { color: colors.muted, fontWeight: '800', width: 16 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  rankName: { color: colors.text, fontSize: 16, fontWeight: '700', flex: 1 },
  rankWorth: { color: colors.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  section: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 18, marginBottom: 6, alignSelf: 'flex-start' },
  recap: { alignSelf: 'stretch', gap: 6 },
  recapRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  recapLabel: { color: colors.muted, fontSize: 14 },
  recapValue: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' },
})
