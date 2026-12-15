import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { CHARACTERS } from '../src/data/characters'
import {
  EXPLORE_CHAR_ANIMS,
  EXPLORE_ROW_SPECS,
  EXPLORE_SHEET_GRID,
  getAnimKey,
  resolveCardinalDir,
  type ExploreActorId,
} from '../src/explore/exploreAnimMeta'

// 1. Grid math check (128x128, 4 cols x 8 rows = 512x1024)
assert.equal(EXPLORE_SHEET_GRID.frameWidth * EXPLORE_SHEET_GRID.columns, EXPLORE_SHEET_GRID.sheetWidth)
assert.equal(EXPLORE_SHEET_GRID.frameHeight * EXPLORE_SHEET_GRID.rows, EXPLORE_SHEET_GRID.sheetHeight)
assert.equal(EXPLORE_ROW_SPECS.length, 8)

// 2. Verify recruitable companions remain strictly 8 (Kabutomushi is Special NPC only)
assert.equal(CHARACTERS.length, 8, 'Recruitable companions must remain strictly 8')
assert.equal(
  CHARACTERS.some((c) => (c.id as string) === 'kabutomushi'),
  false,
  'Kabutomushi must NEVER be added to recruitable CHARACTERS list',
)

// 3. Verify all 9 explore actors (8 companions + Kabutomushi) & JSON metadata sync
const jsonPath = path.resolve(process.cwd(), 'public/assets/characters/explore/explore-animations.json')
assert.equal(fs.existsSync(jsonPath), true, 'explore-animations.json must exist')
const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))

const ids = Object.keys(EXPLORE_CHAR_ANIMS) as ExploreActorId[]
assert.equal(ids.length, 9, 'Explore animation registry must contain 9 actors (8 companions + kabutomushi)')
const animKeys = new Set<string>()
let totalValidFrames = 0
for (const id of ids) {
  const cfg = EXPLORE_CHAR_ANIMS[id]
  assert.equal(json.characters[id].sheetUrl, cfg.sheetUrl)
  assert.equal(json.characters[id].name, cfg.name)
  assert.ok(cfg.idleFps >= 2 && cfg.idleFps <= 3.5)
  assert.ok(cfg.walkFps >= 6.5 && cfg.walkFps <= 9.5)
  for (const row of EXPLORE_ROW_SPECS) {
    assert.equal(row.startFrame, row.row * 4)
    assert.equal(row.frameCount, row.kind === 'idle' ? 2 : 4)
    totalValidFrames += row.frameCount
    animKeys.add(getAnimKey(id, row.kind, row.dir))
  }
}
assert.equal(animKeys.size, 72, '9 actors x 8 directional clips = 72 unique keys')
assert.equal(totalValidFrames, 216, '9 actors x 24 valid frames = 216 valid frames')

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

// 4. Enforce strict separation: ZERO daily/ contextual fallback allowed in src/explore/
assert.equal(json.fallbackMode, 'neutral_placeholder')
assert.equal(json.dailyFallbackForbidden, true)
const exploreDir = path.resolve(process.cwd(), 'src/explore')
for (const file of fs.readdirSync(exploreDir)) {
  if (!file.endsWith('.ts')) continue
  const content = fs.readFileSync(path.join(exploreDir, file), 'utf8')
  assert.equal(
    content.includes('DAILY_CHAR_IMG'),
    false,
    `src/explore/${file} must NEVER reference DAILY_CHAR_IMG`,
  )
  assert.equal(
    content.includes('/assets/characters/daily/'),
    false,
    `src/explore/${file} must NEVER reference /assets/characters/daily/`,
  )
}

for (const id of ids) {
  const cfg = EXPLORE_CHAR_ANIMS[id]
  assert.match(cfg.placeholderColor, /^#[0-9A-Fa-f]{6}$/)
  assert.match(cfg.placeholderAccent, /^#[0-9A-Fa-f]{6}$/)
  assert.equal(cfg.sheetUrl, `/assets/characters/explore/${id}_spritesheet.png`)
  // Verify sheetReady strictly matches whether the official 512x1024 PNG exists on disk
  const diskPath = path.resolve(process.cwd(), 'public', cfg.sheetUrl.replace(/^\//, ''))
  assert.equal(fs.existsSync(diskPath), true, `${id}: official PNG must exist at ${diskPath}`)
  assert.equal(cfg.sheetReady, true, `${id}: sheetReady must be true`)
  assert.equal(json.characters[id].ready, true, `${id}: JSON ready must be true`)
  // Verify PNG IHDR width/height = 512x1024
  const buf = fs.readFileSync(diskPath)
  assert.equal(buf.readUInt32BE(16), 512, `${id}: PNG width must be 512`)
  assert.equal(buf.readUInt32BE(20), 1024, `${id}: PNG height must be 1024`)
}

console.log('ALL 9-ACTOR (72 CLIPS / 216 FRAMES), ANTI-DAILY FALLBACK & KABUTOMUSHI TESTS PASSED!')
