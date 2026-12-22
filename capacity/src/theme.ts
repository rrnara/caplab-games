import type { ChapterId } from 'src/common/core/capacity'

export const colors = {
  bg: '#1F6FA8',
  page: '#EEF5FA',
  panel: '#FFFFFF',
  panelHi: '#E3EEF6',
  border: '#CFDFEA',
  text: '#16304A',
  muted: '#6A8396',
  water: '#3BA7E0',
  waterDeep: '#1F7FB8',
  good: '#22A86B',
  bad: '#E5484D',
  warn: '#F0A53A',
  gold: '#F5B700',
  ink: '#22384D',
}

/** Each chapter's scene: backdrop, pipe metal, containers and text colours on the board. */
export interface ChapterLook {
  board: string
  dot: string
  accent: string
  /** Backdrop gradient, top to bottom. */
  sky: [string, string]
  /** The strip the buckets stand on. */
  ground: [string, string]
  pipe: { body: string; dark: string; shine: string }
  /** Bucket metal or clay: edge, middle (lit), and rim. */
  pail: { edge: string; mid: string; rim: string }
  text: string
  muted: string
  dark: boolean
}

export const CHAPTER_LOOK: Record<ChapterId, ChapterLook> = {
  1: {
    board: '#FBF3E8',
    dot: '#EBDCC7',
    accent: '#E07A3F',
    sky: ['#FFF8EE', '#F3E4CF'],
    ground: ['#C8925F', '#9A6638'],
    pipe: { body: '#CF8A55', dark: '#6E3B1C', shine: '#FFD3AE' },
    pail: { edge: '#8E9BA7', mid: '#F4F7FA', rim: '#6C7884' },
    text: '#3B2614',
    muted: '#86684F',
    dark: false,
  },
  2: {
    board: '#EAF4DF',
    dot: '#D3E6C2',
    accent: '#4E9A5A',
    sky: ['#D8F0FF', '#CBEBB5'],
    ground: ['#8A5A36', '#5E3A1F'],
    pipe: { body: '#3FAA52', dark: '#17582A', shine: '#A9F0B0' },
    pail: { edge: '#A9502A', mid: '#F0A272', rim: '#83391B' },
    text: '#1C3520',
    muted: '#4F6B52',
    dark: false,
  },
  3: {
    board: '#14253A',
    dot: '#1F3753',
    accent: '#5B9BD5',
    sky: ['#17304C', '#0B1828'],
    ground: ['#2A3C50', '#1A2838'],
    pipe: { body: '#A7B8C8', dark: '#2E3D4C', shine: '#F2F7FB' },
    pail: { edge: '#56636F', mid: '#C9D1D8', rim: '#3B4651' },
    text: '#EAF3FC',
    muted: '#93AAC2',
    dark: true,
  },
}

/** Water colours: light surface, deep body, and the glow around flowing water. */
export const WATER = { light: '#6FD3FF', mid: '#2FA8EC', deep: '#1773C2', glow: '#7FDBFF' }

/** The turn-based chapters: a pantry shelf for the jugs, a green hillside for the canal. */
export interface VesselLook {
  sky: [string, string]
  ground: [string, string]
  /** Glass, or the stone of the lock walls. */
  wall: string
  wallDark: string
  accent: string
  card: string
  cardEdge: string
  text: string
  muted: string
}

export const VESSEL_LOOK: Record<4 | 5, VesselLook> = {
  4: {
    sky: ['#FFF7EC', '#F2E2C8'],
    ground: ['#B9824F', '#7C4F2B'],
    wall: '#DCEBF5',
    wallDark: '#7D93A6',
    accent: '#C86B3C',
    card: '#FCEFE2',
    cardEdge: '#EBCFB4',
    text: '#3B2614',
    muted: '#86684F',
  },
  5: {
    sky: ['#BFE6FF', '#EAF7FF'],
    ground: ['#6CBF5B', '#3A7F35'],
    wall: '#A9A39A',
    wallDark: '#5F5A53',
    accent: '#2F8F6B',
    card: '#E2F2E6',
    cardEdge: '#B8DABF',
    text: '#1C3520',
    muted: '#4F6B52',
  },
}
