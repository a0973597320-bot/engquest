import type { ProfileMeta, Save } from '../types'

const PROFILES_KEY = 'engquest_profiles'
const ACTIVE_KEY = 'engquest_active'
export const saveKey = (profileId: string) => `engquest_save_${profileId}`

export interface AvatarDef {
  id: string
  img: string
  name: string
  crop?: boolean
}

export const AVATARS: AvatarDef[] = [
  { id: 'chiikawa', img: '/assets/characters/chiikawa.png', name: '吉伊卡哇' },
  { id: 'usagi', img: '/assets/characters/usagi.png', name: '烏薩奇' },
  { id: 'hachiware', img: '/assets/characters/hachiware_charge.png', name: '小八', crop: true },
  { id: 'chiikawa_nervous', img: '/assets/characters/chiikawa_nervous.png', name: '發抖吉伊', crop: true },
  { id: 'rakko', img: '/assets/characters/rakko.png', name: '海獺師父' },
  { id: 'kurimanju', img: '/assets/characters/kurimanju.png', name: '栗子饅頭' },
  { id: 'furuhonya', img: '/assets/characters/furuhonya.png', name: '古本屋' },
  { id: 'shisa', img: '/assets/characters/shisa.png', name: '風獅爺' },
  { id: 'momonga', img: '/assets/scenes/momonga_night.png', name: '飛鼠', crop: true },
]

/** Map any legacy RPG avatar id safely to Chiikawa. */
export function resolveAvatar(id: string | undefined): AvatarDef {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0]
}

export function defaultSave(): Save {
  return {
    v: 1, profile: null, coins: 100,
    items: { fifty: 1, hint: 1, heal: 1, double: 1 },
    weapons: ['wood'],
    equippedWeapon: 'wood',
    hero: 'chiikawa',
    streak: { count: 0, last: '' }, stars: {}, unlocked: {}, mistakes: {},
    custom: { vocab: [], chapters: [] },
    settings: {
      sfx: true,
      speech: true,
      autoSpeak: true,
      bgm: true,
      bgmVolume: 0.4,
      bgmTrack: 'pajama',
      voice: true,
      speechRate: 1.0,
      autoSkipStory: false,
      vibrate: true,
      theme: 'pastel',
    },
    mode: 'noob', updatedAt: 0,
  }
}

export function loadSave(profileId: string): Save {
  const def = defaultSave()
  try {
    const raw = localStorage.getItem(saveKey(profileId))
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Save>
      return {
        ...def,
        ...parsed,
        items: { ...def.items, ...(parsed.items || {}) },
        settings: { ...def.settings, ...(parsed.settings || {}) },
      }
    }
  } catch {
    /* ignore */
  }
  return def
}

export function writeSave(profileId: string, s: Save) {
  try {
    localStorage.setItem(saveKey(profileId), JSON.stringify(s))
  } catch {
    /* quota */
  }
}

export function listProfiles(): ProfileMeta[] {
  try {
    return (JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]') as ProfileMeta[]).filter((p) => p.kind === 'local')
  } catch {
    return []
  }
}
export function saveProfiles(list: ProfileMeta[]) {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(list))
}
export function newLocalProfileId() {
  return 'local_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}
export function getActive(): string | null {
  return localStorage.getItem(ACTIVE_KEY)
}
export function setActive(id: string | null) {
  if (id) localStorage.setItem(ACTIVE_KEY, id)
  else localStorage.removeItem(ACTIVE_KEY)
}
export function deleteProfile(id: string) {
  localStorage.removeItem(saveKey(id))
  saveProfiles(listProfiles().filter((p) => p.id !== id))
}

export function todayStr(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function totalStars(s: Save) {
  return Object.values(s.stars).reduce((a, arr) => a + arr.reduce((x, y) => x + y, 0), 0)
}

export function getRankTitle(vocabCount: number): { title: string; badge: string } {
  if (vocabCount >= 130) return { title: '討伐上位者（師父級）', badge: '👑' }
  if (vocabCount >= 90) return { title: '超級打工人', badge: '💼' }
  if (vocabCount >= 50) return { title: '除草檢定 2 級', badge: '🌿' }
  if (vocabCount >= 20) return { title: '除草檢定 5 級', badge: '🌱' }
  return { title: '見習小可愛', badge: '🐹' }
}
