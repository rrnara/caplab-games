import { Canvas, Path } from '@shopify/react-native-skia'
import { useMemo } from 'react'
import type { GameState } from 'src/common/core/capital'
import { playerColors } from 'src/theme'

/** Every player's net worth over the game, one line each. */
export function WorthRace({ game, width, height }: { game: GameState; width: number; height: number }) {
  const paths = useMemo(() => {
    const log = game.worthLog
    if (log.length < 2) return []
    const all = log.flat()
    const min = Math.min(0, ...all)
    const max = Math.max(...all) * 1.05
    const x = (i: number) => 4 + (i / (log.length - 1)) * (width - 8)
    const y = (v: number) => height - 4 - ((v - min) / (max - min || 1)) * (height - 8)
    return game.players.map((_, pi) => log.map((row, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(row[pi])}`).join(' '))
  }, [game.worthLog, game.players, width, height])
  return (
    <Canvas style={{ width, height }}>
      {paths.map((d, i) => (
        <Path key={i} path={d} style="stroke" strokeWidth={3} strokeJoin="round" color={playerColors[i]} />
      ))}
    </Canvas>
  )
}
