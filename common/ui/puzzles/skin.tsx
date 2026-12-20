// A puzzle "skin": the same seven puzzles, dressed for each game. Captain plays them at sea
// (fuses, reefs, signal flags…); Capital plays them on Wall Street (wiring deals, timing the market…).
import { createContext, useContext } from 'react'
import type { PuzzleKind } from '../../core/puzzles'

export interface SkinColors {
  bg: string
  panel: string
  panelHi: string
  border: string
  text: string
  muted: string
  gold: string
  good: string
  bad: string
  warn: string
}

export interface PuzzleSkin {
  colors: SkinColors
  /** How this game writes a price (hint costs): "20g", "$50". */
  cost: (n: number) => string
  /** What each puzzle is called in this game, and the one-line how-to. */
  names: Record<PuzzleKind, { name: string; emoji: string; how: string }>
  fuse: { start: string; end: string; done: string; rope: string; lit: string; board: string; tile: string; tileBorder: string }
  reef: { mover: string; block: string; goal: string; water: string; blockCell: string; line: string }
  /** 'flags': maritime signal flags. 'ticker': coloured stock tickers. 'colors': colour tiles with shapes. */
  flags: { style: 'flags' | 'ticker' | 'colors'; watch: string }
  gunner: { target: string; fire: string; sky: string; ground: string; sight: string; band: string; hit: string; miss: string; slow: string }
  pairs: { symbols: string[]; back: string; backColor: string; frontColor: string }
  /** Spot it: 12 symbols and 6 tile colours; `find` introduces the target ("Find this crate"). */
  spot: { symbols: string[]; colors: string[]; find: string }
  /** Count (uses the spot symbols and colours): what one tile is called, plural ("crates"). */
  count: { noun: string }
}

/** Tile colours for Spot it and Count, chosen to stay distinct at a glance, and their names for questions. */
export const SPOT_PALETTE = ['#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#B983FF', '#F2F2F2']
export const SPOT_COLOR_NAMES = ['red', 'yellow', 'green', 'blue', 'purple', 'white']

const SkinContext = createContext<PuzzleSkin | null>(null)
export const PuzzleSkinProvider = SkinContext.Provider

export function useSkin(): PuzzleSkin {
  const skin = useContext(SkinContext)
  if (!skin) throw new Error('Puzzle views need a PuzzleSkinProvider')
  return skin
}

/** Styles that depend on the skin, built once per skin. */
export function makeStyleHook<T>(make: (c: SkinColors, skin: PuzzleSkin) => T): () => T {
  const cache = new WeakMap<PuzzleSkin, T>()
  return () => {
    const skin = useSkin()
    let styles = cache.get(skin)
    if (!styles) {
      styles = make(skin.colors, skin)
      cache.set(skin, styles)
    }
    return styles
  }
}
