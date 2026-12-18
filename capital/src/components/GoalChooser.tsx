import { useEffect, useState } from 'react'
import { DEFAULT_GOAL, plannedLength, settingsForGoal, type GameGoal } from 'src/common/core/capital'
import { GoalPicker } from 'src/common/ui/GoalPicker'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors, money } from 'src/theme'

/** Pick how new games are won. Numbers shown are for the Classic board; other boards differ a little. */
export function GoalChooser() {
  const [goal, setGoal] = useState<GameGoal>(DEFAULT_GOAL)
  useEffect(() => {
    loadPrefs().then((p) => p.gameGoal && setGoal(p.gameGoal))
  }, [])
  const change = async (g: GameGoal) => {
    setGoal(g)
    savePrefs({ ...(await loadPrefs()), gameGoal: g })
  }
  return <GoalPicker colors={colors} goal={goal} onChange={change} describe={describe} />
}

function describe(goal: GameGoal) {
  const s = settingsForGoal(goal)
  switch (goal.mode) {
    case 'classic':
      return `Highest net worth after ${s.lapCap} laps, or first to ${money(s.zillionaireNetWorth ?? 0)}.`
    case 'race':
      return `First to ${money(s.zillionaireNetWorth ?? 0)} net worth wins. Usually about ${plannedLength(s.lapCap, goal)} laps.`
    case 'rounds':
      return `Highest net worth after ${s.lapCap} laps. No early win.`
  }
}
