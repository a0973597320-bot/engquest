-- ============================================================================
-- EngQuest Rollback: 20261214_01_rollback.sql
-- Safe rollback script if you ever need to revert 20261214_01_atomic_economy_and_rls.sql.
-- Does NOT drop backup tables or delete player progress in user_progress / player_saves.
-- ============================================================================

begin;

drop trigger if exists trg_guard_user_progress_economy on public.user_progress;
drop function if exists public.guard_user_progress_economy();

drop function if exists public.rpc_credit_reward(text, text, integer, text, jsonb);
drop function if exists public.rpc_spend_economy(text, text, text, integer, jsonb);
drop function if exists public.rpc_settle_work_session(text, text, text, integer, integer, integer);
drop function if exists public.rpc_start_work_session(text, text, jsonb);
drop function if exists public.rpc_init_or_get_wallet(integer, text);
drop function if exists public.engquest_today();

-- Note: Keep player_wallets / economy_transactions / daily_work_sessions / backup_* tables
-- intact as audit archives; remove only if you explicitly want to purge them.

commit;
