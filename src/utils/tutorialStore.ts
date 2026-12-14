export type TutorialId =
  | 'village'
  | 'explore_village'
  | 'weeding'
  | 'ramen_cooking'
  | 'ramen_dining'
  | 'battle'
  | 'room'
  | 'shop'
  | 'mistakes'
  | 'food_spring'

export type TutorialStatus = 'unseen' | 'in_progress' | 'completed' | 'skipped'

export interface TutorialRecord {
  status: TutorialStatus
  version: number
  updatedAt: number
}

export type TutorialStore = Partial<Record<TutorialId, TutorialRecord>>

export const TUTORIAL_VERSION = 1

export interface TutorialMeta {
  id: TutorialId
  title: string
  subtitle: string
  category: 'interactive' | 'guide'
}

export const TUTORIAL_CATALOG: TutorialMeta[] = [
  { id: 'explore_village', title: '2.5D 探索村莊・試玩導覽', subtitle: '虛擬搖桿移動、鏡頭縮放、NPC 聊天與進入建築', category: 'guide' },
  { id: 'weeding', title: '除草草原・互動教學', subtitle: '普通雜草點擊、深根長按、成簇滑動與工資說明', category: 'interactive' },
  { id: 'ramen_cooking', title: '拉麵店「郎」・料理教學', subtitle: '獅薩親授煮麵、撈麵、加湯、加料與拖曳出餐', category: 'interactive' },
  { id: 'ramen_dining', title: '拉麵店「郎」・聚餐導覽', subtitle: '邀夥伴點餐、客製口味、確認付款與餐點圖鑑', category: 'guide' },
  { id: 'village', title: '小可愛生活村導覽', subtitle: '六大地標、夥伴管理與共用報酬錢包', category: 'guide' },
  { id: 'battle', title: '英文討伐戰鬥導覽', subtitle: '答題、正常／慢速發音、愛心與連擊解析', category: 'guide' },
  { id: 'room', title: '我的小屋導覽', subtitle: '布置風格、邀請夥伴、收藏圖鑑與日夜切換', category: 'guide' },
  { id: 'shop', title: '鎧甲小攤販導覽', subtitle: '補給道具、討伐裝備與夥伴招募流程', category: 'guide' },
  { id: 'mistakes', title: '師父特訓場導覽', subtitle: '錯題復仇戰與複習紀錄管理', category: 'guide' },
  { id: 'food_spring', title: '美食湧出地導覽', subtitle: '每日免費領取隨機報酬或補給道具', category: 'guide' },
]

function storeKey(profileId: string) {
  return `engquest_tutorials_v1_${profileId}`
}

export function readTutorialStore(profileId: string): TutorialStore {
  try {
    const raw = localStorage.getItem(storeKey(profileId))
    if (raw) {
      const parsed = JSON.parse(raw) as TutorialStore
      if (parsed && typeof parsed === 'object') return parsed
    }
  } catch {
    /* ignore */
  }
  return {}
}

export function writeTutorialStore(profileId: string, st: TutorialStore) {
  try {
    localStorage.setItem(storeKey(profileId), JSON.stringify(st))
  } catch {
    /* ignore */
  }
}

export function getTutorialRecord(profileId: string, id: TutorialId): TutorialRecord {
  const st = readTutorialStore(profileId)
  const rec = st[id]
  if (rec && rec.version === TUTORIAL_VERSION) return rec
  return { status: 'unseen', version: TUTORIAL_VERSION, updatedAt: 0 }
}

/** True only if this certificate has never completed or skipped the current version of this tutorial. */
export function shouldAutoStartTutorial(profileId: string, id: TutorialId): boolean {
  const rec = getTutorialRecord(profileId, id)
  return rec.status === 'unseen'
}

export function setTutorialStatus(profileId: string, id: TutorialId, status: TutorialStatus): TutorialStore {
  const st = readTutorialStore(profileId)
  const next: TutorialStore = {
    ...st,
    [id]: {
      status,
      version: TUTORIAL_VERSION,
      updatedAt: Date.now(),
    },
  }
  writeTutorialStore(profileId, next)
  return next
}

export function resetTutorialForReplay(profileId: string, id: TutorialId): TutorialStore {
  return setTutorialStatus(profileId, id, 'unseen')
}
