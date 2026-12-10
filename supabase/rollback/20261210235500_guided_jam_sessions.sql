-- Manual inverse of exactly 20261210235500_guided_jam_sessions.sql.
-- Freeze guided-session API traffic, drain in-flight calls, and verify the
-- target migration history BEFORE running as the migration owner. Do not put
-- this file in the forward migrations directory. It does not edit the ledger.
begin;
set transaction isolation level read committed;
set local search_path = pg_catalog;
set local row_security = off; -- Fail if the executing role would see filtered rows.
set local lock_timeout = '5s';

-- Freeze the three relations before checking for rows. No invite issue, join,
-- close or session open can commit between a successful check and the drops.
lock table public.jam_sessions, public.jam_session_members,
  studio_private.jam_session_invites in access exclusive mode nowait;

do $rollback_guard$
begin
  if exists (select 1 from public.jam_sessions)
     or exists (select 1 from public.jam_session_members)
     or exists (select 1 from studio_private.jam_session_invites) then
    raise exception 'Guided session data exists; rollback refused.'
      using errcode = '55000',
            hint = 'Preserve session, participant, and invite records. Reconcile the data or prepare a forward fix; do not remove records to bypass this guard.';
  end if;
end
$rollback_guard$;

-- Explicit signatures and RESTRICT are intentional. A missing object or a
-- dependent view/function stops the transaction instead of accepting drift.
drop function public.open_jam_session(uuid,text) restrict;
drop function public.issue_jam_invite(uuid) restrict;
drop function public.preview_jam_invite(uuid) restrict;
drop function public.join_jam_session(uuid,text) restrict;
drop function public.end_jam_session(uuid) restrict;
drop policy jam_session_member_reads on public.jam_sessions;
drop policy jam_session_roster_reads on public.jam_session_members;
drop function studio_private.is_jam_session_member(uuid) restrict;
drop function studio_private.jam_display_name(text) restrict;
drop index public.jam_session_members_by_user restrict;
drop index public.jam_sessions_one_open_per_project restrict;
drop table studio_private.jam_session_invites restrict;
drop table public.jam_session_members restrict;
drop table public.jam_sessions restrict;
commit;
