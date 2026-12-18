// Choose how a game is won (classic, race, fixed length) and how long it runs. Shared by the apps;
// each passes its own colours, its own wording, and where the choice is saved.
import * as Haptics from 'expo-haptics'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { GOAL_LABEL, GOAL_LENGTHS, GOAL_MODES, LENGTH_LABEL, type GameGoal } from '../core/goal'
import type { SkinColors } from './puzzles/skin'

interface Props {
  colors: SkinColors
  goal: GameGoal
  onChange: (goal: GameGoal) => void
  /** One line on what this goal means in this game, e.g. "First to 800g wins". */
  describe: (goal: GameGoal) => string
}

export function GoalPicker({ colors, goal, onChange, describe }: Props) {
  const set = (g: GameGoal) => {
    Haptics.selectionAsync()
    onChange(g)
  }
  const chip = (on: boolean) => [styles.chip, { borderColor: on ? colors.gold : colors.border, backgroundColor: on ? colors.panelHi : colors.panel }]
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.muted }]}>
        Goal · <Text style={{ color: colors.text }}>{`${GOAL_LABEL[goal.mode].emoji} ${GOAL_LABEL[goal.mode].name} · ${LENGTH_LABEL[goal.length]}`}</Text>
      </Text>
      <Text style={[styles.blurb, { color: colors.muted }]}>{describe(goal)}</Text>
      <View style={styles.row}>
        {GOAL_MODES.map((mode) => (
          <Pressable key={mode} onPress={() => set({ ...goal, mode })} style={chip(goal.mode === mode)}>
            <Text style={[styles.chipText, { color: colors.text }]}>
              {GOAL_LABEL[mode].emoji} {GOAL_LABEL[mode].name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {GOAL_LENGTHS.map((length) => (
          <Pressable key={length} onPress={() => set({ ...goal, length })} style={chip(goal.length === length)}>
            <Text style={[styles.chipText, { color: colors.text }]}>{LENGTH_LABEL[length]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  blurb: { fontSize: 13 },
  row: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, borderWidth: 2, borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  chipText: { fontSize: 13, fontWeight: '800' },
})
