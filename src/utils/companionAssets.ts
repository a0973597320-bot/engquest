import type { CharacterId } from '../types'

export type CharacterScene = 'daily' | 'weeding' | 'sleep'

/** Official daily poses (room daytime, selectors, village, leisure) */
export const DAILY_CHAR_IMG: Record<CharacterId, string> = {
  chiikawa: '/assets/characters/daily/chiikawa_daily.png',
  hachiware: '/assets/characters/daily/hachiware_daily.png',
  usagi: '/assets/characters/daily/usagi_daily.png',
  momonga: '/assets/characters/daily/momonga_daily.png',
  rakko: '/assets/characters/daily/rakko_daily.png',
  shisa: '/assets/characters/daily/shisa_daily.png',
  kurimanju: '/assets/characters/daily/kurimanju_daily.png',
  furuhonya: '/assets/characters/daily/furuhonya_daily.png',
}

/** Official dedicated weeding poses (rakko & furuhonya safely fall back to daily) */
export const WEEDING_CHAR_IMG: Record<CharacterId, string> = {
  chiikawa: '/assets/characters/weeding/chiikawa_weeding.png',
  hachiware: '/assets/characters/weeding/hachiware_weeding.png',
  usagi: '/assets/characters/weeding/usagi_weeding.png',
  momonga: '/assets/characters/weeding/momonga_weeding.png',
  kurimanju: '/assets/characters/weeding/kurimanju_weeding.png',
  shisa: '/assets/characters/weeding/shisa_weeding.png',
  rakko: DAILY_CHAR_IMG.rakko,
  furuhonya: DAILY_CHAR_IMG.furuhonya,
}

/** Official dedicated sleeping poses (rakko & furuhonya safely fall back to daily) */
export const SLEEP_CHAR_IMG: Record<CharacterId, string> = {
  chiikawa: '/assets/characters/sleep/chiikawa_sleep.png',
  hachiware: '/assets/characters/sleep/hachiware_sleep.png',
  usagi: '/assets/characters/sleep/usagi_sleep.png',
  momonga: '/assets/characters/sleep/momonga_sleep.png',
  kurimanju: '/assets/characters/sleep/kurimanju_sleep.png',
  shisa: '/assets/characters/sleep/shisa_sleep.png',
  rakko: DAILY_CHAR_IMG.rakko,
  furuhonya: DAILY_CHAR_IMG.furuhonya,
}

const DEDICATED_ACTION_IDS = new Set<CharacterId>([
  'chiikawa',
  'hachiware',
  'usagi',
  'momonga',
  'kurimanju',
  'shisa',
])

export function hasDedicatedWeedingSprite(id: CharacterId): boolean {
  return DEDICATED_ACTION_IDS.has(id)
}

export function hasDedicatedSleepSprite(id: CharacterId): boolean {
  return DEDICATED_ACTION_IDS.has(id)
}

/** Unified scene-aware character sprite resolver (never touches battle sprites). */
export function resolveCharacterSprite(id: CharacterId, scene: CharacterScene): string {
  if (scene === 'weeding') return WEEDING_CHAR_IMG[id] ?? DAILY_CHAR_IMG[id] ?? DAILY_CHAR_IMG.chiikawa
  if (scene === 'sleep') return SLEEP_CHAR_IMG[id] ?? DAILY_CHAR_IMG[id] ?? DAILY_CHAR_IMG.chiikawa
  return DAILY_CHAR_IMG[id] ?? DAILY_CHAR_IMG.chiikawa
}

/** Per-character visual proportion multiplier accounting for transparent PNG visible bbox. */
export function getCharacterVisualScale(id: CharacterId, scene: CharacterScene): number {
  if (scene === 'weeding') {
    if (id === 'usagi') return 1.06
    if (id === 'momonga') return 1.05
    if (id === 'chiikawa') return 1.04
    if (id === 'rakko' || id === 'furuhonya') return 0.96
    return 1.02
  }
  if (scene === 'sleep') {
    if (id === 'shisa') return 1.04
    if (id === 'usagi') return 1.02
    if (id === 'rakko' || id === 'furuhonya') return 0.94
    return 1.0
  }
  if (id === 'usagi') return 1.05
  if (id === 'momonga') return 1.02
  return 1.0
}

export const CHARACTER_PERSONALITY: Record<CharacterId, string> = {
  chiikawa: '有點愛哭但非常努力的小可愛',
  hachiware: '開朗溫柔、總會替大家打氣的好夥伴',
  usagi: '元氣滿滿、自由奔放的「ヤハ！」奇才',
  shisa: '勤奮認真的超級打工人，最愛拉麵店「郎」',
  kurimanju: '悠閒自在、懂得享受生活的前輩',
  furuhonya: '溫柔害羞、熱愛閱讀與繪本的舊書商',
  momonga: '愛撒嬌耍賴、隨時想被稱讚可愛',
  rakko: '沉穩可靠的討伐排行第一師父',
}

// ============================================================
// Independent per-profile lifestyle companion settings
// (Backward-compatible; completely separate from battle activeCharacter)
// ============================================================

export interface LifestyleCompanions {
  /** Daily companion for Village & general leisure (null = default to battle activeCharacter) */
  dailyPartnerId: CharacterId | null
  /** Weeding companion (null = follow dailyPartnerId) */
  weedingPartnerId: CharacterId | null
  /** Independent 2.5D Village exploration avatar (null = default to dailyPartnerId) */
  exploreAvatarId?: CharacterId | null
  /** Timestamp for conflict-safe cloud sync merge */
  exploreAvatarUpdatedAt?: number
}

function lifestyleKey(profileId: string) {
  return `engquest_lifestyle_companions_${profileId}`
}

export function readLifestyleCompanions(profileId: string): LifestyleCompanions {
  try {
    const raw = localStorage.getItem(lifestyleKey(profileId))
    if (raw) {
      const p = JSON.parse(raw) as Partial<LifestyleCompanions>
      return {
        dailyPartnerId: p.dailyPartnerId ?? null,
        weedingPartnerId: p.weedingPartnerId ?? null,
        exploreAvatarId: p.exploreAvatarId ?? null,
        exploreAvatarUpdatedAt: typeof p.exploreAvatarUpdatedAt === 'number' ? p.exploreAvatarUpdatedAt : 0,
      }
    }
  } catch {
    /* ignore */
  }
  return { dailyPartnerId: null, weedingPartnerId: null, exploreAvatarId: null, exploreAvatarUpdatedAt: 0 }
}

export function getEffectiveExploreAvatar(
  profileId: string,
  battleActiveId: CharacterId,
  unlockedChars: CharacterId[],
): CharacterId {
  const st = readLifestyleCompanions(profileId)
  if (st.exploreAvatarId && unlockedChars.includes(st.exploreAvatarId)) {
    return st.exploreAvatarId
  }
  const daily = getEffectiveDailyPartner(profileId, battleActiveId, unlockedChars)
  if (unlockedChars.includes(daily)) return daily
  return unlockedChars[0] ?? 'chiikawa'
}

export function setExploreAvatar(profileId: string, id: CharacterId): LifestyleCompanions {
  const cur = readLifestyleCompanions(profileId)
  const next: LifestyleCompanions = {
    ...cur,
    exploreAvatarId: id,
    exploreAvatarUpdatedAt: Date.now(),
  }
  writeLifestyleCompanions(profileId, next)
  return next
}

export function writeLifestyleCompanions(profileId: string, next: LifestyleCompanions) {
  try {
    localStorage.setItem(lifestyleKey(profileId), JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

export function getEffectiveDailyPartner(
  profileId: string,
  battleFallback: CharacterId,
  unlocked: CharacterId[],
): CharacterId {
  const pref = readLifestyleCompanions(profileId)
  if (pref.dailyPartnerId && unlocked.includes(pref.dailyPartnerId)) return pref.dailyPartnerId
  if (unlocked.includes(battleFallback)) return battleFallback
  return unlocked[0] ?? 'chiikawa'
}

export function getEffectiveWeedingPartner(
  profileId: string,
  battleFallback: CharacterId,
  unlocked: CharacterId[],
  legacyWeedingId?: CharacterId | null,
): { id: CharacterId; followingDaily: boolean } {
  const pref = readLifestyleCompanions(profileId)
  if (pref.weedingPartnerId && unlocked.includes(pref.weedingPartnerId)) {
    return { id: pref.weedingPartnerId, followingDaily: false }
  }
  if (pref.weedingPartnerId === null && legacyWeedingId && unlocked.includes(legacyWeedingId)) {
    return { id: legacyWeedingId, followingDaily: false }
  }
  return {
    id: getEffectiveDailyPartner(profileId, battleFallback, unlocked),
    followingDaily: true,
  }
}
