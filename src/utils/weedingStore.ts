import type { CharacterId } from '../types'
import { todayStr } from './storage'
export { DAILY_CHAR_IMG, WEEDING_CHAR_IMG, SLEEP_CHAR_IMG } from './companionAssets'

export const TOTAL_TUFTS = 12
export const MAX_DAILY_ROUNDS = 2

export type GrassOpType = 'normal' | 'deep' | 'cluster'
export type TuftRewardKind = 'weed' | 'clover' | 'surprise'
export type CollectibleId = 'clover' | 'flower' | 'candy' | 'star' | 'ramune' | 'pudding'

export interface CollectibleDef {
  id: CollectibleId
  name: string
  img: string
  category: string
  desc: string
  discoveryText: string
}

export interface CollectibleRecord {
  id: CollectibleId
  name: string
  img: string
  category: string
  firstFoundDate: string
  count: number
  source: string
}

export interface WeedingTuft {
  id: string
  x: number // % inside scene container
  y: number // % inside scene container
  scale: number
  opType: GrassOpType
  rewardKind: TuftRewardKind
  coins: number
  surpriseText?: string
  collectibleId?: CollectibleId
  pulled: boolean
}

export interface WeedingJob {
  id: string
  startDate: string // YYYY-MM-DD
  tufts: WeedingTuft[]
}

export interface WeedingStore {
  dailyDate: string
  /** Number of formal weeding jobs reserved/started today (quota consumed on start) */
  dailyReserved: number
  /** Number of formal weeding jobs completed today */
  dailyCompleted: number
  totalCompletedJobs: number
  settledJobIds: string[]
  companionId: CharacterId | null
  tutorialSeen: boolean
  activeJob: WeedingJob | null
  collectibles: Partial<Record<CollectibleId, CollectibleRecord>>
}

export interface DailyWorkQuota {
  total: number
  reserved: number
  completed: number
  remaining: number
  hasActive: boolean
}

export const GRASSLAND_COLLECTIBLES: CollectibleDef[] = [
  {
    id: 'clover',
    name: '幸運四葉草吊飾',
    img: '/assets/collectibles/collectible_clover.png',
    category: '草原幸運物',
    desc: '在努力除草的日子裡，偶然遇見的小小幸運。',
    discoveryText: '哇！發現幸運四葉草了！',
  },
  {
    id: 'flower',
    name: '粉紅小花',
    img: '/assets/collectibles/collectible_flower.png',
    category: '自然植物',
    desc: '草原上的一朵小花，把今天的好心情帶回家。',
    discoveryText: '發現躲起來的粉紅小花！',
  },
  {
    id: 'candy',
    name: '粉色糖果',
    img: '/assets/collectibles/collectible_candy.png',
    category: '草叢點心',
    desc: '甜甜的粉色糖果，藏在草叢裡的小確幸。',
    discoveryText: '撿到一顆甜甜的粉色糖果！',
  },
  {
    id: 'star',
    name: '金色星星碎片',
    img: '/assets/collectibles/collectible_star.png',
    category: '閃亮小物',
    desc: '好像從天空掉下來的一點點光芒。',
    discoveryText: '哇！撿到閃亮的星星碎片！',
  },
  {
    id: 'ramune',
    name: '彈珠汽水糖',
    img: '/assets/collectibles/collectible_ramune.png',
    category: '草叢點心',
    desc: '清涼微甜的彈珠汽水糖，工作後的最佳點心。',
    discoveryText: '撿到一顆彈珠汽水糖！',
  },
  {
    id: 'pudding',
    name: '迷你焦糖布丁',
    img: '/assets/collectibles/collectible_pudding.png',
    category: '限定甜點',
    desc: '辛苦工作後，最令人期待的小小甜點。',
    discoveryText: '竟然發現迷你焦糖布丁！',
  },
]

const COLLECTIBLE_MAP = new Map<CollectibleId, CollectibleDef>(
  GRASSLAND_COLLECTIBLES.map((c) => [c.id, c]),
)

export function getCollectibleDef(id: CollectibleId): CollectibleDef {
  return COLLECTIBLE_MAP.get(id) ?? GRASSLAND_COLLECTIBLES[0]
}

/** Non-overlapping natural meadow anchor positions (% of 9:16 scene container).
 *  Leaves sky (0-32%), companion clearing (top-right ~34-43%), and basket zone (82-100%) clear! */
const MEADOW_ANCHORS: Array<{ x: number; y: number; baseScale: number }> = [
  { x: 18, y: 45, baseScale: 0.9 },
  { x: 42, y: 44, baseScale: 0.9 },
  { x: 64, y: 47, baseScale: 0.92 },
  { x: 16, y: 55, baseScale: 0.96 },
  { x: 37, y: 54, baseScale: 0.96 },
  { x: 58, y: 56, baseScale: 0.98 },
  { x: 82, y: 55, baseScale: 0.98 },
  { x: 20, y: 65, baseScale: 1.03 },
  { x: 43, y: 64, baseScale: 1.02 },
  { x: 67, y: 65, baseScale: 1.04 },
  { x: 30, y: 74, baseScale: 1.08 },
  { x: 76, y: 74, baseScale: 1.08 },
]

const SURPRISE_COLLECTIBLES: CollectibleId[] = ['flower', 'candy', 'star', 'ramune', 'pudding']

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** Generates 12 naturally scattered grass tufts with 3 operation types decoupled from v1 reward odds. */
export function generateTufts(includeCollectibles: boolean): WeedingTuft[] {
  const opTypes: GrassOpType[] = shuffleArr([
    'normal', 'normal', 'normal', 'normal', 'normal', 'normal',
    'deep', 'deep', 'deep',
    'cluster', 'cluster', 'cluster',
  ])
  const anchors = shuffleArr(MEADOW_ANCHORS)

  return anchors.map((anchor, i) => {
    const jx = (Math.random() - 0.5) * 4.5
    const jy = (Math.random() - 0.5) * 3.0
    const x = Math.max(12, Math.min(88, Number((anchor.x + jx).toFixed(1))))
    const y = Math.max(43, Math.min(76, Number((anchor.y + jy).toFixed(1))))
    const scale = Number((anchor.baseScale + (Math.random() - 0.5) * 0.08).toFixed(2))

    // Preserve exact v1 reward probabilities & coin ranges:
    // 15% clover (+15), 10% surprise (+8), 75% normal weed (+3..+5)
    const r = Math.random()
    let rewardKind: TuftRewardKind = 'weed'
    let coins = 3 + Math.floor(Math.random() * 3)
    let collectibleId: CollectibleId | undefined
    let surpriseText: string | undefined

    if (r < 0.15) {
      rewardKind = 'clover'
      coins = 15
      if (includeCollectibles) collectibleId = 'clover'
    } else if (r < 0.25) {
      rewardKind = 'surprise'
      coins = 8
      const cid = SURPRISE_COLLECTIBLES[Math.floor(Math.random() * SURPRISE_COLLECTIBLES.length)]
      const def = getCollectibleDef(cid)
      surpriseText = def.discoveryText
      if (includeCollectibles) collectibleId = cid
    }

    return {
      id: `t_${Date.now().toString(36)}_${i}`,
      x,
      y,
      scale,
      opType: opTypes[i],
      rewardKind,
      coins,
      surpriseText,
      collectibleId,
      pulled: false,
    }
  })
}

export function createFormalJob(): WeedingJob {
  return {
    id: `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    startDate: todayStr(),
    tufts: generateTufts(true),
  }
}

function v2Key(profileId: string) {
  return `engquest_weeding_v2_${profileId}`
}

function legacyKey(profileId: string) {
  return `engquest_weeding_${profileId}`
}

export function readWeedingStore(profileId: string): WeedingStore {
  const today = todayStr()
  try {
    const raw = localStorage.getItem(v2Key(profileId))
    if (raw) {
      const p = JSON.parse(raw) as Partial<WeedingStore>
      const isSameDay = p.dailyDate === today
      const completed = isSameDay ? Math.max(0, Number(p.dailyCompleted) || 0) : 0
      const activeJob =
        p.activeJob && Array.isArray(p.activeJob.tufts) && p.activeJob.tufts.length === TOTAL_TUFTS
          ? p.activeJob
          : null
      // Backward compat: older saves lacked dailyReserved; infer >= completed (+1 if activeJob started today)
      const inferredReserved =
        completed + (activeJob && activeJob.startDate === today ? 1 : 0)
      const reserved = isSameDay
        ? Math.max(inferredReserved, Math.max(0, Number(p.dailyReserved) || 0))
        : 0
      return {
        dailyDate: today,
        dailyReserved: Math.min(MAX_DAILY_ROUNDS, reserved),
        dailyCompleted: Math.min(MAX_DAILY_ROUNDS, completed),
        totalCompletedJobs: Math.max(0, Number(p.totalCompletedJobs) || 0),
        settledJobIds: Array.isArray(p.settledJobIds) ? p.settledJobIds.slice(-30) : [],
        companionId: p.companionId ?? null,
        tutorialSeen: !!p.tutorialSeen,
        activeJob,
        collectibles: p.collectibles && typeof p.collectibles === 'object' ? p.collectibles : {},
      }
    }
    // Migrate legacy daily counter if present
    const leg = localStorage.getItem(legacyKey(profileId))
    if (leg) {
      const lp = JSON.parse(leg) as { date?: string; used?: number }
      const used = lp.date === today ? Math.min(MAX_DAILY_ROUNDS, Math.max(0, Number(lp.used) || 0)) : 0
      return {
        dailyDate: today,
        dailyReserved: used,
        dailyCompleted: used,
        totalCompletedJobs: used,
        settledJobIds: [],
        companionId: null,
        tutorialSeen: false,
        activeJob: null,
        collectibles: {},
      }
    }
  } catch {
    /* ignore */
  }
  return {
    dailyDate: today,
    dailyReserved: 0,
    dailyCompleted: 0,
    totalCompletedJobs: 0,
    settledJobIds: [],
    companionId: null,
    tutorialSeen: false,
    activeJob: null,
    collectibles: {},
  }
}

export function getWeedingQuota(store: WeedingStore): DailyWorkQuota {
  const reserved = Math.min(MAX_DAILY_ROUNDS, Math.max(store.dailyReserved, store.dailyCompleted))
  return {
    total: MAX_DAILY_ROUNDS,
    reserved,
    completed: Math.min(MAX_DAILY_ROUNDS, store.dailyCompleted),
    remaining: Math.max(0, MAX_DAILY_ROUNDS - reserved),
    hasActive: !!store.activeJob,
  }
}

/**
 * Reserves 1 formal weeding quota immediately on job start (or resumes existing activeJob).
 * Enforces strict daily cap in store logic — never allows creating a 3rd formal job in a day.
 */
export function startOrResumeWeedingJob(profileId: string): {
  ok: boolean
  job: WeedingJob | null
  store: WeedingStore
  resumed: boolean
} {
  const cur = readWeedingStore(profileId)
  if (cur.activeJob) {
    return { ok: true, job: cur.activeJob, store: cur, resumed: true }
  }
  const quota = getWeedingQuota(cur)
  if (quota.remaining <= 0) {
    return { ok: false, job: null, store: cur, resumed: false }
  }
  const job = createFormalJob()
  const next: WeedingStore = {
    ...cur,
    dailyDate: todayStr(),
    dailyReserved: quota.reserved + 1,
    activeJob: job,
  }
  writeWeedingStore(profileId, next)
  return { ok: true, job, store: next, resumed: false }
}

export function writeWeedingStore(profileId: string, store: WeedingStore) {
  try {
    const trimmed: WeedingStore = {
      ...store,
      settledJobIds: store.settledJobIds.slice(-30),
    }
    localStorage.setItem(v2Key(profileId), JSON.stringify(trimmed))
    // Keep legacy key in sync for RoomScreen keepsake check compatibility
    localStorage.setItem(
      legacyKey(profileId),
      JSON.stringify({ date: store.dailyDate, used: store.dailyCompleted }),
    )
  } catch {
    /* ignore */
  }
}

export interface MergedCollectibleDiscovery {
  id: CollectibleId
  count: number
  isNew: boolean
}

export interface SettlementResult {
  jobId: string
  newlySettled: boolean
  weedCount: number
  cloverCount: number
  surpriseCount: number
  baseTotal: number
  bonusCoins: number
  grandTotal: number
  foundCollectibles: MergedCollectibleDiscovery[]
  nextStore: WeedingStore
}

/**
 * Idempotent formal job settlement.
 * Guarantees each job ID can only be credited ONCE, preserves cross-day quota fairness,
 * merges duplicate collectibles by item ID for clean display (with single NEW badge),
 * and persists exact counts into storage.
 */
export function settleFormalJob(
  profileId: string,
  job: WeedingJob,
  bonusPct: number,
): SettlementResult {
  const latest = readWeedingStore(profileId)
  const weedCount = job.tufts.filter((t) => t.rewardKind === 'weed').length
  const cloverCount = job.tufts.filter((t) => t.rewardKind === 'clover').length
  const surpriseCount = job.tufts.filter((t) => t.rewardKind === 'surprise').length
  const baseTotal = job.tufts.reduce((sum, t) => sum + t.coins, 0)
  const bonusCoins = Math.round(baseTotal * (bonusPct / 100))
  const grandTotal = baseTotal + bonusCoins

  const today = todayStr()
  const consumesToday = job.startDate === today

  // Idempotent guard + hard daily cap guard (never credit a 3rd formal job on the same day)
  if (latest.settledJobIds.includes(job.id) || (consumesToday && latest.dailyCompleted >= MAX_DAILY_ROUNDS)) {
    const cleaned = latest.activeJob?.id === job.id ? { ...latest, activeJob: null } : latest
    if (cleaned !== latest) writeWeedingStore(profileId, cleaned)
    return {
      jobId: job.id,
      newlySettled: false,
      weedCount,
      cloverCount,
      surpriseCount,
      baseTotal,
      bonusCoins,
      grandTotal,
      foundCollectibles: [],
      nextStore: cleaned,
    }
  }
  const nextCollectibles: Partial<Record<CollectibleId, CollectibleRecord>> = { ...latest.collectibles }
  const mergedMap = new Map<CollectibleId, MergedCollectibleDiscovery>()

  for (const t of job.tufts) {
    if (!t.collectibleId) continue
    const def = getCollectibleDef(t.collectibleId)
    const existedBeforeRound = !!latest.collectibles[t.collectibleId]
    const prev = nextCollectibles[t.collectibleId]

    nextCollectibles[t.collectibleId] = {
      id: def.id,
      name: def.name,
      img: def.img,
      category: def.category,
      firstFoundDate: prev?.firstFoundDate ?? today,
      count: (prev?.count ?? 0) + 1,
      source: '除草草原・正式打工',
    }

    const existingMerged = mergedMap.get(t.collectibleId)
    if (existingMerged) {
      existingMerged.count += 1
    } else {
      mergedMap.set(t.collectibleId, {
        id: t.collectibleId,
        count: 1,
        isNew: !existedBeforeRound,
      })
    }
  }

  // Only consume today's quota if this job started today (cross-day unfinished job belongs to startDate)
  const nextDailyCompleted = consumesToday ? Math.min(MAX_DAILY_ROUNDS, latest.dailyCompleted + 1) : latest.dailyCompleted
  const nextDailyReserved = consumesToday ? Math.max(latest.dailyReserved, nextDailyCompleted) : latest.dailyReserved

  const nextStore: WeedingStore = {
    ...latest,
    dailyDate: today,
    dailyReserved: nextDailyReserved,
    dailyCompleted: nextDailyCompleted,
    totalCompletedJobs: latest.totalCompletedJobs + 1,
    settledJobIds: [...latest.settledJobIds, job.id].slice(-30),
    activeJob: null,
    collectibles: nextCollectibles,
  }
  writeWeedingStore(profileId, nextStore)

  return {
    jobId: job.id,
    newlySettled: true,
    weedCount,
    cloverCount,
    surpriseCount,
    baseTotal,
    bonusCoins,
    grandTotal,
    foundCollectibles: [...mergedMap.values()],
    nextStore,
  }
}

export function getWeedingVillageBadge(profileId: string): { label: string; isActive: boolean } {
  const st = readWeedingStore(profileId)
  if (st.activeJob) {
    return { label: '工作中', isActive: true }
  }
  const q = getWeedingQuota(st)
  if (q.remaining === MAX_DAILY_ROUNDS) return { label: `可打工 ${q.remaining}/${q.total}`, isActive: true }
  if (q.remaining > 0) return { label: `剩餘 ${q.remaining}/${q.total}`, isActive: true }
  return { label: '今日完工', isActive: false }
}
