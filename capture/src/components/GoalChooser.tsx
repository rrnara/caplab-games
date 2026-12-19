import { useEffect, useState } from 'react'
import { DEFAULT_GOAL, plannedLength, settingsForGoal, type GameGoal } from 'src/common/core/capture'
import { GoalPicker } from 'src/common/ui/GoalPicker'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors } from 'src/theme'

/** Pick how new campaigns are won. Land targets shown are for three rulers. */
export function GoalChooser() {
  const [goal, setGoal] = useState<GameGoal>(DEFAULT_GOAL)
  const [realm, setRealm] = useState<string | undefined>()
  useEffect(() => {
    loadPrefs().then((p) => {
      if (p.goal) setGoal(p.goal)
      setRealm(p.realm === 'random' ? undefined : p.realm)
    })
  }, [])
  const change = (g: GameGoal) => {
    setGoal(g)
    savePrefs({ goal: g })
  }
  return <GoalPicker colors={colors} goal={goal} onChange={change} describe={(g) => describe(g, realm)} />
}

function describe(goal: GameGoal, realm?: string) {
  const s = settingsForGoal(goal, 3, realm)
  switch (goal.mode) {
    case 'classic':
      return `Hold two capitals, reach ${s.landTarget} land, or have the most land after ${s.rounds} rounds.`
    case 'race':
      return `First to two capitals or ${s.landTarget} land. Usually about ${plannedLength(s.rounds, goal)} rounds.`
    case 'rounds':
      return `Most land after ${s.rounds} rounds. No early win, even with two capitals.`
  }
}
