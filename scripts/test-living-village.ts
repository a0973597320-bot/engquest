import assert from 'node:assert/strict'
import { VILLAGE_NPCS } from '../src/explore/npcData'
import { isPositionBlocked } from '../src/explore/villageMapData'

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
