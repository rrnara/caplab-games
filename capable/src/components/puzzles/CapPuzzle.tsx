// Any Capable puzzle: the five shared ones go through the shared PuzzleHost, the rest through
// OwnHost. Either way the result comes back with Capable's hint rule applied.
import { capForHints, isShared, type CapKind, type Difficulty, type Quality } from 'src/common/core/capable'
import { PuzzleHost } from 'src/common/ui/puzzles/PuzzleHost'
import { OwnHost } from './OwnHost'

interface Props {
  kind: CapKind
  difficulty: Difficulty
  seed: number
  size: number
  onDone: (q: Quality, hints: number) => void
}

export function CapPuzzle({ kind, difficulty, seed, size, onDone }: Props) {
  if (isShared(kind))
    return <PuzzleHost kind={kind} difficulty={difficulty} seed={seed} size={size} hintCost={0} hintBudget={3} onDone={(q, h) => onDone(capForHints(q, h), h)} />
  return <OwnHost kind={kind} difficulty={difficulty} seed={seed} size={size} onDone={onDone} />
}
