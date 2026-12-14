import { supabase } from './supabase'

export type EconomySpendType =
  | 'shop_item'
  | 'shop_weapon'
  | 'recruit_char'
  | 'room_theme'
  | 'ramen_dining'
  | 'battle_revive'

export type EconomyRewardType = 'battle_reward' | 'food_spring' | 'room_greet' | 'momonga_event'

export interface ServerWalletSnapshot {
  active: boolean
  balance: number
  version: number
  serverDate: string
  weedingRemaining: number
  ramenRemaining: number
}

export interface PendingEconomyTx {
  txId: string
  kind: 'work_settle' | 'credit_reward'
  workType?: 'weeding' | 'ramen'
  roundId?: string
  txType: string
  amount: number
  baseWage?: number
  bonusPct?: number
  completedBowls?: number
  refId?: string
  meta?: Record<string, unknown>
  createdAt: number
}

const inFlightTx = new Set<string>()
let rpcUnavailable = false

function queueKey(profileId: string) {
  return `engquest_pending_tx_v1_${profileId}`
}

export function makeTxId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function readPendingEconomyQueue(profileId: string): PendingEconomyTx[] {
  try {
    const raw = localStorage.getItem(queueKey(profileId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as PendingEconomyTx[]) : []
  } catch {
    return []
  }
}

export function writePendingEconomyQueue(profileId: string, list: PendingEconomyTx[]) {
  try {
    localStorage.setItem(queueKey(profileId), JSON.stringify(list.slice(-40)))
  } catch {
    /* ignore */
  }
}

export function enqueuePendingEconomyTx(profileId: string, tx: PendingEconomyTx): PendingEconomyTx[] {
  const cur = readPendingEconomyQueue(profileId)
  if (cur.some((t) => t.txId === tx.txId)) return cur
  const next = [...cur, tx].slice(-40)
  writePendingEconomyQueue(profileId, next)
  return next
}

export function removePendingEconomyTx(profileId: string, txId: string): PendingEconomyTx[] {
  const cur = readPendingEconomyQueue(profileId)
  const next = cur.filter((t) => t.txId !== txId)
  writePendingEconomyQueue(profileId, next)
  return next
}

export function getPendingCoinsTotal(profileId: string): number {
  return readPendingEconomyQueue(profileId).reduce((sum, tx) => sum + Math.max(0, tx.amount), 0)
}

function isMissingRpcError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  const msg = (err.message || '').toLowerCase()
  return (
    err.code === '42883' ||
    err.code === 'PGRST202' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  )
}

export function isNavigatorOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine
}

async function hasAuthenticatedSession(): Promise<boolean> {
  if (!supabase || rpcUnavailable) return false
  try {
    const { data } = await supabase.auth.getSession()
    return !!data.session?.user
  } catch {
    return false
  }
}

/**
 * Initializes or fetches the player's server-authoritative wallet & daily work quotas.
 * Never resets existing coins: passes local initialCoins only on first-time wallet creation.
 */
export async function initServerWallet(
  initialCoins: number,
  syncCode?: string,
): Promise<ServerWalletSnapshot | null> {
  if (!supabase || rpcUnavailable || !isNavigatorOnline()) return null
  if (!(await hasAuthenticatedSession())) return null
  try {
    const { data, error } = await supabase.rpc('rpc_init_or_get_wallet', {
      p_initial_coins: Math.max(0, Math.round(initialCoins)),
      p_sync_code: syncCode ?? null,
    })
    if (error) {
      if (isMissingRpcError(error)) rpcUnavailable = true
      return null
    }
    if (!data || !data.ok) return null
    return {
      active: true,
      balance: Number(data.balance) || 0,
      version: Number(data.version) || 1,
      serverDate: String(data.server_date || ''),
      weedingRemaining: Math.max(0, Number(data.weeding_remaining) || 0),
      ramenRemaining: Math.max(0, Number(data.ramen_remaining) || 0),
    }
  } catch {
    return null
  }
}

/**
 * Atomically starts or resumes a formal work session on the server (2/day hard cap per work_type).
 */
export async function startServerWorkSession(
  workType: 'weeding' | 'ramen',
  roundId: string,
  payload: Record<string, unknown> = {},
): Promise<{
  handledByServer: boolean
  ok: boolean
  resumed?: boolean
  roundId?: string
  remaining?: number
  offline?: boolean
  error?: string
}> {
  if (!supabase || rpcUnavailable) return { handledByServer: false, ok: true }
  if (!(await hasAuthenticatedSession())) return { handledByServer: false, ok: true }
  if (!isNavigatorOnline()) {
    return {
      handledByServer: true,
      ok: false,
      offline: true,
      error: '目前網路有點不穩，離線狀態無法開啟新的正式打工，可以先玩悠閒散步或自由練習喔！',
    }
  }
  try {
    const { data, error } = await supabase.rpc('rpc_start_work_session', {
      p_work_type: workType,
      p_round_id: roundId,
      p_payload: payload,
    })
    if (error) {
      if (isMissingRpcError(error)) {
        rpcUnavailable = true
        return { handledByServer: false, ok: true }
      }
      return {
        handledByServer: true,
        ok: false,
        offline: true,
        error: '目前網路有點不穩，請稍後再試或先進行休閒練習。',
      }
    }
    if (!data?.ok) {
      return {
        handledByServer: true,
        ok: false,
        remaining: Number(data?.remaining ?? 0),
        error: data?.error === 'daily_limit_reached' ? '今日正式打工次數已用完囉！' : String(data?.error || '無法開工'),
      }
    }
    return {
      handledByServer: true,
      ok: true,
      resumed: !!data.resumed,
      roundId: String(data.round_id || roundId),
      remaining: Number(data.remaining ?? 0),
    }
  } catch {
    return {
      handledByServer: true,
      ok: false,
      offline: true,
      error: '目前網路有點不穩，請稍後再試。',
    }
  }
}

/**
 * Atomically settles a formal work session on the server.
 * If offline/network error occurs, saves to persistent pending queue using the SAME txId & roundId.
 */
export async function settleServerWorkSession(
  profileId: string,
  params: {
    workType: 'weeding' | 'ramen'
    roundId: string
    txId: string
    expectedWage: number
    baseWage?: number
    bonusPct?: number
    completedBowls?: number
  },
): Promise<{
  handledByServer: boolean
  ok: boolean
  queued?: boolean
  newlySettled?: boolean
  balance?: number
  totalWage?: number
  remaining?: number
  message?: string
}> {
  if (!supabase || rpcUnavailable) return { handledByServer: false, ok: true }
  if (!(await hasAuthenticatedSession())) return { handledByServer: false, ok: true }
  if (inFlightTx.has(params.txId)) return { handledByServer: true, ok: false, message: '交易處理中…' }

  const queueItem: PendingEconomyTx = {
    txId: params.txId,
    kind: 'work_settle',
    workType: params.workType,
    roundId: params.roundId,
    txType: `${params.workType}_wage`,
    amount: params.expectedWage,
    baseWage: params.baseWage,
    bonusPct: params.bonusPct,
    completedBowls: params.completedBowls,
    createdAt: Date.now(),
  }

  if (!isNavigatorOnline()) {
    enqueuePendingEconomyTx(profileId, queueItem)
    return {
      handledByServer: true,
      ok: false,
      queued: true,
      message: '目前網路有點不穩，工作進度已保存，連線後即可繼續領取報酬！',
    }
  }

  inFlightTx.add(params.txId)
  try {
    const { data, error } = await supabase.rpc('rpc_settle_work_session', {
      p_work_type: params.workType,
      p_round_id: params.roundId,
      p_tx_id: params.txId,
      p_base_wage: params.baseWage ?? 0,
      p_bonus_pct: params.bonusPct ?? 0,
      p_completed_bowls: params.completedBowls ?? 3,
    })
    if (error) {
      if (isMissingRpcError(error)) {
        rpcUnavailable = true
        return { handledByServer: false, ok: true }
      }
      enqueuePendingEconomyTx(profileId, queueItem)
      return {
        handledByServer: true,
        ok: false,
        queued: true,
        message: '目前網路有點不穩，工作進度已保存，連線後即可繼續領取報酬！',
      }
    }
    if (!data?.ok) {
      return { handledByServer: true, ok: false, message: String(data?.error || '結算失敗') }
    }
    removePendingEconomyTx(profileId, params.txId)
    return {
      handledByServer: true,
      ok: true,
      newlySettled: !!data.newly_settled,
      balance: Number(data.balance),
      totalWage: Number(data.total_wage ?? params.expectedWage),
      remaining: Number(data.remaining ?? 0),
    }
  } catch {
    enqueuePendingEconomyTx(profileId, queueItem)
    return {
      handledByServer: true,
      ok: false,
      queued: true,
      message: '目前網路有點不穩，工作進度已保存，連線後即可繼續領取報酬！',
    }
  } finally {
    inFlightTx.delete(params.txId)
  }
}

/**
 * Atomically deducts coins on the server with server-side price validation and non-negative check.
 */
export async function spendServerEconomy(params: {
  txId: string
  txType: EconomySpendType
  itemId: string
  quantity?: number
  meta?: Record<string, unknown>
}): Promise<{
  handledByServer: boolean
  ok: boolean
  balance?: number
  cost?: number
  error?: string
}> {
  if (!supabase || rpcUnavailable) return { handledByServer: false, ok: true }
  if (!(await hasAuthenticatedSession())) return { handledByServer: false, ok: true }
  if (inFlightTx.has(params.txId)) return { handledByServer: true, ok: false, error: '交易確認中，請稍候…' }
  if (!isNavigatorOnline()) {
    return { handledByServer: true, ok: false, error: '目前為離線狀態，請連線後再進行報酬消費！' }
  }

  inFlightTx.add(params.txId)
  try {
    const { data, error } = await supabase.rpc('rpc_spend_economy', {
      p_tx_id: params.txId,
      p_tx_type: params.txType,
      p_item_id: params.itemId,
      p_quantity: params.quantity ?? 1,
      p_meta: params.meta ?? {},
    })
    if (error) {
      if (isMissingRpcError(error)) {
        rpcUnavailable = true
        return { handledByServer: false, ok: true }
      }
      return { handledByServer: true, ok: false, error: '網路異常，本次未扣款，請稍後再試。' }
    }
    if (!data?.ok) {
      return {
        handledByServer: true,
        ok: false,
        balance: data?.balance !== undefined ? Number(data.balance) : undefined,
        error: data?.error === 'insufficient_funds' ? '報酬餘額不足喔！' : String(data?.error || '交易失敗'),
      }
    }
    return {
      handledByServer: true,
      ok: true,
      balance: Number(data.balance),
      cost: Number(data.cost ?? 0),
    }
  } catch {
    return { handledByServer: true, ok: false, error: '網路異常，本次未扣款，請稍後再試。' }
  } finally {
    inFlightTx.delete(params.txId)
  }
}

/**
 * Atomically credits a game reward (battle / food spring / room greet / momonga) on the server.
 * If offline, queues as pending unverified reward (does NOT inflate spendable balance until confirmed).
 */
export async function creditServerReward(
  profileId: string,
  params: {
    txId: string
    txType: EconomyRewardType
    amount: number
    refId?: string
    meta?: Record<string, unknown>
  },
): Promise<{
  handledByServer: boolean
  ok: boolean
  queued?: boolean
  balance?: number
  message?: string
}> {
  if (!supabase || rpcUnavailable) return { handledByServer: false, ok: true }
  if (!(await hasAuthenticatedSession())) return { handledByServer: false, ok: true }
  if (inFlightTx.has(params.txId)) return { handledByServer: true, ok: false }

  const queueItem: PendingEconomyTx = {
    txId: params.txId,
    kind: 'credit_reward',
    txType: params.txType,
    amount: params.amount,
    refId: params.refId,
    meta: params.meta,
    createdAt: Date.now(),
  }

  if (!isNavigatorOnline()) {
    enqueuePendingEconomyTx(profileId, queueItem)
    return {
      handledByServer: true,
      ok: false,
      queued: true,
      message: '目前離線，本次報酬已暫存，連線後自動確認入帳！',
    }
  }

  inFlightTx.add(params.txId)
  try {
    const { data, error } = await supabase.rpc('rpc_credit_reward', {
      p_tx_id: params.txId,
      p_tx_type: params.txType,
      p_amount: Math.max(0, Math.round(params.amount)),
      p_ref_id: params.refId ?? null,
      p_meta: params.meta ?? {},
    })
    if (error) {
      if (isMissingRpcError(error)) {
        rpcUnavailable = true
        return { handledByServer: false, ok: true }
      }
      enqueuePendingEconomyTx(profileId, queueItem)
      return {
        handledByServer: true,
        ok: false,
        queued: true,
        message: '目前網路有點不穩，報酬已暫存，連線後自動確認入帳！',
      }
    }
    if (!data?.ok) return { handledByServer: true, ok: false }
    removePendingEconomyTx(profileId, params.txId)
    return { handledByServer: true, ok: true, balance: Number(data.balance) }
  } catch {
    enqueuePendingEconomyTx(profileId, queueItem)
    return {
      handledByServer: true,
      ok: false,
      queued: true,
      message: '目前網路有點不穩，報酬已暫存，連線後自動確認入帳！',
    }
  } finally {
    inFlightTx.delete(params.txId)
  }
}

/**
 * Replays any queued offline settlements/rewards using their exact original txId.
 * Returns the latest authoritative server balance if any transaction succeeded.
 */
export async function flushPendingEconomyQueue(profileId: string): Promise<{
  flushedCount: number
  remainingCount: number
  latestBalance?: number
}> {
  const queue = readPendingEconomyQueue(profileId)
  if (!queue.length || !isNavigatorOnline()) {
    return { flushedCount: 0, remainingCount: queue.length }
  }
  if (!(await hasAuthenticatedSession())) {
    return { flushedCount: 0, remainingCount: queue.length }
  }

  let flushed = 0
  let latestBalance: number | undefined

  for (const item of queue) {
    if (item.kind === 'work_settle' && item.workType && item.roundId) {
      const res = await settleServerWorkSession(profileId, {
        workType: item.workType,
        roundId: item.roundId,
        txId: item.txId,
        expectedWage: item.amount,
        baseWage: item.baseWage,
        bonusPct: item.bonusPct,
        completedBowls: item.completedBowls,
      })
      if (res.ok) {
        flushed += 1
        if (typeof res.balance === 'number') latestBalance = res.balance
      }
    } else if (item.kind === 'credit_reward') {
      const res = await creditServerReward(profileId, {
        txId: item.txId,
        txType: item.txType as EconomyRewardType,
        amount: item.amount,
        refId: item.refId,
        meta: item.meta,
      })
      if (res.ok) {
        flushed += 1
        if (typeof res.balance === 'number') latestBalance = res.balance
      }
    }
  }

  return {
    flushedCount: flushed,
    remainingCount: readPendingEconomyQueue(profileId).length,
    latestBalance,
  }
}
