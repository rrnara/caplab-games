import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import {
  baseDefenseOf,
  CARDS,
  cellEmoji,
  cellName,
  knownGarrison,
  PERILS,
  playerById,
  PUZZLE_NAMES,
  shieldsOwned,
  supportOf,
  TUNING,
  type GameState,
  type Player,
  type Trap,
} from 'src/common/core/capture'
import { colorOf, colors, displayName, gold } from 'src/theme'
import { Button } from './ui'

export const trapText = (t: Trap) => `${PUZZLE_NAMES[t.kind].emoji} ${PUZZLE_NAMES[t.kind].name} ${'★'.repeat(t.difficulty)}`

interface Props {
  game: GameState
  cell: number
  /** The person looking (sees their own garrisons and scouting). */
  viewer: Player | null
  onMarch?: () => void
  onGarrison?: () => void
  onScout?: () => void
  onClose: () => void
}

/** What's known about one square, with what can be done there right now. */
export function CellInfo({ game, cell, viewer, onMarch, onGarrison, onScout, onClose }: Props) {
  const c = game.cells[cell]
  const owner = c.owner ? playerById(game, c.owner) : null
  const g = knownGarrison(game, c, viewer)
  const lines: string[] = []
  if (c.terrain === 'peril') {
    const P = PERILS[c.peril!]
    lines.push(`Defense ${P.defense} · prize: ${P.prize}`)
    if (c.peril === 'dragon') lines.push('🐉 It prowls to a new lair each round.')
    lines.push(`Fight it with: ${trapText({ kind: P.puzzle, difficulty: P.difficulty })}`)
    lines.push('Beat it to claim the square and the treasure.')
  } else {
    const income = TUNING.income[c.terrain]
    lines.push(`${income ? `+${gold(income)} a turn · ` : ''}${TUNING.landScore[c.terrain]} land`)
    if (c.terrain === 'tower') lines.push(`🗼 +${TUNING.towerStep} to every roll for its owner (up to +${TUNING.towerMax}).`)
    if (owner) {
      const support = supportOf(game, cell)
      lines.push(`Defense ${baseDefenseOf(game, cell)}${support ? ` (incl. +${support} from neighbours)` : ''}${g.present ? ' + garrison' : ''}`)
      if (g.present && g.shield) {
        const S = CARDS[g.shield]
        lines.push(`${g.scouted ? '🔍 Scouted: ' : ''}${S.emoji} ${S.name} (+${S.power})${g.trap ? ` · 🪤 ${trapText(g.trap)}` : ' · no trap'}`)
      } else if (g.present) {
        const owned = shieldsOwned(game, owner)
          .map((s) => CARDS[s].emoji)
          .join(' ')
        lines.push(`❔ Face-down garrison, maybe with a trap. ${owner.name} owns: ${owned}`)
      }
      if (c.fort !== undefined) lines.push(`🏰 Fortification ${c.fort}/${TUNING.fortMax}. Siege it down to 0 to capture it.`)
      else if (c.terrain === 'kingdom') {
        const founder = playerById(game, c.kingdomOf!)
        lines.push(`👑 ${founder.name === 'You' ? 'Your' : `${founder.name}’s`} fallen capital: still counts as a capital.`)
      }
    } else lines.push('Unclaimed: stop here to claim it.')
  }
  return (
    <Animated.View entering={FadeIn} style={[styles.card, owner && { borderColor: colorOf(game, owner.id) }]}>
      <View style={styles.head}>
        <Text style={styles.title}>
          {cellEmoji(c)} {cellName(c)}
          {owner ? <Text style={{ color: colorOf(game, owner.id) }}> · {displayName(owner)}</Text> : null}
        </Text>
        <Text style={styles.close} onPress={onClose}>
          ✕
        </Text>
      </View>
      {lines.map((l, i) => (
        <Text key={i} style={styles.line}>
          {l}
        </Text>
      ))}
      <View style={styles.buttons}>
        {onMarch ? <Button style={{ flex: 1 }} label="March here" onPress={onMarch} /> : null}
        {onGarrison ? <Button style={{ flex: 1 }} label={g.present ? 'Change garrison 🛡️' : 'Garrison 🛡️'} color={colors.calm} onPress={onGarrison} /> : null}
        {onScout ? <Button style={{ flex: 1 }} label={`Scout 🔍 ${gold(TUNING.scoutCost)}`} color={colors.calm} onPress={onScout} /> : null}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.panel, borderRadius: 14, borderWidth: 2, borderColor: colors.border, padding: 12, gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 16, fontWeight: '900', flex: 1 },
  close: { color: colors.muted, fontSize: 18, paddingHorizontal: 6 },
  line: { color: colors.text, fontSize: 13 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 6 },
})
