import { MAP_COLS, MAP_ROWS } from './isoMath'

export type TerrainType = 'grass' | 'road' | 'plaza' | 'water' | 'bridge' | 'meadow' | 'forest_floor'

export type LandmarkAction =
  | 'room'
  | 'hachiware_cave'
  | 'weeding'
  | 'map'
  | 'ramen'
  | 'shop'
  | 'food_spring'

export type VillageZone = 'residential' | 'work' | 'commercial' | 'nature'

export interface BuildingSpriteSpec {
  textureKey: string
  imageUrl: string
  /** Exact drawing bounding box [x0, y0, x1, y1] from buildings_manifest.json (1024x1024 canvas) */
  bbox: [number, number, number, number]
  /** Exact foot anchor from buildings_manifest.json */
  anchorX: number
  anchorY: number
  /** Individually tuned display width in isometric world px (1024x1024 aspect 1:1) */
  displayWidth: number
}

export interface LandmarkDef {
  id: LandmarkAction
  name: string
  zone: VillageZone
  promptText: string
  /** Solid ground footprint in tile coordinates [x0, y0, x1, y1] */
  footprint: { tx0: number; ty0: number; tx1: number; ty1: number }
  /** Anchor tile for depth sorting (front-bottom ground edge of building) */
  depthAnchor: { tx: number; ty: number }
  /** Trigger zone center for interaction prompt */
  entrance: { tx: number; ty: number; radius: number }
  /** Safe return tile when exiting back to the village */
  returnTile: { tx: number; ty: number }
  /** Official Batch 1 transparent PNG building/landmark asset specification */
  sprite: BuildingSpriteSpec
  /** Fallback palette if PNG fails to load */
  roofColor: number
  wallColor: number
  accentColor: number
  badge: string
}

export interface TreeProp {
  id: string
  tx: number
  ty: number
  radius: number // trunk ground collision radius (smaller than visual canopy!)
  variant: 'round' | 'pine' | 'sakura'
}

export interface BenchProp {
  id: string
  tx: number
  ty: number
  radius: number
}

export interface FlowerProp {
  tx: number
  ty: number
  color: number
}

export interface FutureSignpost {
  id: string
  label: string
  tx: number
  ty: number
}

export const DEFAULT_SPAWN_TILE = { tx: 13.0, ty: 14.5 }

/** All 7 official EngQuest Batch 1 landmarks organized across Residential, Work, Commercial & Nature zones */
export const VILLAGE_LANDMARKS: LandmarkDef[] = [
  {
    id: 'room',
    name: '吉伊卡哇小屋',
    zone: 'residential',
    promptText: '進入「我的小屋」',
    footprint: { tx0: 5, ty0: 5, tx1: 8, ty1: 7.4 },
    depthAnchor: { tx: 6.5, ty: 7.4 },
    entrance: { tx: 7.0, ty: 8.6, radius: 1.75 },
    returnTile: { tx: 7.0, ty: 9.0 },
    sprite: {
      textureKey: 'building_home',
      imageUrl: '/assets/village/buildings/building_home.png',
      bbox: [92, 139, 931, 919],
      anchorX: 0.5,
      anchorY: 0.8975,
      displayWidth: 315,
    },
    roofColor: 0xf4a8c0,
    wallColor: 0xfff5e4,
    accentColor: 0xd97a96,
    badge: '🏠',
  },
  {
    id: 'hachiware_cave',
    name: '小八貓山洞',
    zone: 'residential',
    promptText: '拜訪「小八貓山洞」',
    footprint: { tx0: 9.2, ty0: 5.4, tx1: 11.4, ty1: 7.4 },
    depthAnchor: { tx: 10.3, ty: 7.4 },
    entrance: { tx: 10.3, ty: 8.6, radius: 1.65 },
    returnTile: { tx: 10.3, ty: 9.0 },
    sprite: {
      textureKey: 'building_hachiware_cave',
      imageUrl: '/assets/village/buildings/building_hachiware_cave.png',
      bbox: [92, 224, 931, 838],
      anchorX: 0.5,
      anchorY: 0.8184,
      displayWidth: 285,
    },
    roofColor: 0x9fa8b0,
    wallColor: 0xd9dee2,
    accentColor: 0x7c9cb8,
    badge: '🪨',
  },
  {
    id: 'weeding',
    name: '除草草原',
    zone: 'work',
    promptText: '前往「除草草原」',
    footprint: { tx0: 21, ty0: 5, tx1: 24, ty1: 7.4 },
    depthAnchor: { tx: 22.5, ty: 7.4 },
    entrance: { tx: 22.0, ty: 8.6, radius: 1.85 },
    returnTile: { tx: 22.0, ty: 9.1 },
    sprite: {
      textureKey: 'landmark_weeding',
      imageUrl: '/assets/village/buildings/landmark_weeding.png',
      bbox: [92, 276, 931, 787],
      anchorX: 0.5,
      anchorY: 0.7686,
      displayWidth: 375,
    },
    roofColor: 0x81c784,
    wallColor: 0xf2f8ec,
    accentColor: 0x4caf50,
    badge: '🌱',
  },
  {
    id: 'map',
    name: '勞動受理處',
    zone: 'work',
    promptText: '進入「勞動受理處（委託板）」',
    footprint: { tx0: 5, ty0: 12, tx1: 8.2, ty1: 14.6 },
    depthAnchor: { tx: 6.6, ty: 14.6 },
    entrance: { tx: 9.2, ty: 13.6, radius: 1.8 },
    returnTile: { tx: 9.6, ty: 13.8 },
    sprite: {
      textureKey: 'building_work_hall',
      imageUrl: '/assets/village/buildings/building_work_hall.png',
      bbox: [111, 80, 911, 919],
      anchorX: 0.5,
      anchorY: 0.8975,
      displayWidth: 345,
    },
    roofColor: 0xc58b59,
    wallColor: 0xfff3dd,
    accentColor: 0x8c5a32,
    badge: '📜',
  },
  {
    id: 'ramen',
    name: '拉麵店「郎」',
    zone: 'commercial',
    promptText: '進入拉麵店「郎」',
    footprint: { tx0: 21, ty0: 12, tx1: 24.4, ty1: 14.6 },
    depthAnchor: { tx: 22.7, ty: 14.6 },
    entrance: { tx: 20.1, ty: 13.6, radius: 1.85 },
    returnTile: { tx: 19.7, ty: 13.8 },
    sprite: {
      textureKey: 'building_ramen',
      imageUrl: '/assets/village/buildings/building_ramen.png',
      bbox: [94, 125, 929, 918],
      anchorX: 0.5,
      anchorY: 0.8965,
      displayWidth: 360,
    },
    roofColor: 0xe86b52,
    wallColor: 0xfff0d4,
    accentColor: 0xf7d147,
    badge: '🍜',
  },
  {
    id: 'shop',
    name: '鎧甲小攤販',
    zone: 'commercial',
    promptText: '逛逛「鎧甲小攤販」',
    footprint: { tx0: 6, ty0: 19, tx1: 9.2, ty1: 21.4 },
    depthAnchor: { tx: 7.6, ty: 21.4 },
    entrance: { tx: 7.8, ty: 18.1, radius: 1.8 },
    returnTile: { tx: 8.2, ty: 17.8 },
    sprite: {
      textureKey: 'building_armor_shop',
      imageUrl: '/assets/village/buildings/building_armor_shop.png',
      bbox: [92, 101, 929, 919],
      anchorX: 0.5,
      anchorY: 0.8975,
      displayWidth: 310,
    },
    roofColor: 0xf6b2c6,
    wallColor: 0xfffdf6,
    accentColor: 0xe38ba8,
    badge: '🛍️',
  },
  {
    id: 'food_spring',
    name: '美食湧出地',
    zone: 'nature',
    promptText: '探索「美食湧出地」',
    footprint: { tx0: 21, ty0: 19.2, tx1: 23.8, ty1: 21.6 },
    depthAnchor: { tx: 22.4, ty: 21.6 },
    entrance: { tx: 20.0, ty: 20.2, radius: 1.9 },
    returnTile: { tx: 19.6, ty: 20.2 },
    sprite: {
      textureKey: 'landmark_food_spring',
      imageUrl: '/assets/village/buildings/landmark_food_spring.png',
      bbox: [92, 192, 931, 871],
      anchorX: 0.5,
      anchorY: 0.8506,
      displayWidth: 335,
    },
    roofColor: 0xffd56b,
    wallColor: 0xfff8dc,
    accentColor: 0xc87d28,
    badge: '🍮',
  },
]

export const VILLAGE_TREES: TreeProp[] = [
  { id: 'tr1', tx: 3.2, ty: 4.5, radius: 0.42, variant: 'sakura' },
  { id: 'tr2', tx: 8.8, ty: 3.8, radius: 0.42, variant: 'round' },
  { id: 'tr3', tx: 15.2, ty: 4.8, radius: 0.42, variant: 'pine' },
  { id: 'tr4', tx: 25.4, ty: 4.8, radius: 0.42, variant: 'round' },
  { id: 'tr5', tx: 3.2, ty: 10.2, radius: 0.42, variant: 'round' },
  { id: 'tr6', tx: 3.2, ty: 17.2, radius: 0.42, variant: 'sakura' },
  { id: 'tr7', tx: 4.2, ty: 23.0, radius: 0.42, variant: 'pine' },
  { id: 'tr8', tx: 10.6, ty: 23.4, radius: 0.42, variant: 'round' },
  { id: 'tr9', tx: 15.4, ty: 22.8, radius: 0.42, variant: 'sakura' },
  { id: 'tr10', tx: 25.5, ty: 10.2, radius: 0.42, variant: 'pine' },
  { id: 'tr11', tx: 25.4, ty: 17.4, radius: 0.42, variant: 'round' },
  { id: 'tr12', tx: 25.2, ty: 23.2, radius: 0.42, variant: 'sakura' },
]

export const VILLAGE_BENCHES: BenchProp[] = [
  { id: 'bn1', tx: 11.4, ty: 11.8, radius: 0.45 },
  { id: 'bn2', tx: 14.8, ty: 11.8, radius: 0.45 },
  { id: 'bn3', tx: 13.0, ty: 17.0, radius: 0.45 },
]

export const VILLAGE_FLOWERS: FlowerProp[] = [
  { tx: 10.2, ty: 10.2, color: 0xf8bbd0 },
  { tx: 15.8, ty: 10.4, color: 0xffe082 },
  { tx: 10.4, ty: 16.4, color: 0xb3e5fc },
  { tx: 15.6, ty: 16.2, color: 0xf8bbd0 },
  { tx: 20.6, ty: 9.8, color: 0xffe082 },
  { tx: 24.4, ty: 9.6, color: 0xf8bbd0 },
  { tx: 11.8, ty: 6.4, color: 0xfff59d },
  { tx: 14.4, ty: 20.2, color: 0xf8bbd0 },
]

export const FUTURE_SIGNPOSTS: FutureSignpost[] = [
  { id: 'sign_training', label: '特訓場（未來擴充）', tx: 13.0, ty: 3.4 },
  { id: 'sign_forest', label: '討伐森林入口（未來擴充）', tx: 13.0, ty: 24.6 },
]

/** Builds the 28x28 declarative terrain grid (plaza, roads, river, 2 wooden bridges, meadow, forest floor). */
export function buildTerrainGrid(): TerrainType[][] {
  const grid: TerrainType[][] = Array.from({ length: MAP_ROWS }, () =>
    Array.from({ length: MAP_COLS }, () => 'grass' as TerrainType),
  )

  for (let ty = 0; ty < MAP_ROWS; ty++) {
    for (let tx = 0; tx < MAP_COLS; tx++) {
      // Northeast weeding meadow grass
      if (tx >= 20 && ty <= 10) grid[ty][tx] = 'meadow'
      // Far-south forest floor
      if (ty >= 23) grid[ty][tx] = 'forest_floor'

      // River running north-south along tx = 17..18
      if (tx === 17 || tx === 18) {
        grid[ty][tx] = 'water'
      }

      // Main north-south avenue through central plaza (tx = 12..13)
      if (tx === 12 || tx === 13) {
        if (ty >= 4 && ty <= 24) grid[ty][tx] = 'road'
      }

      // Main east-west avenues connecting all 6 landmarks (ty = 9, ty = 13..14, ty = 18..19)
      if (ty === 9 && tx >= 6 && tx <= 23) grid[ty][tx] = 'road'
      if ((ty === 13 || ty === 14) && tx >= 8 && tx <= 21) grid[ty][tx] = 'road'
      if ((ty === 18 || ty === 19) && tx >= 7 && tx <= 21) grid[ty][tx] = 'road'

      // Connector spurs to building entrances (including Hachiware Cave at tx=10, ty=8..9)
      if (tx === 7 && ty >= 8 && ty <= 19) grid[ty][tx] = 'road'
      if (tx === 10 && ty === 8) grid[ty][tx] = 'road'
      if (tx === 20 && ty >= 9 && ty <= 20) grid[ty][tx] = 'road'
      if (tx === 22 && ty >= 8 && ty <= 10) grid[ty][tx] = 'road'

      // Central Village Plaza (tx 11..15, ty 12..16)
      if (tx >= 11 && tx <= 15 && ty >= 12 && ty <= 16) {
        grid[ty][tx] = 'plaza'
      }

      // 3 Walkable Wooden Bridges over the river (tx 17..18 at ty=9, ty=13..14, ty=19..20)
      if (tx === 17 || tx === 18) {
        if (ty === 9 || ty === 13 || ty === 14 || ty === 19 || ty === 20) {
          grid[ty][tx] = 'bridge'
        }
      }
    }
  }
  return grid
}

export const TERRAIN_GRID = buildTerrainGrid()

/** Pure collision test used by both Player and NPCs (map bounds, water, buildings, tree trunks, benches). */
export function isPositionBlocked(tx: number, ty: number, actorRadius = 0.34): boolean {
  // 1. World boundary guard
  if (tx < 1.3 || ty < 1.3 || tx > MAP_COLS - 1.5 || ty > MAP_ROWS - 1.5) return true

  // 2. River water check (sample 4 perimeter points so actor never steps into water; bridges are walkable!)
  const samples = [
    [tx, ty],
    [tx + actorRadius, ty],
    [tx - actorRadius, ty],
    [tx, ty + actorRadius],
    [tx, ty - actorRadius],
  ]
  for (const [sx, sy] of samples) {
    const gx = Math.floor(sx)
    const gy = Math.floor(sy)
    if (gx < 0 || gy < 0 || gx >= MAP_COLS || gy >= MAP_ROWS) return true
    if (TERRAIN_GRID[gy][gx] === 'water') return true
  }

  // 3. Solid building footprints
  for (const lm of VILLAGE_LANDMARKS) {
    const f = lm.footprint
    if (
      tx + actorRadius > f.tx0 &&
      tx - actorRadius < f.tx1 &&
      ty + actorRadius > f.ty0 &&
      ty - actorRadius < f.ty1
    ) {
      return true
    }
  }

  // 4. Tree trunk collision (ground circle only; canopy does not block!)
  for (const tr of VILLAGE_TREES) {
    if (Math.hypot(tx - tr.tx, ty - tr.ty) < tr.radius + actorRadius) return true
  }

  // 5. Bench collision
  for (const bn of VILLAGE_BENCHES) {
    if (Math.hypot(tx - bn.tx, ty - bn.ty) < bn.radius + actorRadius) return true
  }

  return false
}

/** Finds nearest landmark entrance within interaction radius. */
export function findNearbyLandmark(tx: number, ty: number): LandmarkDef | null {
  let best: LandmarkDef | null = null
  let bestDist = Infinity
  for (const lm of VILLAGE_LANDMARKS) {
    const d = Math.hypot(tx - lm.entrance.tx, ty - lm.entrance.ty)
    if (d <= lm.entrance.radius && d < bestDist) {
      best = lm
      bestDist = d
    }
  }
  return best
}
