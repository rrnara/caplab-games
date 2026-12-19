import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated'
import {
  dangerAt,
  explainHunch,
  ranking,
  roundTurns,
  TILE_INFO,
  tokenLabel,
  TOKENS,
  turnsLeft,
  type Action,
  type GameState,
  type Hunch,
  type MoveOption,
  type Player,
} from 'src/common/core/captive'
import type { Stats } from 'src/game/storage'
import { colorOf, colors, displayName, tokenColor } from 'src/theme'
import { Dice } from './Dice'
import { Button, Card } from './ui'

const short = (p: Player) => displayName(p)

/** Everyone's score, who's on turn, and who's already been caught. */
export function ScoreBar({ game }: { game: GameState }) {
  const playing = game.phase.kind === 'awaitRoll' || game.phase.kind === 'choose'
  return (
    <View style={styles.scoreRow}>
      {game.players.map((p, i) => {
        const on = playing && game.current === i
        return (
          <View key={p.id} style={[styles.scoreChip, { borderColor: on ? colorOf(game, p.id) : colors.border }, on && { backgroundColor: colors.panelHi }]}>
            <Text style={[styles.scoreName, { color: colorOf(game, p.id) }]} numberOfLines={1}>
              {short(p)}
            </Text>
            <Text style={styles.score}>
              {p.score}
              <Text style={styles.status}>{p.caught ? '  🎯' : '  🌙'}</Text>
            </Text>
          </View>
        )
      })}
    </View>
  )
}

/** The viewer's secret: which token they protect tonight. */
export function SecretCard({ game, me }: { game: GameState; me: Player }) {
  const t = me.fugitive
  return (
    <View style={[styles.secret, { borderColor: me.caught ? colors.bad : tokenColor(t) }]}>
      <Text style={{ fontSize: 26 }}>{me.caught ? '🎯' : TOKENS[t].emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.secretLabel}>{game.players.filter((p) => !p.persona).length > 1 ? `${me.name}’s secret` : 'Your secret'}</Text>
        <Text style={styles.secretText}>
          {me.caught ? `Hunter: ${TOKENS[t].name} was caught. Catch the others!` : `You’re hiding the ${TOKENS[t].name} ⭐`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.dawn}>🌙 {turnsLeft(game)}</Text>
        <Text style={styles.dawnLabel}>moves to dawn</Text>
      </View>
    </View>
  )
}

/** Tokens caught tonight, face up. */
export function LampRow({ game }: { game: GameState }) {
  const out = game.tokens.filter((t) => t.out)
  if (!out.length) return null
  return (
    <View style={styles.lampRow}>
      <Text style={styles.lampTitle}>🔦 Caught tonight</Text>
      {out.map((t) => {
        const owner = t.ownerId ? game.players.find((p) => p.id === t.ownerId) : null
        return (
          <Animated.View entering={ZoomIn} key={t.id} style={[styles.caughtChip, { borderColor: owner ? colorOf(game, owner.id) : colors.border }]}>
            <Text style={styles.caughtText}>
              {TOKENS[t.id].emoji} {owner ? short(owner) : 'decoy'}
            </Text>
          </Animated.View>
        )
      })}
    </View>
  )
}

function hunchText(game: GameState, h: Hunch | undefined, mine: number | null, token: number) {
  if (token === mine) return { text: 'yours ⭐', color: colors.gold }
  if (!h || h.known) return null
  const [pid, p] = Object.entries(h.owner).sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
  if (h.decoy >= p) return { text: `decoy? ${Math.round(h.decoy * 100)}%`, color: colors.muted }
  const who = game.players.find((x) => x.id === pid)
  return who ? { text: `${short(who)}? ${Math.round(p * 100)}%`, color: colorOf(game, pid) } : null
}

/** Roll, then pick a token: the main control. */
export function ActionPanel(props: {
  game: GameState
  me: Player | null
  busy: boolean
  rolling: boolean
  dice: number | null
  selected: number | null
  hunches: Hunch[] | null
  mine: number | null
  onSelect: (t: number) => void
  onWhy: (t: number) => void
  dispatch: (a: Action) => void
}) {
  const { game, me, busy, rolling, dice, selected, hunches, mine, onSelect, onWhy, dispatch } = props
  const ph = game.phase
  const mover = game.players[game.current]
  if (ph.kind !== 'awaitRoll' && ph.kind !== 'choose') return null

  if (!me) {
    return (
      <Card style={styles.row}>
        <Dice value={dice} rolling={rolling} size={44} />
        <Text style={[styles.waiting, { color: colorOf(game, mover.id) }]}>
          {displayName(mover)} {ph.kind === 'choose' ? `rolled ${ph.roll} and is choosing…` : 'is rolling…'}
        </Text>
      </Card>
    )
  }
  if (ph.kind === 'awaitRoll') {
    return (
      <Card style={styles.row}>
        <Dice value={dice} rolling={rolling} size={52} />
        <Button style={{ flex: 1 }} big label="Roll 🎲" disabled={busy} onPress={() => dispatch({ type: 'roll' })} />
      </Card>
    )
  }
  const L = game.tiles.length
  const pick = ph.options.find((o) => o.token === selected)
  return (
    <Card style={{ gap: 8 }}>
      <View style={styles.row}>
        <Dice value={ph.roll} rolling={false} size={40} />
        <Text style={styles.chooseTitle}>Push any token {ph.roll}</Text>
      </View>
      {ph.options.map((o) => (
        <OptionRow key={o.token} game={game} o={o} on={o.token === selected} hint={hunchText(game, hunches?.[o.token], mine, o.token)} onPress={() => onSelect(o.token)} onWhy={() => onWhy(o.token)} L={L} />
      ))}
      <Button
        big
        label={pick ? `Push ${tokenLabel(pick.token)}` : 'Tap a token to push'}
        color={pick ? (pick.token === mine && pick.catchChance > 0 ? colors.bad : colors.gold) : colors.panelHi}
        disabled={!pick || busy}
        onPress={() => pick && dispatch({ type: 'move', token: pick.token })}
      />
    </Card>
  )
}

function OptionRow(props: { game: GameState; o: MoveOption; on: boolean; hint: { text: string; color: string } | null; onPress: () => void; onWhy: () => void; L: number }) {
  const { game, o, on, hint, onPress, onWhy, L } = props
  const from = game.tokens[o.token].pos
  const danger = o.caught ? 1 : dangerAt(game.tiles, Math.min(o.to, L - 1))
  let where: string
  if (o.caught) where = o.land >= L ? 'under the Lamp!' : `${TILE_INFO[o.tile].emoji} to the Lamp!`
  else if (o.tile === 'fog') where = `🌫️ ${L - o.fog![1]} or ${o.fog![0] >= L ? 'Lamp' : L - o.fog![0]} steps`
  else where = `${o.tile !== 'street' ? TILE_INFO[o.tile].emoji + ' ' : ''}${L - o.to} steps left`
  return (
    <Pressable onPress={onPress} style={[styles.opt, on && { borderColor: tokenColor(o.token), backgroundColor: colors.panelHi }]}>
      <Text style={{ fontSize: 22 }}>{TOKENS[o.token].emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.optName}>
          {TOKENS[o.token].name}
          <Text style={styles.optFrom}> · {L - from} → </Text>
          <Text style={{ color: o.caught ? colors.bad : o.catchChance ? colors.warn : danger > 0.45 ? colors.warn : colors.text }}>{where}</Text>
        </Text>
        {o.bumps !== undefined ? <Text style={styles.optNote}>💥 bumps {TOKENS[o.bumps].emoji} back {game.bump}</Text> : null}
      </View>
      {hint ? (
        <Pressable onPress={hint.text.startsWith('yours') ? onPress : onWhy} hitSlop={8} style={styles.hintBox}>
          <Text style={[styles.hint, { color: hint.color }]}>{hint.text}</Text>
          {hint.text.startsWith('yours') ? null : <Text style={styles.why}>why?</Text>}
        </Pressable>
      ) : null}
    </Pressable>
  )
}

/** Public facts about one token, plus the viewer's hunch. */
export function TokenCard(props: {
  game: GameState
  token: number
  hunch: Hunch | null
  mine: number | null
  viewerId: string | null
  why: boolean
  onToggleWhy: () => void
  onClose: () => void
}) {
  const { game, token, hunch, mine, viewerId, why, onToggleWhy, onClose } = props
  const t = game.tokens[token]
  const L = game.tiles.length
  const pushes: Record<string, { n: number; squares: number }> = {}
  for (const h of game.history) {
    if (h.token !== token) continue
    const e = (pushes[h.playerId] ??= { n: 0, squares: 0 })
    e.n++
    e.squares += h.to - h.before[token]
  }
  const owner = t.ownerId !== undefined ? (t.ownerId ? game.players.find((p) => p.id === t.ownerId) : null) : undefined
  return (
    <Animated.View entering={FadeInDown.duration(200)}>
      <Card style={{ gap: 6, borderColor: tokenColor(token) }}>
        <View style={styles.row}>
          <Text style={{ fontSize: 26 }}>{TOKENS[token].emoji}</Text>
          <Text style={styles.cardTitle}>
            {TOKENS[token].name}
            {token === mine ? '  ⭐ yours' : ''}
          </Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
        <Text style={styles.line}>
          {t.out ? (owner ? `Caught: ${short(owner)}’s fugitive.` : 'Caught: a decoy.') : `${L - t.pos} steps from the Lamp · ${Math.round(dangerAt(game.tiles, t.pos) * 100)}% danger`}
        </Text>
        <Text style={styles.sub}>Pushed tonight by</Text>
        {Object.keys(pushes).length ? (
          game.players
            .filter((p) => pushes[p.id])
            .map((p) => (
              <Text key={p.id} style={styles.line}>
                <Text style={{ color: colorOf(game, p.id), fontWeight: '800' }}>{short(p)}</Text> ×{pushes[p.id].n} ({pushes[p.id].squares >= 0 ? '+' : ''}
                {pushes[p.id].squares} squares)
              </Text>
            ))
        ) : (
          <Text style={styles.line}>Nobody yet.</Text>
        )}
        {hunch && !hunch.known ? (
          <>
            <Text style={styles.sub}>🕵️ Your hunch</Text>
            {[...Object.entries(hunch.owner), ['decoy', hunch.decoy] as [string, number]]
              .sort((a, b) => b[1] - a[1])
              .map(([pid, p]) => {
                const who = game.players.find((x) => x.id === pid)
                const color = who ? colorOf(game, pid) : colors.muted
                return (
                  <View key={pid} style={styles.barRow}>
                    <Text style={[styles.barLabel, { color }]} numberOfLines={1}>
                      {who ? short(who) : 'Decoy'}
                    </Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.bar, { width: `${Math.round(p * 100)}%`, backgroundColor: color }]} />
                    </View>
                    <Text style={styles.barPct}>{Math.round(p * 100)}%</Text>
                  </View>
                )
              })}
            <Pressable onPress={onToggleWhy} hitSlop={8}>
              <Text style={styles.whyToggle}>{why ? 'Hide reasoning ▴' : 'Why? See the reasoning ▾'}</Text>
            </Pressable>
            {why ? <Reasoning game={game} token={token} viewerId={viewerId} /> : null}
          </>
        ) : null}
      </Card>
    </Animated.View>
  )
}

/** The moves behind a hunch, strongest first, plus what's known for sure. */
function Reasoning({ game, token, viewerId }: { game: GameState; token: number; viewerId: string | null }) {
  const { facts, reasons } = explainHunch(game, viewerId, token)
  return (
    <Animated.View entering={FadeIn.duration(200)} style={{ gap: 6 }}>
      {reasons.length ? (
        reasons.map((r, i) => {
          const more = r.weight > 0
          const name = game.players.find((p) => p.id === r.playerId)!.name
          return (
            <View key={i} style={styles.reason}>
              <Text style={[styles.reasonArrow, { color: more ? colorOf(game, r.playerId) : colors.muted }]}>{more ? '▲' : '▼'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.reasonText}>{r.text}</Text>
                <Text style={[styles.reasonTag, { color: more ? colorOf(game, r.playerId) : colors.muted }]}>
                  {more ? `More likely ${name}’s` : `Less likely ${name}’s`}
                  {Math.abs(r.weight) > 1.2 ? ' (strong)' : ''}
                </Text>
              </View>
            </View>
          )
        })
      ) : (
        <Text style={styles.reasonText}>No telling moves yet: every hidden player is equally likely.</Text>
      )}
      {facts.map((f, i) => (
        <Text key={`f${i}`} style={styles.fact}>
          · {f}
        </Text>
      ))}
      <Text style={styles.fact}>The computer players read the table the same way, so a bluff fools them too.</Text>
    </Animated.View>
  )
}

export function EventFeed({ game }: { game: GameState }) {
  const events = game.events.filter((e) => e.round === game.round).slice(-7).reverse()
  if (!events.length) return null
  return (
    <Card style={{ gap: 4 }}>
      {events.map((e, i) => (
        <Text key={game.events.length - i} style={[styles.event, i === 0 && { color: colors.text }, (e.kind === 'catch' || e.kind === 'own') && { color: colors.gold }]}>
          {e.playerId ? <Text style={{ color: colorOf(game, e.playerId) }}>● </Text> : null}
          {e.text}
        </Text>
      ))}
    </Card>
  )
}

/** Dawn: every owner revealed, the night's points, and the standings. */
export function RoundOver({ game, onNext }: { game: GameState; onNext: () => void }) {
  const ph = game.phase
  if (ph.kind !== 'roundOver') return null
  const last = game.round >= game.settings.rounds
  return (
    <Animated.View entering={FadeIn.duration(300)}>
      <Card style={{ gap: 8, borderColor: colors.gold }}>
        <Text style={styles.dawnTitle}>🌅 Dawn · night {game.round} of {game.settings.rounds}</Text>
        <Text style={styles.sub}>Who was hiding whom</Text>
        {game.tokens.map((t) => {
          const pid = ph.owners[t.id]
          const p = pid ? game.players.find((x) => x.id === pid) : null
          return (
            <View key={t.id} style={styles.revealRow}>
              <Text style={{ fontSize: 20 }}>{TOKENS[t.id].emoji}</Text>
              <Text style={styles.revealName}>{TOKENS[t.id].name}</Text>
              <Text style={[styles.revealOwner, { color: p ? colorOf(game, p.id) : colors.muted }]}>{p ? short(p) : 'decoy'}</Text>
              <Text style={styles.revealFate}>{t.out ? '🔦 caught' : p ? '🌅 escaped' : '·'}</Text>
            </View>
          )
        })}
        <Text style={styles.sub}>Tonight</Text>
        {ranking(game).map((p) => {
          const sc = ph.scores.find((x) => x.playerId === p.id)!
          return (
            <View key={p.id} style={styles.revealRow}>
              <Text style={[styles.revealName, { color: colorOf(game, p.id), flex: 1 }]}>{short(p)}</Text>
              <Text style={styles.pts}>{sc.survive ? `🌅 +${sc.survive}` : ''}</Text>
              <Text style={styles.pts}>{sc.catches ? `🔦 +${sc.catches}` : ''}</Text>
              <Text style={styles.total}>{p.score}</Text>
            </View>
          )
        })}
        <Button big label={last ? 'Final standings 🏆' : `Night ${game.round + 1} 🌙`} onPress={onNext} />
      </Card>
    </Animated.View>
  )
}

export function GameOver({ game, stats, onHome, onAgain }: { game: GameState; stats: Stats | null; onHome: () => void; onAgain: () => void }) {
  const order = ranking(game)
  const people = game.players.filter((p) => !p.persona)
  const won = people.some((p) => p.id === order[0].id)
  return (
    <Animated.View entering={ZoomIn.springify().damping(14)}>
      <Card style={{ gap: 8, borderColor: colors.gold }}>
        <Text style={styles.overEmoji}>{won ? '🏆' : '🌅'}</Text>
        <Text style={styles.overTitle}>{people.length === 1 ? (won ? 'You win!' : `${order[0].name} wins`) : `${order[0].name} wins!`}</Text>
        {order.map((p, i) => (
          <View key={p.id} style={styles.revealRow}>
            <Text style={styles.rank}>{i + 1}</Text>
            <Text style={[styles.revealName, { color: colorOf(game, p.id), flex: 1 }]}>{displayName(p)}</Text>
            <Text style={styles.pts}>
              🌅{p.stats.survived} 🔦{p.stats.catches}
            </Text>
            <Text style={styles.total}>{p.score}</Text>
          </View>
        ))}
        {stats ? (
          <Text style={styles.sub}>
            {stats.wins}/{stats.played} matches won · {stats.catches} catches · escaped {stats.survived} of {stats.nights} nights
          </Text>
        ) : null}
        <View style={styles.row}>
          <Button style={{ flex: 1 }} label="New match" onPress={onAgain} />
          <Button style={{ flex: 1 }} label="Home" color={colors.panelHi} onPress={onHome} />
        </View>
      </Card>
    </Animated.View>
  )
}

export const nightProgress = (game: GameState) => game.turn / roundTurns(game)

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreRow: { flexDirection: 'row', gap: 6 },
  scoreChip: { flex: 1, backgroundColor: colors.panel, borderRadius: 10, borderWidth: 2, paddingVertical: 5, paddingHorizontal: 6 },
  scoreName: { fontSize: 11, fontWeight: '800' },
  score: { color: colors.text, fontSize: 18, fontWeight: '900' },
  status: { fontSize: 12 },
  secret: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.panel, borderRadius: 14, borderWidth: 2, padding: 10 },
  secretLabel: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  secretText: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 1 },
  dawn: { color: colors.calm, fontSize: 18, fontWeight: '900' },
  dawnLabel: { color: colors.muted, fontSize: 10 },
  lampRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  lampTitle: { color: colors.gold, fontSize: 12, fontWeight: '800' },
  caughtChip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.panel },
  caughtText: { color: colors.text, fontSize: 12, fontWeight: '700' },
  waiting: { flex: 1, fontSize: 15, fontWeight: '800' },
  chooseTitle: { color: colors.text, fontSize: 17, fontWeight: '900', flex: 1 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, padding: 8 },
  optName: { color: colors.text, fontSize: 14, fontWeight: '800' },
  optFrom: { color: colors.muted, fontWeight: '600' },
  optNote: { color: colors.muted, fontSize: 12, marginTop: 1 },
  hint: { fontSize: 11, fontWeight: '800', maxWidth: 92, textAlign: 'right' },
  hintBox: { alignItems: 'flex-end' },
  why: { color: colors.calm, fontSize: 10, fontWeight: '800', textDecorationLine: 'underline' },
  whyToggle: { color: colors.calm, fontSize: 13, fontWeight: '800', marginTop: 4 },
  reason: { flexDirection: 'row', gap: 8, backgroundColor: colors.panelHi, borderRadius: 10, padding: 8 },
  reasonArrow: { fontSize: 14, fontWeight: '900', marginTop: 1 },
  reasonText: { color: colors.text, fontSize: 13, lineHeight: 18 },
  reasonTag: { fontSize: 11, fontWeight: '800', marginTop: 2 },
  fact: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '900', flex: 1 },
  close: { color: colors.muted, fontSize: 18, fontWeight: '900' },
  line: { color: colors.text, fontSize: 14 },
  sub: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 96, fontSize: 13, fontWeight: '800' },
  barTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.panelHi, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
  barPct: { color: colors.muted, fontSize: 12, width: 36, textAlign: 'right' },
  event: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  dawnTitle: { color: colors.gold, fontSize: 20, fontWeight: '900' },
  revealRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  revealName: { color: colors.text, fontSize: 15, fontWeight: '800', width: 90 },
  revealOwner: { flex: 1, fontSize: 14, fontWeight: '800' },
  revealFate: { color: colors.muted, fontSize: 13 },
  pts: { color: colors.muted, fontSize: 13, minWidth: 44, textAlign: 'right' },
  total: { color: colors.text, fontSize: 18, fontWeight: '900', width: 36, textAlign: 'right' },
  overEmoji: { fontSize: 54, textAlign: 'center' },
  overTitle: { color: colors.gold, fontSize: 26, fontWeight: '900', textAlign: 'center' },
  rank: { color: colors.muted, fontSize: 16, fontWeight: '900', width: 18 },
})
