-- ============================================================================
-- EngQuest Migration: 20261214_01_atomic_economy_and_rls.sql
-- Purpose:
--   1. Non-destructive backup of existing player tables (protecting live players)
--   2. Strict RLS & owner_user_id binding on player_saves
--   3. Authoritative player_wallets, economy_transactions, daily_work_sessions,
--      and player_owned_assets tables (zero direct client writes)
--   4. Atomic SECURITY DEFINER PostgreSQL RPCs with FOR UPDATE row locks,
--      server-side price/wage validation, Asia/Taipei server date, and
--      unique (user_id, tx_id) idempotency
--   5. Trigger preventing old cached PWAs from overwriting authoritative coins
--      or regressing save timestamps
--
-- Safe to run multiple times (idempotent DDL). Does NOT reset or delete any
-- existing player progress, coins, characters, collectibles, or rooms.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. NON-DESTRUCTIVE BACKUP OF EXISTING LIVE PLAYER DATA
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.user_progress') is not null
     and to_regclass('public.backup_20261214_user_progress') is null then
    execute 'create table public.backup_20261214_user_progress as select * from public.user_progress';
    execute 'alter table public.backup_20261214_user_progress enable row level security';
  end if;

  if to_regclass('public.player_saves') is not null
     and to_regclass('public.backup_20261214_player_saves') is null then
    execute 'create table public.backup_20261214_player_saves as select * from public.player_saves';
    execute 'alter table public.backup_20261214_player_saves enable row level security';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. ENSURE player_saves & leaderboard_entries EXIST + BIND OWNERSHIP & RLS
-- ----------------------------------------------------------------------------
create table if not exists public.player_saves (
  sync_code text primary key,
  nickname text not null default '除草新人',
  save_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.player_saves
  add column if not exists owner_user_id uuid references auth.users(id) on delete set null,
  add column if not exists save_version bigint not null default 1;

alter table public.player_saves enable row level security;

-- Lock down player_saves: authenticated owners can read/update their own bound rows.
-- Unclaimed legacy rows (owner_user_id is null) are claimed via rpc_init_or_get_wallet.
drop policy if exists "player_saves_select_own" on public.player_saves;
drop policy if exists "player_saves_insert_own" on public.player_saves;
drop policy if exists "player_saves_update_own" on public.player_saves;
drop policy if exists "Allow anon read player_saves" on public.player_saves;
drop policy if exists "Allow anon write player_saves" on public.player_saves;
drop policy if exists "Enable read access for all users" on public.player_saves;
drop policy if exists "Enable insert for all users" on public.player_saves;
drop policy if exists "Enable update for all users" on public.player_saves;

create policy "player_saves_select_own" on public.player_saves
  for select to authenticated
  using (owner_user_id = auth.uid());

create policy "player_saves_insert_own" on public.player_saves
  for insert to authenticated
  with check (owner_user_id = auth.uid());

create policy "player_saves_update_own" on public.player_saves
  for update to authenticated
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

-- Ensure leaderboard_entries exists (public read, authenticated own write via owner_user_id)
create table if not exists public.leaderboard_entries (
  sync_code text primary key,
  nickname text not null,
  avatar_character text not null default 'chiikawa',
  title text not null default '除草新人',
  total_stars integer not null default 0,
  words_mastered integer not null default 0,
  coins integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.leaderboard_entries
  add column if not exists owner_user_id uuid references auth.users(id) on delete set null;

alter table public.leaderboard_entries enable row level security;

drop policy if exists "lb_entries_select_all" on public.leaderboard_entries;
drop policy if exists "lb_entries_insert_own" on public.leaderboard_entries;
drop policy if exists "lb_entries_update_own" on public.leaderboard_entries;

create policy "lb_entries_select_all" on public.leaderboard_entries
  for select to anon, authenticated
  using (true);

create policy "lb_entries_insert_own" on public.leaderboard_entries
  for insert to authenticated
  with check (owner_user_id = auth.uid());

create policy "lb_entries_update_own" on public.leaderboard_entries
  for update to authenticated
  using (owner_user_id = auth.uid() or owner_user_id is null)
  with check (owner_user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 3. AUTHORITATIVE ECONOMY TABLES (NO DIRECT CLIENT WRITE POLICIES)
-- ----------------------------------------------------------------------------
create table if not exists public.player_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 100 check (balance >= 0),
  version bigint not null default 1,
  migrated_from_sync_code text,
  updated_at timestamptz not null default now()
);

alter table public.player_wallets enable row level security;
drop policy if exists "wallets_select_own" on public.player_wallets;
create policy "wallets_select_own" on public.player_wallets
  for select to authenticated
  using (user_id = auth.uid());
-- Intentionally NO insert/update/delete policies: all mutations happen via atomic RPCs.

create table if not exists public.economy_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tx_id text not null,
  tx_type text not null,
  amount integer not null,
  balance_after integer not null check (balance_after >= 0),
  ref_id text,
  status text not null default 'applied',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, tx_id)
);

create index if not exists economy_tx_user_created_idx
  on public.economy_transactions (user_id, created_at desc);

alter table public.economy_transactions enable row level security;
drop policy if exists "economy_tx_select_own" on public.economy_transactions;
create policy "economy_tx_select_own" on public.economy_transactions
  for select to authenticated
  using (user_id = auth.uid());

create table if not exists public.daily_work_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  work_type text not null check (work_type in ('weeding', 'ramen')),
  work_date date not null,
  round_id text not null,
  status text not null default 'active' check (status in ('active', 'settled', 'cancelled')),
  wage_paid integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  unique (user_id, work_type, round_id)
);

-- DB-level guarantee: at most 1 active session per (user, work_type) even under concurrent requests
create unique index if not exists daily_work_one_active_idx
  on public.daily_work_sessions (user_id, work_type)
  where (status = 'active');

create index if not exists daily_work_user_date_idx
  on public.daily_work_sessions (user_id, work_type, work_date);

alter table public.daily_work_sessions enable row level security;
drop policy if exists "work_sessions_select_own" on public.daily_work_sessions;
create policy "work_sessions_select_own" on public.daily_work_sessions
  for select to authenticated
  using (user_id = auth.uid());

create table if not exists public.player_owned_assets (
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_type text not null check (asset_type in ('weapon', 'character', 'room_theme')),
  asset_id text not null,
  acquired_tx_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, asset_type, asset_id)
);

alter table public.player_owned_assets enable row level security;
drop policy if exists "owned_assets_select_own" on public.player_owned_assets;
create policy "owned_assets_select_own" on public.player_owned_assets
  for select to authenticated
  using (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 4. PRE-POPULATE player_wallets FROM EXISTING user_progress (ZERO DATA LOSS)
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.user_progress') is not null then
    insert into public.player_wallets (user_id, balance, version, updated_at)
    select up.user_id, greatest(0, coalesce(up.coins, 100)), 1, now()
    from public.user_progress up
    on conflict (user_id) do nothing;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 5. ANTI-BYPASS TRIGGER: PREVENT OLD CACHED PWAs FROM OVERWRITING COINS / STALE SAVES
-- ----------------------------------------------------------------------------
create or replace function public.guard_user_progress_economy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet_balance integer;
begin
  -- Block stale snapshot overwrite (older client updated_at cannot overwrite newer server row)
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    new.updated_at := old.updated_at;
    new.stars := old.stars;
    new.unlocked := old.unlocked;
    new.mistakes := old.mistakes;
  end if;

  -- Force coins to always reflect authoritative player_wallets.balance if wallet exists
  select balance into v_wallet_balance
  from public.player_wallets
  where user_id = new.user_id;

  if found then
    new.coins := v_wallet_balance;
  end if;

  return new;
end;
$$;

do $$
begin
  if to_regclass('public.user_progress') is not null then
    drop trigger if exists trg_guard_user_progress_economy on public.user_progress;
    create trigger trg_guard_user_progress_economy
      before insert or update on public.user_progress
      for each row execute function public.guard_user_progress_economy();
  end if;
end $$;

-- Helper: authoritative game date in Asia/Taipei (UTC+8), immune to phone clock changes
create or replace function public.engquest_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Taipei')::date;
$$;

-- ----------------------------------------------------------------------------
-- 6. ATOMIC RPC 1: INIT OR GET WALLET (SAFE MIGRATION FOR EXISTING PLAYERS)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_init_or_get_wallet(
  p_initial_coins integer default 100,
  p_sync_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.engquest_today();
  v_wallet public.player_wallets%rowtype;
  v_weeding_used integer;
  v_ramen_used integer;
  v_active_weeding jsonb;
  v_active_ramen jsonb;
  v_safe_init integer := greatest(0, least(coalesce(p_initial_coins, 100), 999999));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into v_wallet
  from public.player_wallets
  where user_id = v_uid
  for update;

  if not found then
    insert into public.player_wallets (user_id, balance, version, migrated_from_sync_code, updated_at)
    values (v_uid, v_safe_init, 1, nullif(trim(coalesce(p_sync_code, '')), ''), now())
    returning * into v_wallet;

    insert into public.economy_transactions (user_id, tx_id, tx_type, amount, balance_after, ref_id, meta)
    values (v_uid, 'wallet_init_' || v_uid::text, 'wallet_migrate', v_safe_init, v_safe_init, p_sync_code,
            jsonb_build_object('source', 'initial_migration'))
    on conflict (user_id, tx_id) do nothing;
  end if;

  -- Bind unclaimed legacy player_saves row to this authenticated owner (never steals another owner's row!)
  if p_sync_code is not null and length(trim(p_sync_code)) = 6 then
    update public.player_saves
    set owner_user_id = v_uid
    where sync_code = upper(trim(p_sync_code))
      and owner_user_id is null;
  end if;

  select count(*) into v_weeding_used
  from public.daily_work_sessions
  where user_id = v_uid and work_type = 'weeding' and work_date = v_today and status in ('active', 'settled');

  select count(*) into v_ramen_used
  from public.daily_work_sessions
  where user_id = v_uid and work_type = 'ramen' and work_date = v_today and status in ('active', 'settled');

  select jsonb_build_object('round_id', round_id, 'work_date', work_date, 'payload', payload)
  into v_active_weeding
  from public.daily_work_sessions
  where user_id = v_uid and work_type = 'weeding' and status = 'active'
  limit 1;

  select jsonb_build_object('round_id', round_id, 'work_date', work_date, 'payload', payload)
  into v_active_ramen
  from public.daily_work_sessions
  where user_id = v_uid and work_type = 'ramen' and status = 'active'
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'balance', v_wallet.balance,
    'version', v_wallet.version,
    'server_date', v_today::text,
    'weeding_remaining', greatest(0, 2 - v_weeding_used),
    'ramen_remaining', greatest(0, 2 - v_ramen_used),
    'active_weeding', v_active_weeding,
    'active_ramen', v_active_ramen
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. ATOMIC RPC 2: START OR RESUME FORMAL WORK SESSION (2/DAY HARD LIMIT)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_start_work_session(
  p_work_type text,
  p_round_id text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.engquest_today();
  v_existing public.daily_work_sessions%rowtype;
  v_used integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;
  if p_work_type not in ('weeding', 'ramen') then
    return jsonb_build_object('ok', false, 'error', 'invalid_work_type');
  end if;

  -- Serialize concurrent multi-device starts on the player's wallet row
  perform 1 from public.player_wallets where user_id = v_uid for update;
  if not found then
    insert into public.player_wallets (user_id, balance, version) values (v_uid, 100, 1)
    on conflict (user_id) do nothing;
    perform 1 from public.player_wallets where user_id = v_uid for update;
  end if;

  -- Resume existing active session if present (never consumes a second slot)
  select * into v_existing
  from public.daily_work_sessions
  where user_id = v_uid and work_type = p_work_type and status = 'active'
  limit 1;

  if found then
    select count(*) into v_used
    from public.daily_work_sessions
    where user_id = v_uid and work_type = p_work_type and work_date = v_today and status in ('active', 'settled');

    return jsonb_build_object(
      'ok', true,
      'resumed', true,
      'round_id', v_existing.round_id,
      'work_date', v_existing.work_date::text,
      'payload', v_existing.payload,
      'remaining', greatest(0, 2 - v_used)
    );
  end if;

  -- Enforce strict daily limit (2 formal shifts per work_type per Asia/Taipei day)
  select count(*) into v_used
  from public.daily_work_sessions
  where user_id = v_uid and work_type = p_work_type and work_date = v_today and status in ('active', 'settled');

  if v_used >= 2 then
    return jsonb_build_object(
      'ok', false,
      'error', 'daily_limit_reached',
      'remaining', 0,
      'server_date', v_today::text
    );
  end if;

  insert into public.daily_work_sessions (user_id, work_type, work_date, round_id, status, payload)
  values (v_uid, p_work_type, v_today, p_round_id, 'active', coalesce(p_payload, '{}'::jsonb));

  return jsonb_build_object(
    'ok', true,
    'resumed', false,
    'round_id', p_round_id,
    'work_date', v_today::text,
    'remaining', greatest(0, 2 - (v_used + 1))
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. ATOMIC RPC 3: SETTLE FORMAL WORK SESSION (IDEMPOTENT + SERVER WAGE CHECK)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_settle_work_session(
  p_work_type text,
  p_round_id text,
  p_tx_id text,
  p_base_wage integer default 0,
  p_bonus_pct integer default 0,
  p_completed_bowls integer default 3
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.engquest_today();
  v_wallet public.player_wallets%rowtype;
  v_sess public.daily_work_sessions%rowtype;
  v_prev_tx public.economy_transactions%rowtype;
  v_total_wage integer := 0;
  v_bowls integer;
  v_clamped_base integer;
  v_clamped_bonus integer;
  v_used integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into v_wallet from public.player_wallets where user_id = v_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'wallet_not_found');
  end if;

  -- Idempotency check by tx_id
  select * into v_prev_tx
  from public.economy_transactions
  where user_id = v_uid and tx_id = p_tx_id;

  if found then
    select count(*) into v_used
    from public.daily_work_sessions
    where user_id = v_uid and work_type = p_work_type and work_date = v_today and status in ('active', 'settled');
    return jsonb_build_object(
      'ok', true,
      'newly_settled', false,
      'total_wage', v_prev_tx.amount,
      'balance', v_wallet.balance,
      'version', v_wallet.version,
      'remaining', greatest(0, 2 - v_used)
    );
  end if;

  -- Verify session ownership and status
  select * into v_sess
  from public.daily_work_sessions
  where user_id = v_uid and work_type = p_work_type and round_id = p_round_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'session_not_found');
  end if;

  if v_sess.status = 'settled' then
    select count(*) into v_used
    from public.daily_work_sessions
    where user_id = v_uid and work_type = p_work_type and work_date = v_today and status in ('active', 'settled');
    return jsonb_build_object(
      'ok', true,
      'newly_settled', false,
      'total_wage', v_sess.wage_paid,
      'balance', v_wallet.balance,
      'version', v_wallet.version,
      'remaining', greatest(0, 2 - v_used)
    );
  end if;

  -- Server-authoritative wage calculation
  if p_work_type = 'ramen' then
    v_bowls := greatest(0, least(coalesce(p_completed_bowls, 0), 3));
    v_total_wage := (v_bowls * 20) + (case when v_bowls >= 3 then 10 else 0 end);
  elsif p_work_type = 'weeding' then
    -- 12 tufts: min 3*12=36, max 15*12=180; TOEIC cert bonus 0..50%
    v_clamped_base := greatest(36, least(coalesce(p_base_wage, 36), 180));
    v_clamped_bonus := greatest(0, least(coalesce(p_bonus_pct, 0), 50));
    v_total_wage := v_clamped_base + round(v_clamped_base * (v_clamped_bonus::numeric / 100.0))::integer;
  else
    return jsonb_build_object('ok', false, 'error', 'invalid_work_type');
  end if;

  update public.player_wallets
  set balance = balance + v_total_wage,
      version = version + 1,
      updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  update public.daily_work_sessions
  set status = 'settled',
      wage_paid = v_total_wage,
      settled_at = now()
  where id = v_sess.id;

  insert into public.economy_transactions (user_id, tx_id, tx_type, amount, balance_after, ref_id, meta)
  values (
    v_uid,
    p_tx_id,
    p_work_type || '_wage',
    v_total_wage,
    v_wallet.balance,
    p_round_id,
    jsonb_build_object('work_date', v_sess.work_date::text, 'completed_bowls', p_completed_bowls, 'bonus_pct', p_bonus_pct)
  );

  select count(*) into v_used
  from public.daily_work_sessions
  where user_id = v_uid and work_type = p_work_type and work_date = v_today and status in ('active', 'settled');

  return jsonb_build_object(
    'ok', true,
    'newly_settled', true,
    'total_wage', v_total_wage,
    'balance', v_wallet.balance,
    'version', v_wallet.version,
    'remaining', greatest(0, 2 - v_used)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. ATOMIC RPC 4: SPEND COINS (SERVER-VALIDATED PRICES, NON-NEGATIVE BALANCE)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_spend_economy(
  p_tx_id text,
  p_tx_type text,
  p_item_id text,
  p_quantity integer default 1,
  p_meta jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_wallet public.player_wallets%rowtype;
  v_prev_tx public.economy_transactions%rowtype;
  v_cost integer := -1;
  v_qty integer := greatest(1, least(coalesce(p_quantity, 1), 10));
  v_diners integer;
  v_extras integer;
  v_size_price integer;
  v_asset_type text := null;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into v_wallet from public.player_wallets where user_id = v_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'wallet_not_found');
  end if;

  -- Idempotency check: same tx_id never charges twice
  select * into v_prev_tx
  from public.economy_transactions
  where user_id = v_uid and tx_id = p_tx_id;

  if found then
    return jsonb_build_object(
      'ok', true,
      'already_applied', true,
      'cost', abs(v_prev_tx.amount),
      'balance', v_wallet.balance,
      'version', v_wallet.version
    );
  end if;

  -- Authoritative server price catalog (matches current live game prices exactly)
  if p_tx_type = 'shop_item' then
    v_cost := case p_item_id
      when 'hint' then 80 * v_qty
      when 'fifty' then 120 * v_qty
      when 'heal' then 150 * v_qty
      when 'double' then 180 * v_qty
      else -1
    end;
  elsif p_tx_type = 'shop_weapon' then
    v_asset_type := 'weapon';
    v_cost := case p_item_id
      when 'wood' then 0
      when 'iron' then 800
      when 'star' then 1800
      when 'golden' then 3200
      else -1
    end;
  elsif p_tx_type = 'recruit_char' then
    v_asset_type := 'character';
    v_cost := case p_item_id
      when 'shisa' then 600
      when 'kurimanju' then 1000
      when 'furuhonya' then 1500
      when 'momonga' then 2200
      when 'rakko' then 3500
      else -1
    end;
  elsif p_tx_type = 'room_theme' then
    v_asset_type := 'room_theme';
    v_cost := case p_item_id
      when 'wood' then 0
      when 'sky' then 2500
      when 'pink' then 3500
      when 'pudding' then 4000
      else -1
    end;
  elsif p_tx_type = 'ramen_dining' then
    v_diners := greatest(1, least(coalesce((p_meta->>'diners_count')::integer, 1), 2));
    v_extras := greatest(0, least(coalesce((p_meta->>'extra_toppings')::integer, 0), 3));
    v_size_price := case p_item_id
      when 'small' then 30
      when 'regular' then 50
      when 'large' then 80
      else -1
    end;
    if v_size_price >= 0 then
      v_cost := v_diners * (v_size_price + v_extras * 5);
    end if;
  elsif p_tx_type = 'battle_revive' then
    v_cost := 50;
  end if;

  if v_cost < 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_item_or_price');
  end if;

  -- Prevent duplicate purchase of permanent unlockables
  if v_asset_type is not null then
    perform 1 from public.player_owned_assets
    where user_id = v_uid and asset_type = v_asset_type and asset_id = p_item_id;
    if found then
      return jsonb_build_object('ok', true, 'already_owned', true, 'cost', 0, 'balance', v_wallet.balance, 'version', v_wallet.version);
    end if;
  end if;

  if v_wallet.balance < v_cost then
    return jsonb_build_object('ok', false, 'error', 'insufficient_funds', 'balance', v_wallet.balance, 'cost', v_cost);
  end if;

  update public.player_wallets
  set balance = balance - v_cost,
      version = version + 1,
      updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  insert into public.economy_transactions (user_id, tx_id, tx_type, amount, balance_after, ref_id, meta)
  values (v_uid, p_tx_id, p_tx_type, -v_cost, v_wallet.balance, p_item_id, coalesce(p_meta, '{}'::jsonb));

  if v_asset_type is not null then
    insert into public.player_owned_assets (user_id, asset_type, asset_id, acquired_tx_id)
    values (v_uid, v_asset_type, p_item_id, p_tx_id)
    on conflict (user_id, asset_type, asset_id) do nothing;
  end if;

  return jsonb_build_object(
    'ok', true,
    'already_applied', false,
    'cost', v_cost,
    'balance', v_wallet.balance,
    'version', v_wallet.version
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 10. ATOMIC RPC 5: CREDIT REWARD (BATTLE / FOOD SPRING / GREET / MOMONGA)
-- ----------------------------------------------------------------------------
create or replace function public.rpc_credit_reward(
  p_tx_id text,
  p_tx_type text,
  p_amount integer,
  p_ref_id text default null,
  p_meta jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_wallet public.player_wallets%rowtype;
  v_prev_tx public.economy_transactions%rowtype;
  v_max_cap integer;
  v_credit integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into v_wallet from public.player_wallets where user_id = v_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'wallet_not_found');
  end if;

  select * into v_prev_tx
  from public.economy_transactions
  where user_id = v_uid and tx_id = p_tx_id;

  if found then
    return jsonb_build_object(
      'ok', true,
      'already_applied', true,
      'amount', v_prev_tx.amount,
      'balance', v_wallet.balance,
      'version', v_wallet.version
    );
  end if;

  v_max_cap := case p_tx_type
    when 'room_greet' then 10
    when 'momonga_event' then 10
    when 'food_spring' then 60
    when 'battle_reward' then 500
    else 0
  end;

  if v_max_cap <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_reward_type');
  end if;

  v_credit := greatest(0, least(coalesce(p_amount, 0), v_max_cap));

  update public.player_wallets
  set balance = balance + v_credit,
      version = version + 1,
      updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  insert into public.economy_transactions (user_id, tx_id, tx_type, amount, balance_after, ref_id, meta)
  values (v_uid, p_tx_id, p_tx_type, v_credit, v_wallet.balance, p_ref_id, coalesce(p_meta, '{}'::jsonb));

  return jsonb_build_object(
    'ok', true,
    'already_applied', false,
    'amount', v_credit,
    'balance', v_wallet.balance,
    'version', v_wallet.version
  );
end;
$$;

-- Grant execute ONLY to authenticated users (never anon)
revoke all on function public.rpc_init_or_get_wallet(integer, text) from public;
revoke all on function public.rpc_start_work_session(text, text, jsonb) from public;
revoke all on function public.rpc_settle_work_session(text, text, text, integer, integer, integer) from public;
revoke all on function public.rpc_spend_economy(text, text, text, integer, jsonb) from public;
revoke all on function public.rpc_credit_reward(text, text, integer, text, jsonb) from public;

grant execute on function public.rpc_init_or_get_wallet(integer, text) to authenticated;
grant execute on function public.rpc_start_work_session(text, text, jsonb) to authenticated;
grant execute on function public.rpc_settle_work_session(text, text, text, integer, integer, integer) to authenticated;
grant execute on function public.rpc_spend_economy(text, text, text, integer, jsonb) to authenticated;
grant execute on function public.rpc_credit_reward(text, text, integer, text, jsonb) to authenticated;

commit;
