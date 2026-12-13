import type { CharacterId, ProfileMeta, Save } from '../types'
import { CHARACTERS, STARTER_CHARACTERS, isCharacterId } from '../data/characters'

const PROFILES_KEY = 'engquest_profiles'
const ACTIVE_KEY = 'engquest_active'
export const saveKey = (profileId: string) => `engquest_save_${profileId}`

export interface AvatarDef {
  id: string
  img: string
  name: string
  crop?: boolean
}

export const AVATARS: AvatarDef[] = CHARACTERS.map((c) => ({
  id: c.id,
  img: c.img,
  name: c.name,
  crop: c.crop,
}))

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
    unlockedCharacters: [...STARTER_CHARACTERS],
    activeCharacter: 'chiikawa',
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

/** Migrate legacy saves safely: auto-unlock starters + any previously selected avatar character. */
export function normalizeSave(parsed: Partial<Save>): Save {
  const def = defaultSave()
  const unlockedSet = new Set<CharacterId>(STARTER_CHARACTERS)
  if (Array.isArray(parsed.unlockedCharacters)) {
    for (const c of parsed.unlockedCharacters) {
      if (isCharacterId(c)) unlockedSet.add(c)
    }
  }
  const legacyAvatar = parsed.profile?.avatar
  if (isCharacterId(legacyAvatar)) unlockedSet.add(legacyAvatar)

  let active: CharacterId = 'chiikawa'
  if (isCharacterId(parsed.activeCharacter)) {
    active = parsed.activeCharacter
    unlockedSet.add(active)
  } else if (isCharacterId(legacyAvatar)) {
    active = legacyAvatar
  } else if (parsed.hero === 'usagi') {
    active = 'usagi'
  }

  return {
    ...def,
    ...parsed,
    items: { ...def.items, ...(parsed.items || {}) },
    settings: { ...def.settings, ...(parsed.settings || {}) },
    unlockedCharacters: [...unlockedSet],
    activeCharacter: active,
    profile: parsed.profile ? { ...parsed.profile, avatar: active } : null,
  }
}

export function loadSave(profileId: string): Save {
  try {
    const raw = localStorage.getItem(saveKey(profileId))
    if (raw) return normalizeSave(JSON.parse(raw) as Partial<Save>)
  } catch {
    /* ignore */
  }
  return defaultSave()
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
  if (vocabCount >= 1500) return { title: '討伐上位者（師父級）', badge: '👑' }
  if (vocabCount >= 900) return { title: '超級打工人', badge: '💼' }
  if (vocabCount >= 450) return { title: '除草檢定 2 級', badge: '🌿' }
  if (vocabCount >= 150) return { title: '除草檢定 5 級', badge: '🌱' }
  return { title: '見習小可愛', badge: '🐹' }
}
