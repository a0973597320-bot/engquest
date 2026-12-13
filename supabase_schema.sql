-- EngQuest Supabase schema. Run in Supabase SQL Editor.
-- Each player can only read/write their OWN progress (RLS). Leaderboard is public-read, own-write, no email/mistakes.

create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  avatar text,
  mode text not null default 'noob',
  coins integer not null default 100,
  items jsonb not null default '{}'::jsonb,
  streak jsonb not null default '{}'::jsonb,
  stars jsonb not null default '{}'::jsonb,          -- 雙模式關卡星等
  unlocked jsonb not null default '{}'::jsonb,       -- 單字圖鑑
  mistakes jsonb not null default '{}'::jsonb,       -- 歷史錯題庫
  custom jsonb not null default '{}'::jsonb,         -- 自訂匯入題庫
  settings jsonb not null default '{}'::jsonb,
  updated_at bigint not null default 0               -- client epoch ms (last-write-wins)
);

alter table public.user_progress enable row level security;

drop policy if exists "progress_select_own" on public.user_progress;
drop policy if exists "progress_insert_own" on public.user_progress;
drop policy if exists "progress_update_own" on public.user_progress;

create policy "progress_select_own" on public.user_progress
  for select to authenticated using (auth.uid() = user_id);
create policy "progress_insert_own" on public.user_progress
  for insert to authenticated with check (auth.uid() = user_id);
create policy "progress_update_own" on public.user_progress
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- (no DELETE policy: players cannot delete rows; cascade handles account removal)

-- Public leaderboard: only non-sensitive stats.
create table if not exists public.leaderboard_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  avatar text not null default 'swordsman',
  streak_days integer not null default 0,
  vocab_unlocked_count integer not null default 0,
  total_stars integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.leaderboard_profiles enable row level security;

drop policy if exists "lb_select_all" on public.leaderboard_profiles;
drop policy if exists "lb_insert_own" on public.leaderboard_profiles;
drop policy if exists "lb_update_own" on public.leaderboard_profiles;

create policy "lb_select_all" on public.leaderboard_profiles
  for select to anon, authenticated using (true);
create policy "lb_insert_own" on public.leaderboard_profiles
  for insert to authenticated with check (auth.uid() = user_id);
create policy "lb_update_own" on public.leaderboard_profiles
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists lb_vocab_idx on public.leaderboard_profiles (vocab_unlocked_count desc);
create index if not exists lb_streak_idx on public.leaderboard_profiles (streak_days desc);
