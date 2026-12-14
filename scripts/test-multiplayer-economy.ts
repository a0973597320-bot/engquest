/**
 * Automated verification for:
 * 1. Multiplayer isolation (Player A vs Player B quotas, settlements, offline queues)
 * 2. Offline pending economy queue deduplication by txId & total pending calculation
 * 3. SQL migration integrity: backups, strict RLS, FOR UPDATE locks, server-side pricing,
 *    unique constraints, Asia/Taipei date, and anti-bypass trigger
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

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
  enqueuePendingEconomyTx,
  getPendingCoinsTotal,
  readPendingEconomyQueue,
  removePendingEconomyTx,
} from '../src/lib/economyClient'
import { getWeedingQuota, startOrResumeWeedingJob, settleFormalJob } from '../src/utils/weedingStore'
import { getRamenQuota, startOrResumeFormalRound, settleRamenRound } from '../src/utils/ramenStore'

// ---- 1. Player A & Player B strict isolation ----
{
  const A = 'player_a_live'
  const B = 'player_b_live'

  // Player A exhausts both weeding & ramen quotas
  for (let i = 0; i < 2; i++) {
    const w = startOrResumeWeedingJob(A)
    assert.equal(w.ok, true)
    assert.equal(settleFormalJob(A, w.job!, 10).newlySettled, true)

    const r = startOrResumeFormalRound(A)
    assert.equal(r.ok, true)
    const done = { ...r.round!, orders: r.round!.orders.map((o) => ({ ...o, completed: true })) }
    assert.equal(settleRamenRound(A, done).result.newlySettled, true)
  }

  assert.equal(getWeedingQuota(startOrResumeWeedingJob(A).store).remaining, 0)
  assert.equal(startOrResumeWeedingJob(A).ok, false)
  assert.equal(startOrResumeFormalRound(A).ok, false)

  // Player B is completely unaffected (still has full 2/2 weeding & 2/2 ramen)
  const bWeed = startOrResumeWeedingJob(B)
  assert.equal(bWeed.ok, true)
  assert.equal(getWeedingQuota(bWeed.store).remaining, 1)

  const bRamen = startOrResumeFormalRound(B)
  assert.equal(bRamen.ok, true)
  assert.equal(getRamenQuota(bRamen.store).remaining, 1)
}

// ---- 2. Offline pending transaction queue idempotency & isolation ----
{
  const A = 'player_a_live'
  const B = 'player_b_live'

  enqueuePendingEconomyTx(A, {
    txId: 'ramen_settle_r1',
    kind: 'work_settle',
    workType: 'ramen',
    roundId: 'r1',
    txType: 'ramen_wage',
    amount: 70,
    completedBowls: 3,
    createdAt: Date.now(),
  })
  // Duplicate txId MUST NOT double-enqueue
  enqueuePendingEconomyTx(A, {
    txId: 'ramen_settle_r1',
    kind: 'work_settle',
    workType: 'ramen',
    roundId: 'r1',
    txType: 'ramen_wage',
    amount: 70,
    completedBowls: 3,
    createdAt: Date.now(),
  })
  assert.equal(readPendingEconomyQueue(A).length, 1)
  assert.equal(getPendingCoinsTotal(A), 70)
  assert.equal(readPendingEconomyQueue(B).length, 0)

  enqueuePendingEconomyTx(A, {
    txId: 'battle_1',
    kind: 'credit_reward',
    txType: 'battle_reward',
    amount: 45,
    createdAt: Date.now(),
  })
  assert.equal(getPendingCoinsTotal(A), 115)

  removePendingEconomyTx(A, 'ramen_settle_r1')
  assert.equal(readPendingEconomyQueue(A).length, 1)
  assert.equal(getPendingCoinsTotal(A), 45)
}

// ---- 3. SQL Migration Security & Safety Verification ----
{
  const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20261214_01_atomic_economy_and_rls.sql')
  const rollbackPath = path.resolve(process.cwd(), 'supabase/migrations/20261214_01_rollback.sql')
  assert.equal(fs.existsSync(sqlPath), true, 'SQL migration file must exist')
  assert.equal(fs.existsSync(rollbackPath), true, 'SQL rollback file must exist')

  const sql = fs.readFileSync(sqlPath, 'utf8')
  const mustContain = [
    'backup_20261214_user_progress',
    'backup_20261214_player_saves',
    'create table if not exists public.player_wallets',
    'check (balance >= 0)',
    'create table if not exists public.economy_transactions',
    'unique (user_id, tx_id)',
    'create table if not exists public.daily_work_sessions',
    'daily_work_one_active_idx',
    'create table if not exists public.player_owned_assets',
    'alter table public.player_wallets enable row level security',
    'alter table public.economy_transactions enable row level security',
    'alter table public.daily_work_sessions enable row level security',
    'alter table public.player_saves enable row level security',
    "at time zone 'Asia/Taipei'",
    'for update',
    'security definer',
    'rpc_init_or_get_wallet',
    'rpc_start_work_session',
    'rpc_settle_work_session',
    'rpc_spend_economy',
    'rpc_credit_reward',
    'trg_guard_user_progress_economy',
  ]
  for (const token of mustContain) {
    assert.equal(sql.includes(token), true, `Migration SQL missing required safeguard: ${token}`)
  }

  // Must NEVER grant direct write policies on player_wallets / economy_transactions / daily_work_sessions
  assert.equal(/for\s+(insert|update|delete)\s+on\s+public\.player_wallets/i.test(sql), false)
  assert.equal(/for\s+(insert|update|delete)\s+on\s+public\.economy_transactions/i.test(sql), false)
  assert.equal(/for\s+(insert|update|delete)\s+on\s+public\.daily_work_sessions/i.test(sql), false)
}

console.log('ALL MULTIPLAYER ECONOMY, OFFLINE QUEUE & SQL SECURITY TESTS PASSED!')
