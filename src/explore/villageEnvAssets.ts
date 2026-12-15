/**
 * Official Batch 2 Village Environment Asset Registry (19 transparent RGBA 1024x1024 PNGs).
 * Anchors and bounding boxes strictly mirror public/assets/village/environment/environment_manifest.json.
 * Overview images (environment_batch2_overview.png, paths_stitching_test.png) are intentionally excluded
 * from runtime loading and PWA caching.
 */

export type EnvAssetId =
  | 'tree_round_green'
  | 'tree_round_pink'
  | 'tree_small_green'
  | 'streetlamp_wood'
  | 'streetlamp_warm'
  | 'bench_wood'
  | 'flower_patch_pink'
  | 'flower_patch_yellow'
  | 'flower_patch_white'
  | 'bush_round'
  | 'rock_cluster'
  | 'signpost_direction'
  | 'notice_board'
  | 'fence_segment'
  | 'stepping_stones'
  | 'path_straight'
  | 'path_corner'
  | 'path_t_junction'
  | 'path_crossroad'

export interface EnvAssetSpec {
  id: EnvAssetId
  fileName: string
  category: 'trees' | 'props' | 'paths'
  imageUrl: string
  textureKey: string
  /** Exact normalized ground anchor from environment_manifest.json */
  anchorX: number
  anchorY: number
  /** Full 1024x1024 canvas display size in isometric world px (proportionally tuned to 76px actors & 315px buildings) */
  displaySize: number
}

/**
 * Exact isometric path diamond scale:
 * Each path PNG is 1024x1024 with a 960x480 isometric diamond centered at (512, 512).
 * Our Phaser map tile is TILE_W = 128, TILE_H = 64.
 * 1024 * (128 / 960) = 136.5333px (+1px anti-seam overlap = 137.6px) maps the 960x480 diamond onto 128x64 seamlessly.
 */
export const PATH_TILE_DISPLAY_SIZE = 137.6

export const ENV_ASSETS: Record<EnvAssetId, EnvAssetSpec> = {
  tree_round_green: {
    id: 'tree_round_green',
    fileName: 'tree_round_green.png',
    category: 'trees',
    imageUrl: '/assets/village/environment/trees/tree_round_green.png',
    textureKey: 'env_tree_round_green',
    anchorX: 0.499,
    anchorY: 0.8975,
    displaySize: 230,
  },
  tree_round_pink: {
    id: 'tree_round_pink',
    fileName: 'tree_round_pink.png',
    category: 'trees',
    imageUrl: '/assets/village/environment/trees/tree_round_pink.png',
    textureKey: 'env_tree_round_pink',
    anchorX: 0.499,
    anchorY: 0.8975,
    displaySize: 230,
  },
  tree_small_green: {
    id: 'tree_small_green',
    fileName: 'tree_small_green.png',
    category: 'trees',
    imageUrl: '/assets/village/environment/trees/tree_small_green.png',
    textureKey: 'env_tree_small_green',
    anchorX: 0.4995,
    anchorY: 0.8975,
    displaySize: 210,
  },
  streetlamp_wood: {
    id: 'streetlamp_wood',
    fileName: 'streetlamp_wood.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/streetlamp_wood.png',
    textureKey: 'env_streetlamp_wood',
    anchorX: 0.439,
    anchorY: 0.8906,
    displaySize: 185,
  },
  streetlamp_warm: {
    id: 'streetlamp_warm',
    fileName: 'streetlamp_warm.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/streetlamp_warm.png',
    textureKey: 'env_streetlamp_warm',
    anchorX: 0.439,
    anchorY: 0.8906,
    displaySize: 185,
  },
  bench_wood: {
    id: 'bench_wood',
    fileName: 'bench_wood.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/bench_wood.png',
    textureKey: 'env_bench_wood',
    anchorX: 0.499,
    anchorY: 0.7167,
    displaySize: 160,
  },
  flower_patch_pink: {
    id: 'flower_patch_pink',
    fileName: 'flower_patch_pink.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/flower_patch_pink.png',
    textureKey: 'env_flower_patch_pink',
    anchorX: 0.4995,
    anchorY: 0.7077,
    displaySize: 128,
  },
  flower_patch_yellow: {
    id: 'flower_patch_yellow',
    fileName: 'flower_patch_yellow.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/flower_patch_yellow.png',
    textureKey: 'env_flower_patch_yellow',
    anchorX: 0.4995,
    anchorY: 0.7077,
    displaySize: 128,
  },
  flower_patch_white: {
    id: 'flower_patch_white',
    fileName: 'flower_patch_white.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/flower_patch_white.png',
    textureKey: 'env_flower_patch_white',
    anchorX: 0.4995,
    anchorY: 0.7077,
    displaySize: 128,
  },
  bush_round: {
    id: 'bush_round',
    fileName: 'bush_round.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/bush_round.png',
    textureKey: 'env_bush_round',
    anchorX: 0.4995,
    anchorY: 0.8311,
    displaySize: 128,
  },
  rock_cluster: {
    id: 'rock_cluster',
    fileName: 'rock_cluster.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/rock_cluster.png',
    textureKey: 'env_rock_cluster',
    anchorX: 0.499,
    anchorY: 0.8213,
    displaySize: 124,
  },
  signpost_direction: {
    id: 'signpost_direction',
    fileName: 'signpost_direction.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/signpost_direction.png',
    textureKey: 'env_signpost_direction',
    anchorX: 0.4976,
    anchorY: 0.8828,
    displaySize: 160,
  },
  notice_board: {
    id: 'notice_board',
    fileName: 'notice_board.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/notice_board.png',
    textureKey: 'env_notice_board',
    anchorX: 0.495,
    anchorY: 0.845,
    displaySize: 175,
  },
  fence_segment: {
    id: 'fence_segment',
    fileName: 'fence_segment.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/fence_segment.png',
    textureKey: 'env_fence_segment',
    anchorX: 0.4995,
    anchorY: 0.7179,
    displaySize: 155,
  },
  stepping_stones: {
    id: 'stepping_stones',
    fileName: 'stepping_stones.png',
    category: 'props',
    imageUrl: '/assets/village/environment/props/stepping_stones.png',
    textureKey: 'env_stepping_stones',
    anchorX: 0.4995,
    anchorY: 0.7038,
    displaySize: 132,
  },
  path_straight: {
    id: 'path_straight',
    fileName: 'path_straight.png',
    category: 'paths',
    imageUrl: '/assets/village/environment/paths/path_straight.png',
    textureKey: 'env_path_straight',
    anchorX: 0.5,
    anchorY: 0.5,
    displaySize: PATH_TILE_DISPLAY_SIZE,
  },
  path_corner: {
    id: 'path_corner',
    fileName: 'path_corner.png',
    category: 'paths',
    imageUrl: '/assets/village/environment/paths/path_corner.png',
    textureKey: 'env_path_corner',
    anchorX: 0.5,
    anchorY: 0.5,
    displaySize: PATH_TILE_DISPLAY_SIZE,
  },
  path_t_junction: {
    id: 'path_t_junction',
    fileName: 'path_t_junction.png',
    category: 'paths',
    imageUrl: '/assets/village/environment/paths/path_t_junction.png',
    textureKey: 'env_path_t_junction',
    anchorX: 0.5,
    anchorY: 0.5,
    displaySize: PATH_TILE_DISPLAY_SIZE,
  },
  path_crossroad: {
    id: 'path_crossroad',
    fileName: 'path_crossroad.png',
    category: 'paths',
    imageUrl: '/assets/village/environment/paths/path_crossroad.png',
    textureKey: 'env_path_crossroad',
    anchorX: 0.5,
    anchorY: 0.5,
    displaySize: PATH_TILE_DISPLAY_SIZE,
  },
}

export const ALL_ENV_ASSET_LIST: EnvAssetSpec[] = Object.values(ENV_ASSETS)

/**
 * Resolves the exact Batch 2 path PNG + flip flags from 4 isometric neighbor booleans:
 * - nw: road at (tx - 1, ty) -> top-left edge
 * - ne: road at (tx, ty - 1) -> top-right edge
 * - se: road at (tx + 1, ty) -> bottom-right edge
 * - sw: road at (tx, ty + 1) -> bottom-left edge
 *
 * Verified pixel-content mapping (preserving original filenames untouched):
 * - path_crossroad.png  => visual STRAIGHT road (NW <-> SE)
 * - path_t_junction.png => visual 90° CORNER (NW + SW)
 * - path_corner.png     => visual T-JUNCTION (NW + SW + SE, missing NE)
 * - path_straight.png   => visual 4-WAY CROSSROAD (NW + NE + SW + SE)
 */
export function resolveRoadTileSprite(
  nw: boolean,
  ne: boolean,
  se: boolean,
  sw: boolean,
): { textureKey: string; flipX: boolean; flipY: boolean } {
  const count = (nw ? 1 : 0) + (ne ? 1 : 0) + (se ? 1 : 0) + (sw ? 1 : 0)

  // 4-way intersection -> visual crossroad (path_straight.png)
  if (count >= 4) {
    return { textureKey: ENV_ASSETS.path_straight.textureKey, flipX: false, flipY: false }
  }

  // 3-way T-junction -> visual T-junction (path_corner.png) with exact flip
  if (count === 3) {
    if (!ne) return { textureKey: ENV_ASSETS.path_corner.textureKey, flipX: false, flipY: false }
    if (!nw) return { textureKey: ENV_ASSETS.path_corner.textureKey, flipX: true, flipY: false }
    if (!se) return { textureKey: ENV_ASSETS.path_corner.textureKey, flipX: false, flipY: true }
    return { textureKey: ENV_ASSETS.path_corner.textureKey, flipX: true, flipY: true }
  }

  // 2-way straight or 90° corner
  if (count === 2) {
    if (nw && se) return { textureKey: ENV_ASSETS.path_crossroad.textureKey, flipX: false, flipY: false }
    if (ne && sw) return { textureKey: ENV_ASSETS.path_crossroad.textureKey, flipX: true, flipY: false }
    if (nw && sw) return { textureKey: ENV_ASSETS.path_t_junction.textureKey, flipX: false, flipY: false }
    if (ne && se) return { textureKey: ENV_ASSETS.path_t_junction.textureKey, flipX: true, flipY: false }
    // NW+NE or SW+SE corners use crossroad texture smoothly so both edges connect with zero seam
    return { textureKey: ENV_ASSETS.path_straight.textureKey, flipX: false, flipY: false }
  }

  // 1-way spur / dead-end -> straight road aligned along its connected axis
  if (ne || sw) {
    return { textureKey: ENV_ASSETS.path_crossroad.textureKey, flipX: true, flipY: false }
  }
  return { textureKey: ENV_ASSETS.path_crossroad.textureKey, flipX: false, flipY: false }
}
