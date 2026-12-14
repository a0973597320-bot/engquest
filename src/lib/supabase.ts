import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Save } from '../types'
import { getRankTitle, totalStars } from '../utils/storage'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseEnabled = !!(url && key)
export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(url!, key!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

// ============================================================
// 6-Char Sync Code & Friends List (per profileId, localStorage)
// ============================================================

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // excludes confusing 0/O/1/I

export function normalizeSyncCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

export function generateSyncCode(): string {
  let out = ''
  for (let i = 0; i < 6; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  }
  return out
}

function syncCodeKey(profileId: string) {
  return `engquest_sync_code_${profileId}`
}

function friendsKey(profileId: string) {
  return `engquest_friends_${profileId}`
}

function lastSyncKey(profileId: string) {
  return `engquest_last_sync_${profileId}`
}

export function getOrCreateSyncCode(profileId: string): string {
  try {
    const existing = localStorage.getItem(syncCodeKey(profileId))
    if (existing && normalizeSyncCode(existing).length === 6) {
      return normalizeSyncCode(existing)
    }
    const fresh = generateSyncCode()
    localStorage.setItem(syncCodeKey(profileId), fresh)
    return fresh
  } catch {
    return generateSyncCode()
  }
}

export function setProfileSyncCode(profileId: string, code: string) {
  const norm = normalizeSyncCode(code)
  if (norm.length !== 6) return
  try {
    localStorage.setItem(syncCodeKey(profileId), norm)
  } catch {
    /* ignore */
  }
}

export function readLastSyncedAt(profileId: string): string | null {
  try {
    return localStorage.getItem(lastSyncKey(profileId))
  } catch {
    return null
  }
}

export function writeLastSyncedAt(profileId: string, iso: string) {
  try {
    localStorage.setItem(lastSyncKey(profileId), iso)
  } catch {
    /* ignore */
  }
}

export function getFriendCodes(profileId: string): string[] {
  try {
    const raw = localStorage.getItem(friendsKey(profileId))
    if (!raw) return []
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return [...new Set(arr.map((c) => normalizeSyncCode(String(c))).filter((c) => c.length === 6))]
  } catch {
    return []
  }
}

export function saveFriendCodes(profileId: string, codes: string[]) {
  const clean = [...new Set(codes.map(normalizeSyncCode).filter((c) => c.length === 6))]
  try {
    localStorage.setItem(friendsKey(profileId), JSON.stringify(clean))
  } catch {
    /* ignore */
  }
}

export function addFriendCode(profileId: string, rawCode: string, ownCode: string): { ok: boolean; error?: string; codes: string[] } {
  const code = normalizeSyncCode(rawCode)
  const cur = getFriendCodes(profileId)
  if (code.length !== 6) return { ok: false, error: '請輸入完整的 6 碼同步碼', codes: cur }
  if (code === normalizeSyncCode(ownCode)) return { ok: false, error: '不能加入自己的同步碼喔！', codes: cur }
  if (cur.includes(code)) return { ok: false, error: '這位朋友已經在好友清單裡囉！', codes: cur }
  const next = [...cur, code]
  saveFriendCodes(profileId, next)
  return { ok: true, codes: next }
}

export function removeFriendCode(profileId: string, code: string): string[] {
  const norm = normalizeSyncCode(code)
  const next = getFriendCodes(profileId).filter((c) => c !== norm)
  saveFriendCodes(profileId, next)
  return next
}

// ============================================================
// Cloud Save Bundle (player_saves) & Leaderboard (leaderboard_entries)
// ============================================================

export interface CloudSaveBundle {
  save: Save
  friends: string[]
  room?: unknown
  weeding?: unknown
  ramen?: unknown
  lifestyleCompanions?: unknown
  tutorials?: unknown
}

export interface LeaderboardEntryRow {
  sync_code: string
  nickname: string
  avatar_character: string
  title: string
  total_stars: number
  words_mastered: number
  coins: number
  updated_at?: string
}

function readJsonLocal(keyName: string): unknown {
  try {
    const raw = localStorage.getItem(keyName)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined
  }
}

function writeJsonLocal(keyName: string, val: unknown) {
  if (val === undefined || val === null) return
  try {
    localStorage.setItem(keyName, JSON.stringify(val))
  } catch {
    /* ignore */
  }
}

function mergeDailyWeeding(localVal: unknown, cloudVal: unknown): unknown {
  if (!cloudVal || typeof cloudVal !== 'object') return localVal
  if (!localVal || typeof localVal !== 'object') return cloudVal
  const loc = localVal as Record<string, unknown>
  const cld = cloudVal as Record<string, unknown>
  const sameDate = typeof loc.dailyDate === 'string' && loc.dailyDate === cld.dailyDate
  const settled = [
    ...new Set([
      ...(Array.isArray(loc.settledJobIds) ? (loc.settledJobIds as string[]) : []),
      ...(Array.isArray(cld.settledJobIds) ? (cld.settledJobIds as string[]) : []),
    ]),
  ].slice(-30)
  const locRes = Number(loc.dailyReserved ?? loc.dailyCompleted ?? 0) || 0
  const cldRes = Number(cld.dailyReserved ?? cld.dailyCompleted ?? 0) || 0
  const locComp = Number(loc.dailyCompleted ?? 0) || 0
  const cldComp = Number(cld.dailyCompleted ?? 0) || 0
  return {
    ...cld,
    dailyReserved: sameDate ? Math.max(locRes, cldRes) : cldRes,
    dailyCompleted: sameDate ? Math.max(locComp, cldComp) : cldComp,
    totalCompletedJobs: Math.max(Number(loc.totalCompletedJobs) || 0, Number(cld.totalCompletedJobs) || 0),
    settledJobIds: settled,
    collectibles: {
      ...((loc.collectibles as Record<string, unknown>) || {}),
      ...((cld.collectibles as Record<string, unknown>) || {}),
    },
  }
}

function mergeDailyRamen(localVal: unknown, cloudVal: unknown): unknown {
  if (!cloudVal || typeof cloudVal !== 'object') return localVal
  if (!localVal || typeof localVal !== 'object') return cloudVal
  const loc = localVal as Record<string, unknown>
  const cld = cloudVal as Record<string, unknown>
  const sameDate = typeof loc.dailyDate === 'string' && loc.dailyDate === cld.dailyDate
  const settled = [
    ...new Set([
      ...(Array.isArray(loc.settledRoundIds) ? (loc.settledRoundIds as string[]) : []),
      ...(Array.isArray(cld.settledRoundIds) ? (cld.settledRoundIds as string[]) : []),
    ]),
  ].slice(-30)
  const paid = [
    ...new Set([
      ...(Array.isArray(loc.paidTxIds) ? (loc.paidTxIds as string[]) : []),
      ...(Array.isArray(cld.paidTxIds) ? (cld.paidTxIds as string[]) : []),
    ]),
  ].slice(-30)
  const locUsed = Number(loc.dailyWorkUsed ?? 0) || 0
  const cldUsed = Number(cld.dailyWorkUsed ?? 0) || 0
  const locComp = Number(loc.dailyCompleted ?? 0) || 0
  const cldComp = Number(cld.dailyCompleted ?? 0) || 0
  return {
    ...cld,
    dailyWorkUsed: sameDate ? Math.max(locUsed, cldUsed) : cldUsed,
    dailyCompleted: sameDate ? Math.max(locComp, cldComp) : cldComp,
    totalFormalShifts: Math.max(Number(loc.totalFormalShifts) || 0, Number(cld.totalFormalShifts) || 0),
    settledRoundIds: settled,
    paidTxIds: paid,
    tastedSizes: {
      ...((loc.tastedSizes as Record<string, unknown>) || {}),
      ...((cld.tastedSizes as Record<string, unknown>) || {}),
    },
  }
}

export function buildCloudBundle(profileId: string, save: Save): CloudSaveBundle {
  return {
    save,
    friends: getFriendCodes(profileId),
    room: readJsonLocal(`engquest_room_${profileId}`),
    weeding: readJsonLocal(`engquest_weeding_v2_${profileId}`),
    ramen: readJsonLocal(`engquest_ramen_v1_${profileId}`),
    lifestyleCompanions: readJsonLocal(`engquest_lifestyle_companions_${profileId}`),
    tutorials: readJsonLocal(`engquest_tutorials_v1_${profileId}`),
  }
}

export function restoreCloudLifestyleData(profileId: string, bundle: CloudSaveBundle) {
  if (Array.isArray(bundle.friends)) saveFriendCodes(profileId, bundle.friends)
  writeJsonLocal(`engquest_room_${profileId}`, bundle.room)
  const mergedWeeding = mergeDailyWeeding(readJsonLocal(`engquest_weeding_v2_${profileId}`), bundle.weeding)
  const mergedRamen = mergeDailyRamen(readJsonLocal(`engquest_ramen_v1_${profileId}`), bundle.ramen)
  writeJsonLocal(`engquest_weeding_v2_${profileId}`, mergedWeeding)
  writeJsonLocal(`engquest_ramen_v1_${profileId}`, mergedRamen)
  // Merge lifestyleCompanions without letting an older snapshot overwrite a newer exploreAvatarId
  const localComp = readJsonLocal(`engquest_lifestyle_companions_${profileId}`) as Record<string, unknown> | undefined
  const cloudComp = bundle.lifestyleCompanions as Record<string, unknown> | undefined
  if (cloudComp && typeof cloudComp === 'object') {
    const locTs = Number(localComp?.exploreAvatarUpdatedAt) || 0
    const cldTs = Number(cloudComp.exploreAvatarUpdatedAt) || 0
    const mergedComp =
      locTs > cldTs && localComp
        ? {
            ...cloudComp,
            exploreAvatarId: localComp.exploreAvatarId,
            exploreAvatarUpdatedAt: locTs,
          }
        : cloudComp
    writeJsonLocal(`engquest_lifestyle_companions_${profileId}`, mergedComp)
  }
  writeJsonLocal(`engquest_tutorials_v1_${profileId}`, bundle.tutorials)
}

/** Silently upserts player save + leaderboard entry using the 6-char sync_code. Never throws. */
export async function upsertPlayerSave(
  syncCode: string,
  profileId: string,
  save: Save,
): Promise<{ ok: boolean; syncedAt?: string; error?: string }> {
  if (!supabase) return { ok: false, error: '尚未設定雲端同步（純本地模式）' }
  const code = normalizeSyncCode(syncCode)
  if (code.length !== 6) return { ok: false, error: '同步碼格式無效' }

  const nowIso = new Date().toISOString()
  const nickname = save.profile?.nickname?.trim() || '除草新人'
  const avatarCharacter = save.activeCharacter ?? save.profile?.avatar ?? 'chiikawa'
  const wordsMastered = Object.keys(save.unlocked).length
  const stars = totalStars(save)
  const rank = getRankTitle(wordsMastered)
  const bundle = buildCloudBundle(profileId, save)

  try {
    const { data: authData } = await supabase.auth.getSession()
    const ownerUserId = authData.session?.user?.id ?? null

    const saveRow: Record<string, unknown> = {
      sync_code: code,
      nickname,
      save_data: bundle,
      updated_at: nowIso,
    }
    if (ownerUserId) saveRow.owner_user_id = ownerUserId

    const { error: saveErr } = await supabase
      .from('player_saves')
      .upsert(saveRow, { onConflict: 'sync_code' })
    if (saveErr) return { ok: false, error: saveErr.message }

    const lbRow: Record<string, unknown> = {
      sync_code: code,
      nickname,
      avatar_character: avatarCharacter,
      title: rank.title,
      total_stars: stars,
      words_mastered: wordsMastered,
      coins: save.coins,
      updated_at: nowIso,
    }
    if (ownerUserId) lbRow.owner_user_id = ownerUserId

    // Upsert leaderboard entry right after
    await supabase
      .from('leaderboard_entries')
      .upsert(lbRow, { onConflict: 'sync_code' })

    writeLastSyncedAt(profileId, nowIso)
    return { ok: true, syncedAt: nowIso }
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || '網路異常，已保存於本機' }
  }
}

/** Fetches a save bundle from player_saves by 6-char sync_code. */
export async function fetchPlayerSaveByCode(
  rawCode: string,
): Promise<{ ok: boolean; bundle?: CloudSaveBundle; nickname?: string; updatedAt?: string; error?: string }> {
  if (!supabase) return { ok: false, error: '尚未設定 Supabase 雲端同步' }
  const code = normalizeSyncCode(rawCode)
  if (code.length !== 6) return { ok: false, error: '請輸入正確的 6 碼同步碼' }

  try {
    const { data, error } = await supabase
      .from('player_saves')
      .select('sync_code, nickname, save_data, updated_at')
      .eq('sync_code', code)
      .maybeSingle()

    if (error) return { ok: false, error: error.message }
    if (!data || !data.save_data) return { ok: false, error: `找不到同步碼「${code}」的雲端存檔` }

    const raw = data.save_data as Partial<CloudSaveBundle> & Partial<Save>
    let bundle: CloudSaveBundle
    if (raw.save && typeof raw.save === 'object') {
      bundle = {
        save: raw.save as Save,
        friends: Array.isArray(raw.friends) ? raw.friends : [],
        room: raw.room,
        weeding: raw.weeding,
        ramen: raw.ramen,
        lifestyleCompanions: raw.lifestyleCompanions,
        tutorials: raw.tutorials,
      }
    } else if (typeof raw.coins === 'number' && typeof raw.unlocked === 'object') {
      bundle = { save: raw as Save, friends: [] }
    } else {
      return { ok: false, error: '雲端存檔格式無法辨識' }
    }

    return {
      ok: true,
      bundle,
      nickname: data.nickname || bundle.save.profile?.nickname || '除草新人',
      updatedAt: data.updated_at,
    }
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || '連線失敗，請稍後再試' }
  }
}

/** Fetches leaderboard entries for self + friends by sync codes, ordered by total_stars & words_mastered. */
export async function fetchFriendsLeaderboard(codes: string[]): Promise<{ ok: boolean; rows: LeaderboardEntryRow[]; error?: string }> {
  if (!supabase) return { ok: false, rows: [], error: 'offline' }
  const clean = [...new Set(codes.map(normalizeSyncCode).filter((c) => c.length === 6))]
  if (!clean.length) return { ok: true, rows: [] }
  try {
    const { data, error } = await supabase
      .from('leaderboard_entries')
      .select('*')
      .in('sync_code', clean)
      .order('total_stars', { ascending: false })
      .order('words_mastered', { ascending: false })
    if (error) return { ok: false, rows: [], error: error.message }
    return { ok: true, rows: (data as LeaderboardEntryRow[]) || [] }
  } catch (e) {
    return { ok: false, rows: [], error: (e as Error)?.message || '網路異常' }
  }
}

/** Fetches top 50 global leaderboard entries ordered by total_stars & words_mastered. */
export async function fetchGlobalLeaderboard(limit = 50): Promise<{ ok: boolean; rows: LeaderboardEntryRow[]; error?: string }> {
  if (!supabase) return { ok: false, rows: [], error: 'offline' }
  try {
    const { data, error } = await supabase
      .from('leaderboard_entries')
      .select('*')
      .order('total_stars', { ascending: false })
      .order('words_mastered', { ascending: false })
      .limit(limit)
    if (error) return { ok: false, rows: [], error: error.message }
    return { ok: true, rows: (data as LeaderboardEntryRow[]) || [] }
  } catch (e) {
    return { ok: false, rows: [], error: (e as Error)?.message || '網路異常' }
  }
}

// ============================================================
// Legacy Supabase Auth helpers (preserved for backward compatibility)
// ============================================================

export async function pullProgress(userId: string): Promise<Save | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('user_progress').select('*').eq('user_id', userId).maybeSingle()
  if (error || !data) return null
  return {
    v: 1,
    profile: data.nickname ? { nickname: data.nickname, avatar: data.avatar } : null,
    coins: data.coins, items: data.items, streak: data.streak, stars: data.stars, unlocked: data.unlocked,
    mistakes: data.mistakes, custom: data.custom, settings: data.settings, mode: data.mode, updatedAt: Number(data.updated_at),
  } as Save
}

export async function pushProgress(userId: string, s: Save): Promise<boolean> {
  if (!supabase) return false
  const { error } = await supabase.from('user_progress').upsert({
    user_id: userId,
    nickname: s.profile?.nickname ?? null,
    avatar: s.profile?.avatar ?? null,
    mode: s.mode, coins: s.coins, items: s.items, streak: s.streak, stars: s.stars, unlocked: s.unlocked,
    mistakes: s.mistakes, custom: s.custom, settings: s.settings, updated_at: s.updatedAt,
  })
  return !error
}

export async function pushLeaderboard(userId: string, s: Save): Promise<void> {
  if (!supabase || !s.profile) return
  const total = Object.values(s.stars).reduce((a, arr) => a + arr.reduce((x, y) => x + y, 0), 0)
  await supabase.from('leaderboard_profiles').upsert({
    user_id: userId, nickname: s.profile.nickname, avatar: s.profile.avatar,
    streak_days: s.streak.count, vocab_unlocked_count: Object.keys(s.unlocked).length, total_stars: total,
    updated_at: new Date().toISOString(),
  })
}

export interface LbRow {
  user_id: string
  nickname: string
  avatar: string
  streak_days: number
  vocab_unlocked_count: number
  total_stars: number
}

export async function fetchLeaderboard(by: 'vocab_unlocked_count' | 'streak_days'): Promise<LbRow[]> {
  if (!supabase) return []
  const { data } = await supabase.from('leaderboard_profiles').select('*').order(by, { ascending: false }).limit(50)
  return (data as LbRow[]) || []
}
