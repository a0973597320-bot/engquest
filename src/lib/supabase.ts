import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Save } from '../types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseEnabled = !!(url && key)
export const supabase: SupabaseClient | null = supabaseEnabled ? createClient(url!, key!) : null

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
