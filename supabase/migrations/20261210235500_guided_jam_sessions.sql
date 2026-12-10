-- A guided session belongs to a saved project, but joining it confers no
-- project, public-room, or musical editing permissions. The lead is identified
-- by lead_id; all other members enter as listeners.
begin;

create table public.jam_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  lead_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  ended_at timestamptz
);
create unique index jam_sessions_one_open_per_project
  on public.jam_sessions(project_id) where ended_at is null;

create table public.jam_session_members (
  session_id uuid not null references public.jam_sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null check (
    char_length(display_name) between 1 and 24 and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  ),
  joined_at timestamptz not null default clock_timestamp(),
  primary key (session_id, user_id)
);
create index jam_session_members_by_user on public.jam_session_members(user_id,session_id);

create table studio_private.jam_session_invites (
  session_id uuid primary key references public.jam_sessions on delete cascade,
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  expires_at timestamptz not null
);

alter table public.jam_sessions enable row level security;
alter table public.jam_session_members enable row level security;
alter table studio_private.jam_session_invites enable row level security;
revoke all on public.jam_sessions, public.jam_session_members,
  studio_private.jam_session_invites from public, anon, authenticated;
grant select on public.jam_sessions, public.jam_session_members to authenticated;

-- The definer checks membership without invoking the roster policy again.
-- No caller can supply another user's identity.
create function studio_private.is_jam_session_member(p_session_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.jam_session_members m
    where m.session_id = p_session_id and m.user_id = (select auth.uid())
  )
$$;
revoke all on function studio_private.is_jam_session_member(uuid) from public, anon, authenticated;
grant execute on function studio_private.is_jam_session_member(uuid) to authenticated;

create policy jam_session_member_reads on public.jam_sessions for select to authenticated
  using (studio_private.is_jam_session_member(id));
create policy jam_session_roster_reads on public.jam_session_members for select to authenticated
  using (studio_private.is_jam_session_member(session_id));

create function studio_private.jam_display_name(p_name text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  normalized text := btrim(p_name);
begin
  if normalized is null or char_length(normalized) not between 1 and 24
     or normalized ~ '[[:cntrl:]]' then
    raise exception 'Enter a name of 1 to 24 characters.' using errcode = '22023';
  end if;
  return normalized;
end $$;
revoke all on function studio_private.jam_display_name(text) from public, anon, authenticated;

create function public.open_jam_session(p_project_id uuid, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  sid uuid;
  member_name text;
begin
  -- A project lock serializes two first opens, even before a session exists.
  perform 1 from public.projects
    where id = p_project_id and owner_id = actor for update;
  if not found then
    raise exception 'Project owner required.' using errcode = '42501';
  end if;
  member_name := studio_private.jam_display_name(p_display_name);
  select id into sid from public.jam_sessions
    where project_id = p_project_id and ended_at is null for update;
  if not found then
    insert into public.jam_sessions(project_id, lead_id)
      values (p_project_id, actor) returning id into sid;
  end if;
  insert into public.jam_session_members(session_id, user_id, display_name)
    values (sid, actor, member_name) on conflict (session_id, user_id) do nothing;
  return sid;
end $$;

create function public.issue_jam_invite(p_session_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  token uuid;
begin
  perform 1 from public.jam_sessions
    where id = p_session_id and lead_id = auth.uid() and ended_at is null for update;
  if not found then
    raise exception 'An open session and its lead are required.' using errcode = '42501';
  end if;
  token := gen_random_uuid();
  insert into studio_private.jam_session_invites(session_id, token_hash, expires_at)
    values (p_session_id, sha256(convert_to(token::text, 'UTF8')), clock_timestamp() + interval '2 hours')
    on conflict (session_id) do update
      set token_hash = excluded.token_hash, expires_at = excluded.expires_at;
  return token;
end $$;

-- Identify the destination before the guest chooses to enter. This read does
-- not enroll a member or disclose a project ID, roster, or any of the score.
-- Join independently rechecks the token if it expires or rotates after preview.
create function public.preview_jam_invite(p_token uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  project_title text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to preview an invitation.' using errcode = '42501';
  end if;
  select p.title into project_title from studio_private.jam_session_invites i
    join public.jam_sessions s on s.id = i.session_id
    join public.projects p on p.id = s.project_id
    where i.token_hash = sha256(convert_to(p_token::text, 'UTF8'))
      and i.expires_at > clock_timestamp() and s.ended_at is null;
  if not found then
    raise exception 'This invitation is no longer available.' using errcode = '42501';
  end if;
  return project_title;
end $$;

create function public.join_jam_session(p_token uuid, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  fingerprint bytea := sha256(convert_to(p_token::text, 'UTF8'));
  sid uuid;
  member_name text;
begin
  if actor is null then
    raise exception 'Sign in to join a session.' using errcode = '42501';
  end if;
  member_name := studio_private.jam_display_name(p_display_name);

  -- The first lookup only locates the session. Open/rotate/end take its row
  -- lock first. Recheck the invite after taking that lock, including expiry at
  -- actual admission time. Concurrent guests can share both read locks.
  select session_id into sid from studio_private.jam_session_invites where token_hash = fingerprint;
  perform 1 from public.jam_sessions where id = sid and ended_at is null for share;
  if found then
    perform 1 from studio_private.jam_session_invites
      where session_id = sid and token_hash = fingerprint and expires_at > clock_timestamp() for share;
    if found then
      insert into public.jam_session_members(session_id, user_id, display_name)
        values (sid, actor, member_name) on conflict (session_id, user_id) do nothing;
      return sid;
    end if;
  end if;
  raise exception 'This invitation is no longer available.' using errcode = '42501';
end $$;

create function public.end_jam_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.jam_sessions
    where id = p_session_id and lead_id = auth.uid() for update;
  if not found then
    raise exception 'Session lead required.' using errcode = '42501';
  end if;
  update public.jam_sessions set ended_at = clock_timestamp()
    where id = p_session_id and ended_at is null;
  delete from studio_private.jam_session_invites where session_id = p_session_id;
end $$;

revoke all on function public.open_jam_session(uuid,text), public.issue_jam_invite(uuid), public.preview_jam_invite(uuid),
  public.join_jam_session(uuid,text), public.end_jam_session(uuid) from public, anon, authenticated;
grant execute on function public.open_jam_session(uuid,text), public.issue_jam_invite(uuid), public.preview_jam_invite(uuid),
  public.join_jam_session(uuid,text), public.end_jam_session(uuid) to authenticated;
commit;
