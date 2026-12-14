import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import type { CharacterId } from '../src/types'
import {
  EXPLORE_CHAR_ANIMS,
  EXPLORE_ROW_SPECS,
  EXPLORE_SHEET_GRID,
  getAnimKey,
  resolveCardinalDir,
} from '../src/explore/exploreAnimMeta'

// 1. Grid math check (128x128, 4 cols x 8 rows = 512x1024)
assert.equal(EXPLORE_SHEET_GRID.frameWidth * EXPLORE_SHEET_GRID.columns, EXPLORE_SHEET_GRID.sheetWidth)
assert.equal(EXPLORE_SHEET_GRID.frameHeight * EXPLORE_SHEET_GRID.rows, EXPLORE_SHEET_GRID.sheetHeight)
assert.equal(EXPLORE_ROW_SPECS.length, 8)

// 2. Verify all 8 characters & JSON metadata sync
const jsonPath = path.resolve(process.cwd(), 'public/assets/characters/explore/explore-animations.json')
assert.equal(fs.existsSync(jsonPath), true, 'explore-animations.json must exist')
const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))

const ids = Object.keys(EXPLORE_CHAR_ANIMS) as CharacterId[]
assert.equal(ids.length, 8)
const animKeys = new Set<string>()
for (const id of ids) {
  const cfg = EXPLORE_CHAR_ANIMS[id]
  assert.equal(json.characters[id].sheetUrl, cfg.sheetUrl)
  assert.equal(json.characters[id].name, cfg.name)
  assert.ok(cfg.idleFps >= 2 && cfg.idleFps <= 3.5)
  assert.ok(cfg.walkFps >= 6.5 && cfg.walkFps <= 9.5)
  for (const row of EXPLORE_ROW_SPECS) {
    assert.equal(row.startFrame, row.row * 4)
    assert.equal(row.frameCount, row.kind === 'idle' ? 2 : 4)
    animKeys.add(getAnimKey(id, row.kind, row.dir))
  }
}
assert.equal(animKeys.size, 64, '8 characters x 8 directional clips = 64 unique keys')

// 3. Isometric 4-direction resolver & hysteresis checks
assert.deepEqual(resolveCardinalDir(0, 0, 'down'), { moving: false, dir: 'down' })
assert.deepEqual(resolveCardinalDir(0.05, 0.05, 'left'), { moving: false, dir: 'left' })
// Pure screen down (+tx, +ty)
assert.deepEqual(resolveCardinalDir(1, 1, 'up'), { moving: true, dir: 'down' })
// Pure screen up (-tx, -ty)
assert.deepEqual(resolveCardinalDir(-1, -1, 'down'), { moving: true, dir: 'up' })
// Pure screen right (+tx, -ty)
assert.deepEqual(resolveCardinalDir(1, -1, 'left'), { moving: true, dir: 'right' })
// Pure screen left (-tx, +ty)
assert.deepEqual(resolveCardinalDir(-1, 1, 'right'), { moving: true, dir: 'left' })

console.log('ALL EXPLORE ANIMATION METADATA, 64 CLIP KEYS & 4-DIR RESOLVER TESTS PASSED!')
