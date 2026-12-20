import { useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  CARDS,
  cellEmoji,
  cellName,
  PUZZLE_KINDS,
  recordOf,
  PUZZLE_NAMES,
  DIFFICULTY,
  suggestTrap,
  trapCost,
  TUNING,
  type Action,
  type Difficulty,
  type GameState,
  type Player,
  type PuzzleKind,
} from 'src/common/core/capture'
import { colorOf, colors, displayName, gold } from 'src/theme'
import { Button } from './ui'

interface Props {
  game: GameState
  me: Player
  cell: number | null
  onClose: () => void
  dispatch: (a: Action) => void
}

/** Place a face-down Shield on a square and choose the trap any attacker must solve. */
export function GarrisonSheet({ game, me, cell, onClose, dispatch }: Props) {
  return (
    <Modal visible={cell !== null} animationType="slide" onRequestClose={onClose}>
      {cell !== null ? <Body key={cell} game={game} me={me} cell={cell} onClose={onClose} dispatch={dispatch} /> : null}
    </Modal>
  )
}

function Body({ game, me, cell, onClose, dispatch }: Props & { cell: number }) {
  const c = game.cells[cell]
  const current = c.garrison
  const choices = [...new Set([...(current ? [current.shield] : []), ...me.shields])]
  const [shield, setShield] = useState<string | null>(current?.shield ?? choices.sort((a, b) => CARDS[b].power - CARDS[a].power)[0] ?? null)
  const [kind, setKind] = useState<PuzzleKind | null>(current ? (current.trap?.kind ?? null) : suggestTrap(game, me).kind)
  const [difficulty, setDifficulty] = useState<Difficulty>(current?.trap?.difficulty ?? 1)
  const rivals = game.players.filter((p) => p.id !== me.id)
  const trap = kind ? { kind, difficulty } : null
  const cost = trapCost(trap)
  const tip = suggestTrap(game, me)
  const unchanged = current && shield === current.shield && JSON.stringify(trap) === JSON.stringify(current.trap) && !current.revealed

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>
          🛡️ Garrison: {cellEmoji(c)} {cellName(c)}
        </Text>
        <Text style={styles.sub}>When a computer rival attacks here you’ll defend live, solving your shield’s puzzle. Rivals see that this square is guarded, but not which shield or trap. An attack reveals both, so re-set a sprung garrison to hide it again.</Text>

        <Text style={styles.section}>Shield (adds to defense)</Text>
        {choices.length ? (
          choices.map((id) => {
            const S = CARDS[id]
            const on = shield === id
            return (
              <Pressable key={id} onPress={() => setShield(id)} style={[styles.option, on && styles.on]}>
                <Text style={styles.optTitle}>
                  {S.emoji} {S.name} <Text style={styles.power}>+{S.power}</Text>
                  {current?.shield === id ? <Text style={styles.muted}> (here now)</Text> : null}
                </Text>
                <Text style={styles.muted}>{S.text}</Text>
                <Text style={styles.defendWith}>
                  Defend live with {PUZZLE_NAMES[S.puzzle!].emoji} {PUZZLE_NAMES[S.puzzle!].name} {'★'.repeat(DIFFICULTY[S.tier])}
                </Text>
              </Pressable>
            )
          })
        ) : (
          <Text style={styles.muted}>No spare shields. Buy one at the market.</Text>
        )}

        <Text style={styles.section}>Trap: the puzzle attackers must solve</Text>
        <Pressable onPress={() => setKind(null)} style={[styles.option, !kind && styles.on]}>
          <Text style={styles.optTitle}>No trap</Text>
          <Text style={styles.muted}>Attackers play their own weapon’s puzzle.</Text>
        </Pressable>
        {PUZZLE_KINDS.map((k) => {
          const P = PUZZLE_NAMES[k]
          return (
            <Pressable key={k} onPress={() => setKind(k)} style={[styles.option, kind === k && styles.on]}>
              <Text style={styles.optTitle}>
                {P.emoji} {P.name}
                {tip.kind === k ? <Text style={styles.suggest}>{`  ⭐ ${tip.rival ? `${tip.rival.name} fumbles this` : 'suggested'}`}</Text> : null}
              </Text>
              {rivals.map((r) => {
                const h = recordOf(r, k)
                const n = h.crit + h.ok + h.miss
                return (
                  <Text key={r.id} style={[styles.record, { color: colorOf(game, r.id) }]}>
                    {displayName(r)}: {n ? `🌟${h.crit} ✅${h.ok} 💢${h.miss}` : 'never tried'}
                  </Text>
                )
              })}
            </Pressable>
          )
        })}
        {kind ? (
          <View style={styles.diffRow}>
            {([1, 2, 3] as Difficulty[]).map((d) => (
              <Pressable key={d} onPress={() => setDifficulty(d)} style={[styles.diff, difficulty === d && styles.on]}>
                <Text style={styles.optTitle}>{'★'.repeat(d)}</Text>
                <Text style={styles.muted}>{TUNING.trapCost[d] ? gold(TUNING.trapCost[d]) : 'free'}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Button
          big
          label={current ? 'Re-set garrison' : 'Place garrison'}
          sub={cost ? `Trap costs ${gold(cost)} · you have ${gold(me.gold)}` : undefined}
          disabled={!shield || me.gold < cost || !!unchanged}
          onPress={() => {
            dispatch({ type: 'garrison', cell, shield: shield!, trap })
            onClose()
          }}
        />
        <Button label="Cancel" color={colors.muted} onPress={onClose} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 8, paddingBottom: 40 },
  title: { color: colors.text, fontSize: 22, fontWeight: '900' },
  sub: { color: colors.muted, fontSize: 13 },
  section: { color: colors.gold, fontSize: 13, fontWeight: '900', textTransform: 'uppercase', marginTop: 8 },
  option: { backgroundColor: colors.panel, borderRadius: 12, padding: 10, borderWidth: 2, borderColor: colors.border, gap: 2 },
  on: { borderColor: colors.gold, backgroundColor: colors.panelHi },
  optTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  power: { color: colors.gold },
  muted: { color: colors.muted, fontSize: 12 },
  record: { fontSize: 12, fontWeight: '700' },
  suggest: { color: colors.gold, fontSize: 12, fontWeight: '800' },
  defendWith: { color: colors.calm, fontSize: 12, fontWeight: '700' },
  diffRow: { flexDirection: 'row', gap: 8 },
  diff: { flex: 1, alignItems: 'center', backgroundColor: colors.panel, borderRadius: 12, padding: 10, borderWidth: 2, borderColor: colors.border },
})
