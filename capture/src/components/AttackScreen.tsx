import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  actingPlayer,
  attackDamage,
  attackPuzzle,
  attackSeed,
  attackChance,
  baseDefenseOf,
  CARDS,
  defendPuzzle,
  defendSeed,
  siegeExpect,
  cellEmoji,
  cellName,
  hintsAffordable,
  kingdomsHeld,
  knownGarrison,
  needFor,
  PERILS,
  playerById,
  raidLoot,
  sureWin,
  TUNING,
  weaponsOf,
  type Action,
  type AttackMode,
  type GameState,
  type Player,
} from 'src/common/core/capture'
import { PuzzleHost, QUALITY_LABEL } from 'src/common/ui/puzzles/PuzzleHost'
import { TIPS } from 'src/game/guide'
import { colorOf, colors, displayName, gold } from 'src/theme'
import { trapText } from './CellInfo'
import { CoachTip, useTips } from './Guide'
import { Button } from './ui'

interface Props {
  game: GameState
  busy: boolean
  dispatch: (a: Action) => void
}

const MODE_INFO: Record<AttackMode, { emoji: string; name: string }> = {
  raid: { emoji: '🏴', name: 'Raid' },
  conquer: { emoji: '⚔️', name: 'Conquer' },
  siege: { emoji: '🏰', name: 'Siege' },
  peril: { emoji: '🗡️', name: 'Fight' },
}

/** Full-screen attack: shown when a person lands somewhere worth fighting for, and for the result. */
export function AttackScreen({ game, busy, dispatch }: Props) {
  const ph = game.phase
  // A blow that ends the game stays on screen until the person closes it, then the standings show.
  const [endSeen, setEndSeen] = useState(false)
  const finalBlow =
    ph.kind === 'gameOver' && !!game.lastAttack && [game.lastAttack.attackerId, game.lastAttack.defenderId].some((id) => id && !playerById(game, id).persona)
  useEffect(() => {
    if (ph.kind !== 'gameOver') setEndSeen(false)
  }, [ph.kind])
  const visible = ((ph.kind === 'land' || ph.kind === 'attackOver' || ph.kind === 'defend') && !actingPlayer(game).persona) || (finalBlow && !endSeen)
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
        {visible ? <Body key={`${game.turn}-${ph.kind}`} game={game} busy={busy} dispatch={dispatch} onClose={() => setEndSeen(true)} /> : null}
      </GestureHandlerRootView>
    </Modal>
  )
}

function Body({ game, busy, dispatch, onClose }: Props & { onClose: () => void }) {
  const ph = game.phase
  const me = actingPlayer(game)
  const cell =
    ph.kind === 'land' ? ph.cell : ph.kind === 'attackOver' ? ph.result.cell : ph.kind === 'defend' ? ph.pending.cell : (game.lastAttack?.cell ?? 0)
  const c = game.cells[cell]
  const owner = c.owner ? playerById(game, c.owner) : null
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>
          {cellEmoji(c)} {cellName(c)}
        </Text>
        {owner ? (
          <Text style={[styles.owner, { color: colorOf(game, owner.id) }]}>held by {displayName(owner)}</Text>
        ) : (
          <Text style={styles.owner}>a peril</Text>
        )}
        {ph.kind === 'attackOver' || ph.kind === 'gameOver' ? (
          <Result game={game} busy={busy} dispatch={dispatch} onClose={onClose} />
        ) : ph.kind === 'defend' ? (
          <Defend game={game} me={me} busy={busy} dispatch={dispatch} />
        ) : (
          <Plan game={game} me={me} cell={cell} busy={busy} dispatch={dispatch} />
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function Plan({ game, me, cell, busy, dispatch }: Props & { me: Player; cell: number }) {
  const ph = game.phase
  const { width } = useWindowDimensions()
  const options = ph.kind === 'land' ? ph.options : []
  const [mode, setMode] = useState<AttackMode | null>(options.length === 1 ? options[0] : null)
  const [weapon, setWeapon] = useState<string | null>(null)
  const tips = useTips()
  const c = game.cells[cell]
  const g = knownGarrison(game, c, me)
  const known = g.shield ? CARDS[g.shield].power : null

  // Committed: the trap (or the weapon's own puzzle) is revealed and must be solved.
  if (mode && weapon) {
    const { trap, trapped } = attackPuzzle(game, cell, weapon, mode)
    const W = CARDS[weapon]
    const [cr, ok, mi] = (['crit', 'ok', 'miss'] as const).map((q) => attackDamage(weapon, q, mode))
    return (
      <Animated.View entering={FadeIn} style={{ gap: 10 }}>
        {trapped ? (
          <Animated.View entering={ZoomIn.springify()} style={styles.sprung}>
            <Text style={styles.sprungTitle}>🪤 Trap sprung!</Text>
            <Text style={styles.sprungText}>
              {playerById(game, c.owner!).name} set {trapText(trap)} for anyone attacking here.
            </Text>
          </Animated.View>
        ) : null}
        <View style={styles.puzzle}>
          <PuzzleHost
            kind={trap.kind}
            difficulty={trap.difficulty}
            seed={attackSeed(game, cell)}
            size={width - 56}
            stakes={`${W.emoji} ${W.name}: ${cr} / ${ok} / ${mi} damage`}
            hintCost={TUNING.hintCost}
            hintBudget={hintsAffordable(me)}
            onDone={(quality, hints) => dispatch({ type: 'attack', mode, cardId: weapon, quality, ...(hints ? { hints } : {}) })}
          />
        </View>
      </Animated.View>
    )
  }

  const base = baseDefenseOf(game, cell)
  const defenseText =
    mode === 'siege'
      ? `Walls: ${c.fort} fortification. Damage past the garrison${g.present ? (known !== null ? ` (blocks ${Math.floor(known * TUNING.siegeShield)})` : ' (❔ hidden: blocks half its shield)') : ''} comes off the walls.`
      : `Defense ${base}${g.present ? (known !== null ? ` + ${known} garrison = ${base + known}` : ' + ❔ hidden garrison') : ''}`

  return (
    <Animated.View entering={FadeIn} style={{ gap: 10 }}>
      {tips.isNew('attack') ? <CoachTip tip={TIPS.attack} onDismiss={() => tips.dismiss('attack')} /> : null}
      <Text style={styles.info}>{defenseText}</Text>
      {g.present && g.shield ? (
        <Text style={styles.info}>
          {g.scouted ? '🔍 Scouted' : '👁️ Revealed'}: {CARDS[g.shield].emoji} {CARDS[g.shield].name}
          {g.trap ? ` · 🪤 ${trapText(g.trap)}` : ' · no trap'}
        </Text>
      ) : g.present ? (
        <Text style={styles.info}>❔ A face-down garrison. It may hide a trap: you’ll see which puzzle only after you commit a weapon.</Text>
      ) : null}

      {options.length > 1 ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.prompt}>Raid or conquer?</Text>
          {options.map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[styles.option, mode === m && styles.on]}>
              <Text style={styles.optTitle}>
                {MODE_INFO[m].emoji} {MODE_INFO[m].name}
              </Text>
              <Text style={styles.muted}>
                {m === 'raid'
                  ? `Needs ${Math.round(TUNING.raidShare * 100)}% of the defense. Carry off about ${gold(raidLoot(c))}. Missing costs nothing.`
                  : `Needs the full defense. Take the square and ${gold(TUNING.conquerPlunder * TUNING.landScore[c.terrain])}. Fail and you lose the weapon card.`}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {mode ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.prompt}>Choose a weapon</Text>
          {weaponsOf(me).map((id) => {
            const W = CARDS[id]
            const dmg = (['crit', 'ok', 'miss'] as const).map((q) => attackDamage(id, q, mode))
            const walk = sureWin(game, cell, mode, id)
            const chance = mode === 'siege' ? null : attackChance(game, me, cell, mode, id)
            const expect = mode === 'siege' ? siegeExpect(game, me, cell, id) : null
            const need =
              mode === 'peril' ? PERILS[c.peril!].defense : mode === 'siege' ? null : needFor(base + (known ?? 0), mode)
            return (
              <Pressable
                key={id}
                disabled={busy}
                onPress={() => (walk ? dispatch({ type: 'attack', mode, cardId: id }) : setWeapon(id))}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.cardEmoji}>{W.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <View style={styles.cardHead}>
                    <Text style={styles.cardName}>
                      {W.name} <Text style={styles.power}>⚔️ {W.power}</Text>
                    </Text>
                    {chance !== null ? (
                      <Text style={[styles.chance, { color: chance >= 0.65 ? colors.good : chance >= 0.35 ? colors.warn : colors.bad }]}>{Math.round(chance * 100)}%</Text>
                    ) : (
                      <Text style={[styles.chance, { color: colors.gold }]}>~−{expect!.toFixed(1)}</Text>
                    )}
                  </View>
                  <Text style={styles.muted}>
                    🌟{dmg[0]} ✅{dmg[1]} 💢{dmg[2]} damage
                    {need !== null ? ` · need ${need}${g.present && known === null ? '+❔' : ''}` : ''}
                  </Text>
                  <Text style={styles.cardPuzzle}>
                    {walk
                      ? '✓ Walks in: no fight needed'
                      : mode === 'peril'
                        ? `Puzzle: ${trapText({ kind: PERILS[c.peril!].puzzle, difficulty: PERILS[c.peril!].difficulty })}`
                        : g.present && g.trap === undefined
                          ? 'Puzzle: the trap (if any), else its own'
                          : g.trap
                            ? `Puzzle: ${trapText(g.trap)} (trap)`
                            : `Puzzle: ${trapText(attackPuzzle(game, cell, id, mode).trap)}`}
                  </Text>
                </View>
              </Pressable>
            )
          })}
        </View>
      ) : null}
      <Button label="Hold back" sub="Leave it be and go to the market" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'leave' })} />
    </Animated.View>
  )
}

/** A computer ruler is attacking your garrison: solve your Shield's puzzle to hold the line. */
function Defend({ game, me, busy, dispatch }: Props & { me: Player }) {
  const ph = game.phase
  const { width } = useWindowDimensions()
  const [ready, setReady] = useState(false)
  const tips = useTips()
  if (ph.kind !== 'defend') return null
  const { cell, mode, cardId, quality } = ph.pending
  const c = game.cells[cell]
  const attacker = game.players[game.current]
  const W = CARDS[cardId]
  const S = CARDS[c.garrison!.shield]
  const puzzle = defendPuzzle(game, cell)
  const mult = TUNING.qualityMult
  const dmg = attackDamage(cardId, quality, mode)
  const scaled = (q: 'crit' | 'ok' | 'miss') => Math.round(S.power * mult[q])
  return (
    <Animated.View entering={FadeIn} style={{ gap: 10 }}>
      {tips.isNew('defend') ? <CoachTip tip={TIPS.defend} onDismiss={() => tips.dismiss('defend')} /> : null}
      <Animated.View entering={ZoomIn.springify()} style={styles.sprung}>
        <Text style={styles.sprungTitle}>⚠️ {displayName(attacker)} attacks!</Text>
        <Text style={styles.sprungText}>
          {MODE_INFO[mode].emoji} {MODE_INFO[mode].name} with {W.emoji} {W.name} ({QUALITY_LABEL[quality].emoji} {QUALITY_LABEL[quality].text}): {dmg} damage
          {mode === 'siege' ? ' at your walls' : ` vs your defense of ${baseDefenseOf(game, cell)} + garrison`}.
        </Text>
      </Animated.View>
      <Text style={styles.info}>
        Hold the line with your {S.emoji} {S.name}: 🌟 counts {mode === 'siege' ? Math.floor(scaled('crit') * TUNING.siegeShield) : scaled('crit')}, ✅{' '}
        {mode === 'siege' ? Math.floor(scaled('ok') * TUNING.siegeShield) : scaled('ok')}, 💢 {mode === 'siege' ? Math.floor(scaled('miss') * TUNING.siegeShield) : scaled('miss')}.
      </Text>
      {ready ? (
        <View style={styles.puzzle}>
          <PuzzleHost
            kind={puzzle.kind}
            difficulty={puzzle.difficulty}
            seed={defendSeed(game, cell)}
            size={width - 56}
            stakes={`${S.emoji} ${S.name} ×${mult.crit} / ×${mult.ok} / ×${mult.miss}`}
            hintCost={TUNING.hintCost}
            hintBudget={hintsAffordable(me)}
            onDone={(q, hints) => dispatch({ type: 'defend', quality: q, ...(hints ? { hints } : {}) })}
          />
        </View>
      ) : (
        <Button big label={`Hold the line: ${trapText(puzzle)}`} color={colors.gold} disabled={busy} onPress={() => setReady(true)} />
      )}
    </Animated.View>
  )
}

function Result({ game, busy, dispatch, onClose }: Props & { onClose: () => void }) {
  const ph = game.phase
  const r = ph.kind === 'attackOver' ? ph.result : ph.kind === 'gameOver' ? game.lastAttack : null
  if (!r) return null
  const over = ph.kind === 'gameOver'
  const next = over ? (
    <Button label="See the final standings 👑" color={colors.gold} onPress={onClose} />
  ) : null
  const W = CARDS[r.cardId]
  const c = game.cells[r.cell]
  let title = ''
  const lines: string[] = []
  const me = over ? (game.players.find((p) => !p.persona && (p.id === r.attackerId || p.id === r.defenderId)) ?? actingPlayer(game)) : actingPlayer(game)
  const defending = r.defenderId === me.id && r.attackerId !== me.id
  if (defending) {
    const a = playerById(game, r.attackerId)
    title = r.success ? `💢 ${a.name} broke through` : `🛡️ You held the line!`
    lines.push(`Your garrison held ${r.defendQ ? `${QUALITY_LABEL[r.defendQ].emoji} ${QUALITY_LABEL[r.defendQ].text.toLowerCase()}` : ''}: it counted ${r.defense}${r.mode === 'siege' ? ' against the hit' : ''}. ${a.name} dealt ${r.mode === 'siege' && r.quality ? attackDamage(r.cardId, r.quality, 'siege') : r.damage}.`)
    if (r.mode === 'raid' && r.success) lines.push(`They carried off ${gold(r.gold)}.`)
    if (r.mode === 'conquer' && r.success) lines.push(`The square is theirs, and ${gold(r.gold)} with it.`)
    if (r.mode === 'siege') lines.push(r.fortLeft === 0 ? 'Your capital has fallen!' : `Your walls: ${r.fortLeft} left.`)
    if (r.cardLost) lines.push(`They lost their ${CARDS[r.cardId].name}.`)
    if (r.spikes) lines.push(`🪤 They fell into your spiked pit: +${gold(r.spikes)}.`)
    return (
      <Animated.View entering={FadeInDown.springify()} style={[styles.result, { borderColor: r.success ? colors.bad : colors.good }]}>
        <Text style={styles.resultTitle}>{title}</Text>
        {lines.map((l, i) => (
          <Text key={i} style={styles.resultText}>
            {l}
          </Text>
        ))}
        {next ?? <Button label="Back to the map" color={colors.gold} disabled={busy} onPress={() => dispatch({ type: 'ack' })} />}
      </Animated.View>
    )
  }
  if (r.mode === 'peril') title = r.success ? `🏆 Victory! +${gold(r.gold)}` : '💢 Driven back'
  else if (r.mode === 'raid') title = r.success ? `🏴 Raid! +${gold(r.gold)}` : '🛡️ The raid failed'
  else if (r.mode === 'conquer') title = r.success ? '⚔️ Conquered!' : '💀 The assault failed'
  else title = r.fortLeft === 0 ? '👑 The capital falls!' : r.success ? `🏰 Walls battered: −${r.damage}` : '🛡️ The walls hold'
  if (r.quality) lines.push(`${W.emoji} ${W.name}: ${QUALITY_LABEL[r.quality].emoji} ${QUALITY_LABEL[r.quality].text}${r.puzzle ? ` at ${trapText(r.puzzle)}${r.trapped ? ' (their trap)' : ''}` : ''}`)
  else lines.push(`${W.emoji} ${W.name}: walked in unopposed.`)
  if (r.mode === 'siege') {
    const raw = r.quality ? attackDamage(r.cardId, r.quality, 'siege') : r.damage
    lines.push(`${raw} damage${r.defense ? ` − ${r.defense} garrison` : ''} = ${r.damage} off the walls${r.fortLeft ? `. ${r.fortLeft} left.` : '.'}`)
  }
  else if (r.quality) lines.push(`${r.damage} damage vs ${r.defense} needed.`)
  if (r.shield) lines.push(`Revealed garrison: ${CARDS[r.shield].emoji} ${CARDS[r.shield].name} (+${CARDS[r.shield].power})${r.success && r.mode !== 'raid' ? ', destroyed' : ''}.`)
  if (r.mode === 'conquer' && r.success && r.gold) lines.push(`Plunder: ${gold(r.gold)}.`)
  if (r.mode === 'siege' && r.fortLeft === 0) lines.push(`You seize ${gold(r.gold)} from their treasury, plus a ${gold(r.bounty ?? 0)} bounty.`)
  if (r.prize) lines.push(`Prize: ${CARDS[r.prize].emoji} ${CARDS[r.prize].name}!`)
  if (r.mode === 'siege' && r.fortLeft) lines.push('Careful: anyone can finish off weakened walls. Repairs start if no one attacks for a turn.')
  if (r.cardLost) lines.push(`Your ${W.name} was lost in the fighting.`)
  if (r.spikes) lines.push(`🪤 Spiked pit! You paid ${gold(r.spikes)}.`)
  return (
    <Animated.View entering={FadeInDown.springify()} style={[styles.result, { borderColor: r.success ? colors.good : colors.bad }]}>
      <Text style={styles.resultTitle}>{title}</Text>
      {lines.map((l, i) => (
        <Text key={i} style={styles.resultText}>
          {l}
        </Text>
      ))}
      {c.terrain === 'kingdom' && c.owner === r.attackerId ? <Text style={styles.resultText}>👑 You now hold {kingdomsHeld(game, r.attackerId)} capitals.</Text> : null}
      {next ?? <Button label="Continue to the market" color={colors.gold} disabled={busy} onPress={() => dispatch({ type: 'ack' })} />}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  owner: { color: colors.muted, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  info: { color: colors.text, fontSize: 14 },
  prompt: { color: colors.gold, fontSize: 17, fontWeight: '900', marginTop: 4 },
  option: { backgroundColor: colors.panel, borderRadius: 12, padding: 12, borderWidth: 2, borderColor: colors.border, gap: 2 },
  on: { borderColor: colors.gold, backgroundColor: colors.panelHi },
  optTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
  muted: { color: colors.muted, fontSize: 13 },
  card: { flexDirection: 'row', gap: 12, backgroundColor: colors.panelHi, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.border },
  cardEmoji: { fontSize: 30 },
  cardName: { color: colors.text, fontSize: 16, fontWeight: '900', flex: 1 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chance: { fontSize: 18, fontWeight: '900' },
  power: { color: colors.gold, fontSize: 14 },
  cardPuzzle: { color: colors.calm, fontSize: 12, fontWeight: '700', marginTop: 4 },
  sprung: { backgroundColor: '#5A1E1E', borderRadius: 14, padding: 12, borderWidth: 2, borderColor: colors.bad },
  sprungTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  sprungText: { color: colors.text, fontSize: 14 },
  puzzle: { backgroundColor: colors.panel, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.border },
  result: { backgroundColor: colors.panel, borderRadius: 16, padding: 16, gap: 8, borderWidth: 2 },
  resultTitle: { color: colors.text, fontSize: 22, fontWeight: '900' },
  resultText: { color: colors.text, fontSize: 15 },
})
