import type { CharacterId } from '../types'
import { todayStr } from './storage'

export const MAX_DAILY_RAMEN_SHIFTS = 2
export const BOWLS_PER_SHIFT = 3
export const WAGE_PER_BOWL = 20
export const FULL_SHIFT_BONUS = 10 // 3*20 + 10 = 70 per shift, max 140/day

export type RamenSizeId = 'small' | 'regular' | 'large'
export type ToppingLevel = 'none' | 'normal' | 'extra'
export type IngredientKey = 'noodles' | 'broth' | 'chashu' | 'sprouts' | 'garlic' | 'greens'
export type RecipeId = 'classic' | 'no_garlic' | 'extra_veggies'

export interface BowlCounts {
  noodles: number
  broth: number
  chashu: number
  sprouts: number
  garlic: number
  greens: number
}

export interface RamenOrder {
  id: string
  recipeId: RecipeId
  name: string
  customerId: CharacterId
  target: BowlCounts
  completed: boolean
}

export interface RamenWorkRound {
  id: string
  startDate: string
  orders: RamenOrder[]
  currentIndex: number
  potState: 'empty' | 'boiling' | 'cooked'
  bowl: BowlCounts
  history: BowlCounts[]
}

export interface RamenRoundSettlement {
  roundId: string
  newlySettled: boolean
  completedBowls: number
  baseWage: number
  bonusWage: number
  totalWage: number
}

export interface DiningReceipt {
  txId: string
  date: string
  diners: CharacterId[]
  sizeId: RamenSizeId
  garlic: ToppingLevel
  veggies: ToppingLevel
  chashu: ToppingLevel
  unitPrice: number
  totalPrice: number
}

export interface RamenStore {
  dailyDate: string
  /** Number of formal shifts reserved/started today (quota consumed on start) */
  dailyWorkUsed: number
  /** Number of formal shifts completed today */
  dailyCompleted: number
  totalFormalShifts: number
  settledRoundIds: string[]
  paidTxIds: string[]
  activeRound: RamenWorkRound | null
  lastSettledRound: Omit<RamenRoundSettlement, 'newlySettled'> | null
  lastDiningReceipt: DiningReceipt | null
  tastedSizes: Partial<Record<RamenSizeId, { firstDate: string; count: number }>>
}

export interface RamenWorkQuota {
  total: number
  reserved: number
  completed: number
  remaining: number
  hasActive: boolean
}

export const RAMEN_MENU: Array<{ id: RamenSizeId; name: string; price: number; img: string; desc: string }> = [
  { id: 'small', name: '迷你郎拉麵', price: 30, img: '/assets/ramen/ramen_bowl_small.png', desc: '小巧剛好的份量，第一次來也能輕鬆完食。' },
  { id: 'regular', name: '經典郎拉麵', price: 50, img: '/assets/ramen/ramen_bowl_regular.png', desc: '滿滿豆芽、厚切叉燒與濃郁豚骨湯頭的招牌款！' },
  { id: 'large', name: '超大份郎拉麵', price: 80, img: '/assets/ramen/ramen_bowl_large.png', desc: '堆成小山的豪華巨碗，討伐完大口吃最過癮！' },
]

export const TOPPING_LABELS: Record<ToppingLevel, string> = {
  none: '不要',
  normal: '普通',
  extra: '加量 (+5)',
}

export const INGREDIENT_META: Record<IngredientKey, { label: string; unit: string }> = {
  noodles: { label: '拉麵', unit: '份' },
  broth: { label: '湯底', unit: '杓' },
  chashu: { label: '叉燒', unit: '片' },
  sprouts: { label: '豆芽菜', unit: '份' },
  garlic: { label: '蒜末', unit: '份' },
  greens: { label: '青菜', unit: '份' },
}

/** Exact verified dining character sprite paths (include red counter & fixed ramen bowl) */
export const RAMEN_DINING_CHAR_IMG: Record<CharacterId, string> = {
  chiikawa: '/assets/characters/ramen/chiikawa_ramen.png',
  hachiware: '/assets/characters/ramen/hachiware_ramen.png',
  usagi: '/assets/characters/ramen/usagi_ramen.png',
  shisa: '/assets/characters/ramen/shisa_ramen.png',
  kurimanju: '/assets/characters/ramen/kurimanju_ramen.png',
  furuhonya: '/assets/characters/ramen/furuhonya_ramen.png',
  momonga: '/assets/characters/ramen/momonga_ramen.png',
  rakko: '/assets/characters/ramen/rakko_ramen.png',
}

/** Verified Shisa NPC poses in Ramen Shop Ro (shisa_serving doubles as happy/celebrate) */
export const SHISA_POSE_IMG = {
  welcome: '/assets/characters/ramen/shisa_welcome.png',
  cooking: '/assets/characters/ramen/shisa_cooking.png',
  plating: '/assets/characters/ramen/shisa_plating.png',
  serving: '/assets/characters/ramen/shisa_serving.png',
} as const

export const DINING_QUOTES: Record<CharacterId, string[]> = {
  chiikawa: ['わァ……！（開心地吹涼麵條！）', 'フンッ……！（大口吃得臉頰鼓鼓的！）'],
  hachiware: ['這湯頭好香喔！一起吃拉麵最幸福了！', '哇——這碗份量好有誠意呢！'],
  usagi: ['ヤハ！ウラ！（呼嚕呼嚕瞬間吃掉一半！）', 'プルルル！（對著濃郁湯頭超滿意！）'],
  shisa: ['師父的拉麵果然世界第一美味！', '今天也很努力，來好好犒賞自己吧！'],
  kurimanju: ['哈——！這濃郁滋味配一口飲料最對味。', '慢慢享用，辛苦後的拉麵特別香。'],
  furuhonya: ['（幸福地微笑，小口品嘗熱騰騰的拉麵 ♡）', '（眼裡閃閃發光，輕輕點頭表示超好吃 ♪）'],
  momonga: ['哼哼！這碗不錯嘛，快誇我吃相也很可愛ッ！', '蒜香跟叉燒都要給我最棒的ッ！'],
  rakko: ['嗯，火候與湯頭恰到好處。', '吃飽喝足，才能繼續迎接下一場挑戰。'],
}

/** Exact starter recipes: [noodles, broth, chashu, sprouts, garlic, greens] */
export const RAMEN_RECIPES: Array<{ id: RecipeId; name: string; target: BowlCounts }> = [
  { id: 'classic', name: '經典郎拉麵', target: { noodles: 1, broth: 1, chashu: 2, sprouts: 2, garlic: 1, greens: 0 } },
  { id: 'no_garlic', name: '不要大蒜', target: { noodles: 1, broth: 1, chashu: 1, sprouts: 2, garlic: 0, greens: 1 } },
  { id: 'extra_veggies', name: '蔬菜加量', target: { noodles: 1, broth: 1, chashu: 2, sprouts: 3, garlic: 1, greens: 2 } },
]

const CUSTOMER_POOL: CharacterId[] = ['chiikawa', 'hachiware', 'usagi', 'kurimanju', 'furuhonya', 'momonga', 'rakko']

export function emptyBowl(): BowlCounts {
  return { noodles: 0, broth: 0, chashu: 0, sprouts: 0, garlic: 0, greens: 0 }
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function createWorkOrders(): RamenOrder[] {
  const recipes = shuffleArr(RAMEN_RECIPES)
  const customers = shuffleArr(CUSTOMER_POOL)
  return recipes.slice(0, BOWLS_PER_SHIFT).map((r, i) => ({
    id: `ord_${Date.now().toString(36)}_${i}`,
    recipeId: r.id,
    name: r.name,
    customerId: customers[i % customers.length],
    target: { ...r.target },
    completed: false,
  }))
}

export function createWorkRound(): RamenWorkRound {
  return {
    id: `ramen_rnd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    startDate: todayStr(),
    orders: createWorkOrders(),
    currentIndex: 0,
    potState: 'empty',
    bowl: emptyBowl(),
    history: [],
  }
}

export function calcDiningUnitPrice(sizeId: RamenSizeId, garlic: ToppingLevel, veggies: ToppingLevel, chashu: ToppingLevel): number {
  const base = RAMEN_MENU.find((m) => m.id === sizeId)?.price ?? 50
  const extras = (garlic === 'extra' ? 1 : 0) + (veggies === 'extra' ? 1 : 0) + (chashu === 'extra' ? 1 : 0)
  return base + extras * 5
}

export function checkBowlDiff(bowl: BowlCounts, target: BowlCounts): string[] {
  const diffs: string[] = []
  const keys: IngredientKey[] = ['noodles', 'broth', 'chashu', 'sprouts', 'garlic', 'greens']
  for (const k of keys) {
    const cur = bowl[k]
    const need = target[k]
    const meta = INGREDIENT_META[k]
    if (cur < need) {
      diffs.push(`${meta.label}還差 ${need - cur} ${meta.unit}`)
    } else if (cur > need) {
      diffs.push(need === 0 ? `這碗不要${meta.label}喔` : `${meta.label}多了 ${cur - need} ${meta.unit}`)
    }
  }
  return diffs
}

function storeKey(profileId: string) {
  return `engquest_ramen_v1_${profileId}`
}

export function readRamenStore(profileId: string): RamenStore {
  const today = todayStr()
  try {
    const raw = localStorage.getItem(storeKey(profileId))
    if (raw) {
      const p = JSON.parse(raw) as Partial<RamenStore>
      const sameDay = p.dailyDate === today
      const activeRound = p.activeRound && Array.isArray(p.activeRound.orders) ? p.activeRound : null
      const used = sameDay ? Math.min(MAX_DAILY_RAMEN_SHIFTS, Math.max(0, Number(p.dailyWorkUsed) || 0)) : 0
      const inferredCompleted = sameDay
        ? Math.max(0, used - (activeRound && activeRound.startDate === today ? 1 : 0))
        : 0
      const completed = sameDay
        ? Math.min(MAX_DAILY_RAMEN_SHIFTS, Math.max(inferredCompleted, Number(p.dailyCompleted) || 0))
        : 0
      return {
        dailyDate: today,
        dailyWorkUsed: Math.min(MAX_DAILY_RAMEN_SHIFTS, Math.max(used, completed)),
        dailyCompleted: completed,
        totalFormalShifts: Math.max(0, Number(p.totalFormalShifts) || 0),
        settledRoundIds: Array.isArray(p.settledRoundIds) ? p.settledRoundIds.slice(-30) : [],
        paidTxIds: Array.isArray(p.paidTxIds) ? p.paidTxIds.slice(-30) : [],
        activeRound,
        lastSettledRound: p.lastSettledRound ?? null,
        lastDiningReceipt: p.lastDiningReceipt ?? null,
        tastedSizes: p.tastedSizes && typeof p.tastedSizes === 'object' ? p.tastedSizes : {},
      }
    }
  } catch {
    /* ignore */
  }
  return {
    dailyDate: today,
    dailyWorkUsed: 0,
    dailyCompleted: 0,
    totalFormalShifts: 0,
    settledRoundIds: [],
    paidTxIds: [],
    activeRound: null,
    lastSettledRound: null,
    lastDiningReceipt: null,
    tastedSizes: {},
  }
}

export function getRamenQuota(st: RamenStore): RamenWorkQuota {
  const reserved = Math.min(MAX_DAILY_RAMEN_SHIFTS, Math.max(st.dailyWorkUsed, st.dailyCompleted))
  return {
    total: MAX_DAILY_RAMEN_SHIFTS,
    reserved,
    completed: Math.min(MAX_DAILY_RAMEN_SHIFTS, st.dailyCompleted),
    remaining: Math.max(0, MAX_DAILY_RAMEN_SHIFTS - reserved),
    hasActive: !!st.activeRound,
  }
}

export function getRamenVillageBadge(profileId: string): { label: string; isActive: boolean } {
  const st = readRamenStore(profileId)
  if (st.activeRound) return { label: '工作中', isActive: true }
  const q = getRamenQuota(st)
  if (q.remaining === MAX_DAILY_RAMEN_SHIFTS) return { label: `可打工 ${q.remaining}/${q.total}`, isActive: true }
  if (q.remaining > 0) return { label: `剩餘 ${q.remaining}/${q.total}`, isActive: true }
  return { label: '今日完工', isActive: false }
}

export function writeRamenStore(profileId: string, st: RamenStore) {
  try {
    localStorage.setItem(
      storeKey(profileId),
      JSON.stringify({
        ...st,
        settledRoundIds: st.settledRoundIds.slice(-30),
        paidTxIds: st.paidTxIds.slice(-30),
      }),
    )
  } catch {
    /* ignore */
  }
}

/** Reserves 1 formal shift quota immediately on start so mid-shift refresh/exit resumes cleanly without double-deducting. */
export function startOrResumeFormalRound(profileId: string): { ok: boolean; round: RamenWorkRound | null; store: RamenStore } {
  const cur = readRamenStore(profileId)
  if (cur.activeRound) {
    return { ok: true, round: cur.activeRound, store: cur }
  }
  if (cur.dailyWorkUsed >= MAX_DAILY_RAMEN_SHIFTS) {
    return { ok: false, round: null, store: cur }
  }
  const round = createWorkRound()
  const next: RamenStore = {
    ...cur,
    dailyDate: todayStr(),
    dailyWorkUsed: cur.dailyWorkUsed + 1,
    activeRound: round,
    lastSettledRound: null,
  }
  writeRamenStore(profileId, next)
  return { ok: true, round, store: next }
}

/** Idempotent formal round wage settlement (credits once per unique round ID; enforces daily hard cap; cross-day unfinished round belongs to startDate). */
export function settleRamenRound(profileId: string, round: RamenWorkRound): { result: RamenRoundSettlement; store: RamenStore } {
  const latest = readRamenStore(profileId)
  const today = todayStr()
  const consumesToday = round.startDate === today
  const completedBowls = round.orders.filter((o) => o.completed).length
  const baseWage = completedBowls * WAGE_PER_BOWL
  const bonusWage = completedBowls >= BOWLS_PER_SHIFT ? FULL_SHIFT_BONUS : 0
  const totalWage = baseWage + bonusWage

  if (latest.settledRoundIds.includes(round.id) || (consumesToday && latest.dailyCompleted >= MAX_DAILY_RAMEN_SHIFTS)) {
    const cleaned = latest.activeRound?.id === round.id ? { ...latest, activeRound: null } : latest
    if (cleaned !== latest) writeRamenStore(profileId, cleaned)
    return {
      result: { roundId: round.id, newlySettled: false, completedBowls, baseWage, bonusWage, totalWage },
      store: cleaned,
    }
  }

  const nextDailyCompleted = consumesToday
    ? Math.min(MAX_DAILY_RAMEN_SHIFTS, latest.dailyCompleted + 1)
    : latest.dailyCompleted
  const nextDailyUsed = consumesToday
    ? Math.max(latest.dailyWorkUsed, nextDailyCompleted)
    : latest.dailyWorkUsed

  const settledSummary = { roundId: round.id, completedBowls, baseWage, bonusWage, totalWage }
  const next: RamenStore = {
    ...latest,
    dailyDate: today,
    dailyWorkUsed: nextDailyUsed,
    dailyCompleted: nextDailyCompleted,
    totalFormalShifts: latest.totalFormalShifts + 1,
    settledRoundIds: [...latest.settledRoundIds, round.id].slice(-30),
    activeRound: null,
    lastSettledRound: settledSummary,
  }
  writeRamenStore(profileId, next)
  return {
    result: { ...settledSummary, newlySettled: true },
    store: next,
  }
}

/** Idempotent dining transaction recorder (prevents double-charging the same txId). */
export function recordDiningPayment(
  profileId: string,
  receipt: DiningReceipt,
): { accepted: boolean; store: RamenStore } {
  const latest = readRamenStore(profileId)
  if (latest.paidTxIds.includes(receipt.txId)) {
    return { accepted: false, store: latest }
  }
  const prevTasted = latest.tastedSizes[receipt.sizeId]
  const next: RamenStore = {
    ...latest,
    paidTxIds: [...latest.paidTxIds, receipt.txId].slice(-30),
    lastDiningReceipt: receipt,
    tastedSizes: {
      ...latest.tastedSizes,
      [receipt.sizeId]: {
        firstDate: prevTasted?.firstDate ?? todayStr(),
        count: (prevTasted?.count ?? 0) + 1,
      },
    },
  }
  writeRamenStore(profileId, next)
  return { accepted: true, store: next }
}
