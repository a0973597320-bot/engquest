/**
 * Automated verification for:
 * 1. Weeding & Ramen strict daily 2-shift quotas (reserve-on-start, resume, 3rd-job block)
 * 2. Idempotent wage settlement & dining txId deduplication
 * 3. Independence of Weeding & Ramen quotas + cross-day unfinished job fairness
 * 4. Per-profile TutorialStore persistence, completion, skip, and replay isolation
 */
import assert from 'node:assert/strict'

// Minimal in-memory localStorage polyfill for Node execution
const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  get length() {
    return mem.size
  },
  clear: () => mem.clear(),
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  key: (i: number) => [...mem.keys()][i] ?? null,
  removeItem: (k: string) => {
    mem.delete(k)
  },
  setItem: (k: string, v: string) => {
    mem.set(k, String(v))
  },
}

import {
  getWeedingQuota,
  getWeedingVillageBadge,
  readWeedingStore,
  settleFormalJob,
  startOrResumeWeedingJob,
  writeWeedingStore,
} from '../src/utils/weedingStore'
import {
  getRamenQuota,
  getRamenVillageBadge,
  readRamenStore,
  recordDiningPayment,
  settleRamenRound,
  startOrResumeFormalRound,
  writeRamenStore,
} from '../src/utils/ramenStore'
import {
  getTutorialRecord,
  resetTutorialForReplay,
  setTutorialStatus,
  shouldAutoStartTutorial,
} from '../src/utils/tutorialStore'

const P1 = 'test_profile_1'
const P2 = 'test_profile_2'

// ---- 1. Weeding strict daily 2-shift limit & reserve-on-start ----
{
  const w1 = startOrResumeWeedingJob(P1)
  assert.equal(w1.ok, true)
  assert.equal(w1.resumed, false)
  assert.equal(getWeedingQuota(w1.store).remaining, 1)
  assert.equal(getWeedingVillageBadge(P1).label, '工作中')

  // Rapid second call resumes the SAME active job without consuming 2nd quota!
  const w1Again = startOrResumeWeedingJob(P1)
  assert.equal(w1Again.ok, true)
  assert.equal(w1Again.resumed, true)
  assert.equal(w1Again.job!.id, w1.job!.id)
  assert.equal(getWeedingQuota(w1Again.store).remaining, 1)

  // Settle round 1 + verify idempotency (second settle returns newlySettled=false)
  const s1 = settleFormalJob(P1, w1.job!, 20)
  assert.equal(s1.newlySettled, true)
  assert.equal(getWeedingQuota(s1.nextStore).remaining, 1)
  assert.equal(getWeedingQuota(s1.nextStore).completed, 1)
  const s1Dup = settleFormalJob(P1, w1.job!, 20)
  assert.equal(s1Dup.newlySettled, false)

  // Start & settle round 2
  const w2 = startOrResumeWeedingJob(P1)
  assert.equal(w2.ok, true)
  assert.equal(getWeedingQuota(w2.store).remaining, 0)
  const s2 = settleFormalJob(P1, w2.job!, 20)
  assert.equal(s2.newlySettled, true)
  assert.equal(getWeedingQuota(s2.nextStore).remaining, 0)
  assert.equal(getWeedingQuota(s2.nextStore).completed, 2)
  assert.equal(getWeedingVillageBadge(P1).label, '今日完工')

  // Attempt 3rd formal weeding job -> MUST fail!
  const w3 = startOrResumeWeedingJob(P1)
  assert.equal(w3.ok, false)
  assert.equal(w3.job, null)

  // Even if someone crafts a fake 3rd job for today, settleFormalJob hard-cap blocks it!
  const fake3 = { ...w2.job!, id: 'fake_job_3' }
  const s3 = settleFormalJob(P1, fake3, 20)
  assert.equal(s3.newlySettled, false)
}

// ---- 2. Ramen quota is completely independent from Weeding & enforces 2/day ----
{
  assert.equal(getRamenQuota(readRamenStore(P1)).remaining, 2)
  assert.equal(getRamenVillageBadge(P1).label, '可打工 2/2')

  const r1 = startOrResumeFormalRound(P1)
  assert.equal(r1.ok, true)
  assert.equal(getRamenQuota(r1.store).remaining, 1)
  assert.equal(getRamenVillageBadge(P1).label, '工作中')

  // Rapid call resumes same round without consuming 2nd slot
  const r1Again = startOrResumeFormalRound(P1)
  assert.equal(r1Again.round!.id, r1.round!.id)
  assert.equal(getRamenQuota(r1Again.store).remaining, 1)

  // Complete all 3 bowls -> 3*20 + 10 = 70
  const done1 = { ...r1.round!, orders: r1.round!.orders.map((o) => ({ ...o, completed: true })) }
  const rs1 = settleRamenRound(P1, done1)
  assert.equal(rs1.result.newlySettled, true)
  assert.equal(rs1.result.totalWage, 70)
  assert.equal(getRamenQuota(rs1.store).remaining, 1)
  // Duplicate settle blocked
  assert.equal(settleRamenRound(P1, done1).result.newlySettled, false)

  // Round 2 -> 70 (140/day total)
  const r2 = startOrResumeFormalRound(P1)
  assert.equal(r2.ok, true)
  const done2 = { ...r2.round!, orders: r2.round!.orders.map((o) => ({ ...o, completed: true })) }
  const rs2 = settleRamenRound(P1, done2)
  assert.equal(rs2.result.newlySettled, true)
  assert.equal(rs2.result.totalWage, 70)
  assert.equal(getRamenQuota(rs2.store).remaining, 0)
  assert.equal(getRamenVillageBadge(P1).label, '今日完工')

  // 3rd formal shift blocked
  const r3 = startOrResumeFormalRound(P1)
  assert.equal(r3.ok, false)
  assert.equal(r3.round, null)

  // Forged 3rd round settlement blocked by hard cap
  const fakeR3 = { ...done2, id: 'fake_ramen_3' }
  assert.equal(settleRamenRound(P1, fakeR3).result.newlySettled, false)

  // Dining payment idempotency by txId
  const receipt = {
    txId: 'tx_unique_1',
    date: '2026-12-14',
    diners: ['chiikawa' as const],
    sizeId: 'regular' as const,
    garlic: 'normal' as const,
    veggies: 'extra' as const,
    chashu: 'normal' as const,
    unitPrice: 55,
    totalPrice: 55,
  }
  assert.equal(recordDiningPayment(P1, receipt).accepted, true)
  assert.equal(recordDiningPayment(P1, receipt).accepted, false)
}

// ---- 3. Cross-day unfinished job belongs to startDate (does not eat new day's 2 slots) ----
{
  const st = readWeedingStore(P2)
  const yesterdayJob = {
    id: 'job_yesterday',
    startDate: '2020-01-01',
    tufts: startOrResumeWeedingJob(P2).job!.tufts,
  }
  // Reset P2 to simulate waking up on a new day with yesterday's unfinished activeJob
  writeWeedingStore(P2, {
    ...st,
    dailyDate: '2020-01-01',
    dailyReserved: 1,
    dailyCompleted: 0,
    activeJob: yesterdayJob,
  })
  const settledOld = settleFormalJob(P2, yesterdayJob, 0)
  assert.equal(settledOld.newlySettled, true)
  assert.equal(getWeedingQuota(settledOld.nextStore).remaining, 2)

  // Same check for Ramen cross-day unfinished round
  const rSt = readRamenStore(P2)
  const oldRound = {
    ...startOrResumeFormalRound(P2).round!,
    id: 'ramen_yesterday',
    startDate: '2020-01-01',
  }
  writeRamenStore(P2, {
    ...rSt,
    dailyDate: '2020-01-01',
    dailyWorkUsed: 1,
    dailyCompleted: 0,
    activeRound: oldRound,
  })
  const settledOldRamen = settleRamenRound(P2, {
    ...oldRound,
    orders: oldRound.orders.map((o) => ({ ...o, completed: true })),
  })
  assert.equal(settledOldRamen.result.newlySettled, true)
  assert.equal(getRamenQuota(settledOldRamen.store).remaining, 2)
}

// ---- 4. TutorialStore isolation per profileId & replay ----
{
  assert.equal(shouldAutoStartTutorial(P1, 'weeding'), true)
  assert.equal(shouldAutoStartTutorial(P2, 'weeding'), true)

  setTutorialStatus(P1, 'weeding', 'completed')
  assert.equal(shouldAutoStartTutorial(P1, 'weeding'), false)
  assert.equal(shouldAutoStartTutorial(P2, 'weeding'), true) // isolated per profileId!
  assert.equal(getTutorialRecord(P1, 'weeding').status, 'completed')

  setTutorialStatus(P1, 'ramen_cooking', 'skipped')
  assert.equal(shouldAutoStartTutorial(P1, 'ramen_cooking'), false)

  resetTutorialForReplay(P1, 'ramen_cooking')
  assert.equal(shouldAutoStartTutorial(P1, 'ramen_cooking'), true)
}

console.log('ALL WORK QUOTA, IDEMPOTENCY, CROSS-DAY & TUTORIAL TESTS PASSED!')
