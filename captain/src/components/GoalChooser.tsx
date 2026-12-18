import { useEffect, useState } from 'react'
import { DEFAULT_GOAL, plannedLength, settingsForGoal, type GameGoal } from 'src/common/core/captain'
import { GoalPicker } from 'src/common/ui/GoalPicker'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors, gold } from 'src/theme'

/** Pick how new voyages are won. Numbers shown are for the Tidewell Hub; some charts differ a little. */
export function GoalChooser() {
  const [goal, setGoal] = useState<GameGoal>(DEFAULT_GOAL)
  useEffect(() => {
    loadPrefs().then((p) => p.goal && setGoal(p.goal))
  }, [])
  const change = (g: GameGoal) => {
    setGoal(g)
    savePrefs({ goal: g })
  }
  return <GoalPicker colors={colors} goal={goal} onChange={change} describe={describe} />
}

function describe(goal: GameGoal) {
  const s = settingsForGoal(goal)
  switch (goal.mode) {
    case 'classic':
      return `Richest fleet after ${s.rounds} rounds, or first to hoard ${gold(s.admiralGold ?? 0)}.`
    case 'race':
      return `First to hoard ${gold(s.admiralGold ?? 0)} wins. Usually about ${plannedLength(s.rounds, goal)} rounds.`
    case 'rounds':
      return `Richest fleet after ${s.rounds} rounds. No early win.`
  }
}
