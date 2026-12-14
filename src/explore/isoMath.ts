/**
 * Unified 2.5D Isometric (2:1 Dimetric, 26.565 deg) projection & depth math.
 * Shared across terrain rendering, collision, camera bounds, NPC movement, and tap-to-walk.
 */

export const TILE_W = 128
export const TILE_H = 64
export const MAP_COLS = 28
export const MAP_ROWS = 28

/** World-space origin offset so all isometric coordinates are positive */
export const ISO_ORIGIN_X = (MAP_ROWS * TILE_W) / 2
export const ISO_ORIGIN_Y = 220

export const WORLD_WIDTH = (MAP_COLS + MAP_ROWS) * (TILE_W / 2)
export const WORLD_HEIGHT = (MAP_COLS + MAP_ROWS) * (TILE_H / 2) + 440

export interface WorldPoint {
  x: number
  y: number
}

export interface TilePoint {
  tx: number
  ty: number
}

/** Converts continuous tile coordinates (tx, ty) to 2.5D isometric screen/world pixels. */
export function tileToIso(tx: number, ty: number): WorldPoint {
  return {
    x: ISO_ORIGIN_X + (tx - ty) * (TILE_W / 2),
    y: ISO_ORIGIN_Y + (tx + ty) * (TILE_H / 2),
  }
}

/** Inverse projection: converts world pixels (x, y) back to continuous tile coordinates (tx, ty). */
export function isoToTile(x: number, y: number): TilePoint {
  const dx = x - ISO_ORIGIN_X
  const dy = y - ISO_ORIGIN_Y
  const halfW = TILE_W / 2
  const halfH = TILE_H / 2
  return {
    tx: (dx / halfW + dy / halfH) / 2,
    ty: (dy / halfH - dx / halfW) / 2,
  }
}

/**
 * Converts a screen-space direction vector (sx, sy) from joystick/WASD into
 * normalized tile-space velocity so moving "up" on screen moves straight up (-tx, -ty),
 * "right" moves straight right (+tx, -ty), matching isometric visual intuition!
 */
export function screenInputToTileVelocity(sx: number, sy: number): TilePoint {
  const len = Math.hypot(sx, sy)
  if (len < 0.001) return { tx: 0, ty: 0 }
  const nx = sx / len
  const ny = sy / len
  // Inverse of iso projection directions: screen X ~ (tx - ty), screen Y ~ (tx + ty)
  // Scale ny by 1.35 so vertical screen speed feels visually matched to horizontal speed
  const vtx = nx + ny * 1.35
  const vty = ny * 1.35 - nx
  const vLen = Math.hypot(vtx, vty) || 1
  return {
    tx: (vtx / vLen) * Math.min(1, len),
    ty: (vty / vLen) * Math.min(1, len),
  }
}

/**
 * Consistent depth sorting based strictly on ground foot anchor (tx + ty).
 * Guarantees walking in front of a building renders above it and walking behind is occluded.
 */
export function depthFromFoot(tx: number, ty: number, layerBias = 0): number {
  return Math.round((tx + ty) * 100) + layerBias
}
