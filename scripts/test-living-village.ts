import assert from 'node:assert/strict'
import { VILLAGE_NPCS } from '../src/explore/npcData'
import { isPositionBlocked } from '../src/explore/villageMapData'

assert.equal(VILLAGE_NPCS.length, 8, 'Must have all 8 official NPCs')

const expectedNames = ['吉伊卡哇', '小八貓', '烏薩奇', '獅薩', '栗子饅頭', '古本屋', '小桃', '海獺師父']
for (const name of expectedNames) {
  assert.equal(
    VILLAGE_NPCS.some((n) => n.name === name),
    true,
    `Missing official NPC name: ${name}`,
  )
}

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

console.log('ALL 8 LIVING VILLAGE NPC WAYPOINTS, COLLISIONS & DIALOGUES PASSED!')
