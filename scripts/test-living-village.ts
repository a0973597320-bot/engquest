import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { VILLAGE_NPCS } from '../src/explore/npcData'
import {
  VILLAGE_DECOR_PROPS,
  VILLAGE_LANDMARKS,
  findNearbyLandmark,
  isPositionBlocked,
} from '../src/explore/villageMapData'
import { ALL_ENV_ASSET_LIST, ENV_ASSETS, resolveRoadTileSprite } from '../src/explore/villageEnvAssets'

// 1. Validate all 7 Batch 1 buildings & landmarks against buildings_manifest.json
assert.equal(VILLAGE_LANDMARKS.length, 7, 'Must have all 7 Batch 1 buildings/landmarks')
const manifestPath = path.resolve(process.cwd(), 'public/assets/village/buildings/buildings_manifest.json')
assert.equal(fs.existsSync(manifestPath), true, 'buildings_manifest.json must exist')
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
const manifestByFile = new Map<string, { width: number; height: number; bbox: number[]; anchor: { x: number; y: number } }>(
  manifest.buildings.map((b: { file: string; width: number; height: number; bbox: number[]; anchor: { x: number; y: number } }) => [b.file, b]),
)

for (const lm of VILLAGE_LANDMARKS) {
  const fileName = path.basename(lm.sprite.imageUrl)
  const m = manifestByFile.get(fileName)
  assert.ok(m, `Manifest entry missing for ${fileName}`)
  const diskPath = path.resolve(process.cwd(), 'public', lm.sprite.imageUrl.replace(/^\//, ''))
  assert.equal(fs.existsSync(diskPath), true, `Building PNG missing: ${diskPath}`)
  const buf = fs.readFileSync(diskPath)
  assert.equal(buf.readUInt32BE(16), m.width, `${fileName} width must match manifest (1024)`)
  assert.equal(buf.readUInt32BE(20), m.height, `${fileName} height must match manifest (1024)`)
  assert.deepEqual(lm.sprite.bbox, m.bbox, `${fileName} bbox must strictly match manifest`)
  assert.equal(lm.sprite.anchorX, m.anchor.x, `${fileName} anchorX must match manifest`)
  assert.equal(lm.sprite.anchorY, m.anchor.y, `${fileName} anchorY must match manifest`)

  // Collision check: building center is solid, entrance & returnTile are walkable!
  const cx = (lm.footprint.tx0 + lm.footprint.tx1) / 2
  const cy = (lm.footprint.ty0 + lm.footprint.ty1) / 2
  assert.equal(isPositionBlocked(cx, cy, 0.34), true, `${lm.name} footprint center must be solid`)
  assert.equal(isPositionBlocked(lm.entrance.tx, lm.entrance.ty, 0.34), false, `${lm.name} entrance must be walkable`)
  assert.equal(isPositionBlocked(lm.returnTile.tx, lm.returnTile.ty, 0.34), false, `${lm.name} returnTile must be walkable`)
}

// 2. Validate all 19 Batch 2 environment PNGs against environment_manifest.json & road stitching logic
assert.equal(ALL_ENV_ASSET_LIST.length, 19, 'Must register all 19 Batch 2 environment assets')
const envManifestPath = path.resolve(process.cwd(), 'public/assets/village/environment/environment_manifest.json')
assert.equal(fs.existsSync(envManifestPath), true, 'environment_manifest.json must exist')
const envManifest = JSON.parse(fs.readFileSync(envManifestPath, 'utf8'))
const envByFile = new Map<string, { width: number; height: number; anchor: { x: number; y: number } }>(
  envManifest.assets.map((a: { fileName: string; width: number; height: number; anchor: { x: number; y: number } }) => [a.fileName, a]),
)
for (const env of ALL_ENV_ASSET_LIST) {
  const m = envByFile.get(env.fileName)
  assert.ok(m, `environment_manifest.json entry missing for ${env.fileName}`)
  const diskPath = path.resolve(process.cwd(), 'public', env.imageUrl.replace(/^\//, ''))
  assert.equal(fs.existsSync(diskPath), true, `Environment PNG missing: ${diskPath}`)
  const buf = fs.readFileSync(diskPath)
  assert.equal(buf.readUInt32BE(16), m.width, `${env.fileName} width must be 1024`)
  assert.equal(buf.readUInt32BE(20), m.height, `${env.fileName} height must be 1024`)
  assert.equal(env.anchorX, m.anchor.x, `${env.fileName} anchorX must match manifest`)
  assert.equal(env.anchorY, m.anchor.y, `${env.fileName} anchorY must match manifest`)
}

// Verify road stitching resolver (accounts for verified pixel contents of the 4 path PNGs)
assert.equal(resolveRoadTileSprite(true, false, true, false).textureKey, ENV_ASSETS.path_crossroad.textureKey)
assert.equal(resolveRoadTileSprite(false, true, false, true).flipX, true)
assert.equal(resolveRoadTileSprite(true, true, true, true).textureKey, ENV_ASSETS.path_straight.textureKey)
assert.equal(resolveRoadTileSprite(true, false, true, true).textureKey, ENV_ASSETS.path_corner.textureKey)
assert.equal(resolveRoadTileSprite(true, false, false, true).textureKey, ENV_ASSETS.path_t_junction.textureKey)

// Verify natural decor has 0 collision and solid facilities block cleanly
for (const prop of VILLAGE_DECOR_PROPS) {
  if (
    prop.kind.startsWith('flower_patch_') ||
    prop.kind === 'bush_round' ||
    prop.kind === 'rock_cluster' ||
    prop.kind === 'stepping_stones'
  ) {
    assert.equal(prop.collisionRadius, 0, `${prop.id} natural decor must not block player`)
  } else {
    assert.ok(prop.collisionRadius > 0, `${prop.id} public facility must have ground collision`)
    assert.equal(isPositionBlocked(prop.tx, prop.ty, 0.34), true, `${prop.id} center must be solid`)
  }
}

// Verify river water collision has ZERO holes (only the 3 official bridges at ty=9, 13..14, 19..20 are walkable!)
const bridgeRows = new Set([9, 13, 14, 19, 20])
for (let ty = 2; ty <= 25; ty++) {
  if (bridgeRows.has(ty)) {
    assert.equal(isPositionBlocked(18.0, ty + 0.5, 0.34), false, `Bridge at ty=${ty} must be walkable`)
  } else {
    assert.equal(isPositionBlocked(18.0, ty + 0.5, 0.34), true, `River water at ty=${ty} must block player!`)
  }
}

// Exhaustive bidirectional & diagonal crossing check across ALL 3 bridges (North ty=9.5, Center ty=14.0, South ty=20.0)
const threeBridges = [
  { name: 'North Bridge', tyCenter: 9.5, diagAmp: 0.1 },
  { name: 'Center Bridge', tyCenter: 14.0, diagAmp: 0.45 },
  { name: 'South Bridge', tyCenter: 20.0, diagAmp: 0.45 },
]
for (const br of threeBridges) {
  for (let tx = 16.0; tx <= 20.0; tx += 0.2) {
    assert.equal(
      isPositionBlocked(tx, br.tyCenter, 0.34),
      false,
      `${br.name} straight crossing blocked at (${tx.toFixed(1)}, ${br.tyCenter})`,
    )
    const diagTy = br.tyCenter + Math.sin(((tx - 16.0) / 4.0) * Math.PI) * br.diagAmp
    assert.equal(
      isPositionBlocked(tx, diagTy, 0.34),
      false,
      `${br.name} diagonal crossing blocked at (${tx.toFixed(1)}, ${diagTy.toFixed(2)})`,
    )
  }
}

// Exhaustive 7-landmark non-interference check (no two landmark trigger zones overlap at any entrance!)
for (const lm of VILLAGE_LANDMARKS) {
  const hit = findNearbyLandmark(lm.entrance.tx, lm.entrance.ty)
  assert.equal(hit?.id, lm.id, `Entrance of ${lm.name} must trigger exclusively ${lm.id}`)
  for (const other of VILLAGE_LANDMARKS) {
    if (other.id === lm.id) continue
    const dist = Math.hypot(lm.entrance.tx - other.entrance.tx, lm.entrance.ty - other.entrance.ty)
    assert.ok(
      dist > Math.max(lm.entrance.radius, other.entrance.radius),
      `Entrance trigger overlap risk between ${lm.name} and ${other.name} (dist=${dist.toFixed(2)})`,
    )
  }
}

// 3. Validate all 9 Living Village NPCs (8 companions + Kabutomushi)
assert.equal(VILLAGE_NPCS.length, 9, 'Must have all 8 companion NPCs + 1 Kabutomushi special NPC')
assert.equal(new Set(VILLAGE_NPCS.map((n) => n.id)).size, 9, 'All 9 village NPC IDs must be unique')

const expectedNames = ['吉伊卡哇', '小八貓', '烏薩奇', '獅薩', '栗子饅頭', '古本屋', '小桃', '海獺師父', '小甲蟲']
for (const name of expectedNames) {
  assert.equal(
    VILLAGE_NPCS.some((n) => n.name === name),
    true,
    `Missing official NPC name: ${name}`,
  )
}

const kabu = VILLAGE_NPCS.find((n) => n.id === 'kabutomushi')
assert.ok(kabu, 'Kabutomushi special NPC must exist')
assert.equal(kabu.isSpecialNpc, true)
assert.equal(kabu.interactPrompt, '和小甲蟲聊天')
assert.equal(VILLAGE_NPCS.filter((n) => n.id === 'kabutomushi').length, 1, 'At most one Kabutomushi in village')

for (const npc of VILLAGE_NPCS) {
  assert.ok(npc.dialogues.length >= 5, `${npc.name} must have >= 5 original dialogues`)
  assert.ok(npc.waypoints.length >= 3, `${npc.name} must have >= 3 waypoints`)
  assert.ok(npc.moodBubbles.length >= 2, `${npc.name} must have mood bubbles`)
  assert.ok(npc.encounterLines.length >= 2, `${npc.name} must have encounter lines`)
  for (const wp of npc.waypoints) {
    assert.equal(
      isPositionBlocked(wp.tx, wp.ty, 0.32),
      false,
      `Waypoint (${wp.tx}, ${wp.ty}) for ${npc.name} is blocked by an obstacle or river!`,
    )
  }
}

console.log('ALL 9 LIVING VILLAGE NPC (8 COMPANIONS + KABUTOMUSHI) WAYPOINTS, COLLISIONS & DIALOGUES PASSED!')
