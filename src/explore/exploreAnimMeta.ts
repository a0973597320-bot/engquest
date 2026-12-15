import type { CharacterId } from '../types'

/** Special village-only NPCs (NOT part of the 8 recruitable companions or player avatar list) */
export type SpecialNpcId = 'kabutomushi'

/** All 9 actors supported by the 2.5D Explore Walking Sprite Sheet system */
export type ExploreActorId = CharacterId | SpecialNpcId

export type CardinalDir = 'down' | 'up' | 'left' | 'right'
export type MoveAnimKind = 'idle' | 'walk'

export interface ExploreSheetGridSpec {
  frameWidth: number
  frameHeight: number
  columns: number
  rows: number
  sheetWidth: number
  sheetHeight: number
}

export interface ExploreCharAnimConfig {
  id: ExploreActorId
  name: string
  jpName?: string
  role: 'companion' | 'special_npc'
  sheetUrl: string
  textureKey: string
  idleFps: number
  walkFps: number
  originX: number
  originY: number
  /** Neutral standing placeholder pastel accent color while sheetReady is false */
  placeholderColor: string
  /** Neutral standing placeholder soft cheek/badge tint */
  placeholderAccent: string
  /** Flip to true once the verified 512x1024 PNG is placed in public/assets/characters/explore/ */
  sheetReady: boolean
}

export const EXPLORE_SHEET_GRID: ExploreSheetGridSpec = {
  frameWidth: 128,
  frameHeight: 128,
  columns: 4,
  rows: 8,
  sheetWidth: 512,
  sheetHeight: 1024,
}

export interface RowAnimSpec {
  kind: MoveAnimKind
  dir: CardinalDir
  row: number
  startFrame: number
  frameCount: number
  repeat: number
}

/** Fixed 4-column × 8-row sprite sheet layout shared by all 8 companions */
export const EXPLORE_ROW_SPECS: RowAnimSpec[] = [
  { kind: 'idle', dir: 'down', row: 0, startFrame: 0, frameCount: 2, repeat: -1 },
  { kind: 'idle', dir: 'up', row: 1, startFrame: 4, frameCount: 2, repeat: -1 },
  { kind: 'idle', dir: 'left', row: 2, startFrame: 8, frameCount: 2, repeat: -1 },
  { kind: 'idle', dir: 'right', row: 3, startFrame: 12, frameCount: 2, repeat: -1 },
  { kind: 'walk', dir: 'down', row: 4, startFrame: 16, frameCount: 4, repeat: -1 },
  { kind: 'walk', dir: 'up', row: 5, startFrame: 20, frameCount: 4, repeat: -1 },
  { kind: 'walk', dir: 'left', row: 6, startFrame: 24, frameCount: 4, repeat: -1 },
  { kind: 'walk', dir: 'right', row: 7, startFrame: 28, frameCount: 4, repeat: -1 },
]

export const EXPLORE_CHAR_ANIMS: Record<ExploreActorId, ExploreCharAnimConfig> = {
  chiikawa: {
    id: 'chiikawa',
    name: '吉伊卡哇',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/chiikawa_spritesheet.png',
    textureKey: 'explore_sheet_chiikawa',
    idleFps: 2.4,
    walkFps: 7.5,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#FFF8F6',
    placeholderAccent: '#F8BBD0',
    sheetReady: true,
  },
  hachiware: {
    id: 'hachiware',
    name: '小八貓',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/hachiware_spritesheet.png',
    textureKey: 'explore_sheet_hachiware',
    idleFps: 2.6,
    walkFps: 8.2,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#F3FAFF',
    placeholderAccent: '#90CAF9',
    sheetReady: true,
  },
  usagi: {
    id: 'usagi',
    name: '烏薩奇',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/usagi_spritesheet.png',
    textureKey: 'explore_sheet_usagi',
    idleFps: 3.0,
    walkFps: 9.0,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#FFF9E2',
    placeholderAccent: '#FFD54F',
    sheetReady: true,
  },
  shisa: {
    id: 'shisa',
    name: '獅薩',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/shisa_spritesheet.png',
    textureKey: 'explore_sheet_shisa',
    idleFps: 2.5,
    walkFps: 8.0,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#FFF3E4',
    placeholderAccent: '#FFB74D',
    sheetReady: true,
  },
  kurimanju: {
    id: 'kurimanju',
    name: '栗子饅頭',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/kurimanju_spritesheet.png',
    textureKey: 'explore_sheet_kurimanju',
    idleFps: 2.0,
    walkFps: 6.8,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#F8EFE6',
    placeholderAccent: '#C59B76',
    sheetReady: true,
  },
  furuhonya: {
    id: 'furuhonya',
    name: '古本屋',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/furuhonya_spritesheet.png',
    textureKey: 'explore_sheet_furuhonya',
    idleFps: 2.2,
    walkFps: 7.4,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#FDF2F7',
    placeholderAccent: '#F48FB1',
    sheetReady: true,
  },
  momonga: {
    id: 'momonga',
    name: '小桃',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/momonga_spritesheet.png',
    textureKey: 'explore_sheet_momonga',
    idleFps: 2.8,
    walkFps: 8.6,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#F4F8FF',
    placeholderAccent: '#B3D4FC',
    sheetReady: true,
  },
  rakko: {
    id: 'rakko',
    name: '海獺師父',
    role: 'companion',
    sheetUrl: '/assets/characters/explore/rakko_spritesheet.png',
    textureKey: 'explore_sheet_rakko',
    idleFps: 2.2,
    walkFps: 7.6,
    originX: 0.5,
    originY: 0.92,
    placeholderColor: '#F5F2FA',
    placeholderAccent: '#B39DDB',
    sheetReady: true,
  },
  kabutomushi: {
    id: 'kabutomushi',
    name: '小甲蟲',
    jpName: 'カブトムシ',
    role: 'special_npc',
    sheetUrl: '/assets/characters/explore/kabutomushi_spritesheet.png',
    textureKey: 'explore_sheet_kabutomushi',
    idleFps: 2.6,
    walkFps: 8.0,
    originX: 0.5,
    originY: 0.94,
    placeholderColor: '#F5EAE2',
    placeholderAccent: '#A67856',
    sheetReady: true,
  },
}

export function isExploreSheetReady(id: ExploreActorId): boolean {
  return EXPLORE_CHAR_ANIMS[id].sheetReady
}

export function getAnimKey(id: ExploreActorId, kind: MoveAnimKind, dir: CardinalDir): string {
  return `${id}_${kind}_${dir}`
}

/**
 * Resolves isometric tile-space velocity (vtx, vty) to cardinal screen-space direction
 * with hysteresis bias so diagonal or low-speed movement never flickers.
 */
export function resolveCardinalDir(
  vtx: number,
  vty: number,
  currentDir: CardinalDir,
  speedThreshold = 0.12,
): { moving: boolean; dir: CardinalDir } {
  const speed = Math.hypot(vtx, vty)
  if (speed < speedThreshold) {
    return { moving: false, dir: currentDir }
  }
  // Convert tile velocity to actual isometric screen direction:
  // screenVx ~ (vtx - vty), screenVy ~ (vtx + vty) * 0.5
  const sx = vtx - vty
  const sy = (vtx + vty) * 0.5
  const ax = Math.abs(sx)
  const ay = Math.abs(sy)

  // Slight hysteresis (1.15x) favors keeping current axis when moving nearly 45° diagonally
  const horizBias = currentDir === 'left' || currentDir === 'right' ? 1.15 : 0.87
  if (ax * horizBias >= ay) {
    return { moving: true, dir: sx < 0 ? 'left' : 'right' }
  }
  return { moving: true, dir: sy < 0 ? 'up' : 'down' }
}
