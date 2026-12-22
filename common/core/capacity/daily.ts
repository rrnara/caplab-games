// The daily puzzle: one of the plan levels with new supplies and targets, the same for everyone on a date.
// Built from a random setting of its controls (so it's always solvable), then checked to have few answers.
import { createRng, pick, seedFromString } from '../rng'
import { controls, grade, interactive, replay, settingCount, solvePlan, startSettings } from './engine'
import { LEVELS } from './levels'
import type { Level, Node } from './types'

const TEMPLATES = () => LEVELS.filter((l) => !interactive(l) && controls(l).filter((c) => !c.fixed).length >= 2)

export function makeDaily(dateKey: string): Level {
  const rng = createRng(seedFromString(`capacity-daily:${dateKey}`))
  for (let attempt = 0; attempt < 200; attempt++) {
    const base = pick(TEMPLATES(), rng)
    // New supplies; buckets made roomy while the targets are found (they're sized to the target after).
    const nodes: Node[] = base.nodes.map((n) =>
      n.kind === 'source' ? { ...n, supply: pick([8, 12, 16, 20], rng) } : n.kind === 'bucket' ? { ...n, cap: 999 } : { ...n },
    )
    const draft: Level = { ...base, nodes, solution: { set: {}, live: [] } }
    const set: Record<string, number> = {}
    for (const c of controls(draft)) if (!c.fixed) set[c.id] = Math.floor(rng.next() * settingCount(c))
    const s = replay(draft, { ...startSettings(draft), ...set }, [])
    if (s.burst.length) continue
    const fills = nodes.filter((n) => n.kind === 'bucket').map((n) => s.fill[n.id])
    if (fills.some((f) => f < 2)) continue
    const level: Level = {
      ...draft,
      id: `daily-${dateKey}`,
      name: `${base.name}, remixed`,
      tip: 'Today’s puzzle: a familiar network with new amounts. Plan it, then press Go.',
      nodes: nodes.map((n) => {
        if (n.kind !== 'bucket') return n
        const target = Math.round(s.fill[n.id] * 4) / 4
        return { ...n, target, cap: Math.max(target + 4, Math.ceil(target * 1.6)) }
      }),
      solution: { set, live: [] },
    }
    if (grade(level, replay(level, startSettings(level), [])).stars === 3) continue
    if (solvePlan(level).length > 2) continue
    return level
  }
  return LEVELS[0]
}
