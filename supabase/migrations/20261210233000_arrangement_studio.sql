-- The room remains the public jam. A studio project is private to its members.
create schema if not exists studio_private;
revoke all on schema studio_private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  color text not null default '#ff5c35' check (color ~ '^#[[:xdigit:]]{6}$')
);
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  bpm integer not null check (bpm between 60 and 180),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
create table public.project_members (
  project_id uuid not null references public.projects on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner','editor','viewer')),
  primary key(project_id,user_id)
);
create unique index project_single_owner on public.project_members(project_id) where role = 'owner';
create index project_members_by_user on public.project_members(user_id,project_id);

-- Local IDs stay stable through save/load and can be reused in independent forks.
create table public.movements (
  project_id uuid not null references public.projects on delete cascade,
  id text not null check(length(id) between 1 and 100),
  name text not null check(length(trim(name)) between 1 and 120),
  position integer not null check(position >= 0),
  bars integer not null check(bars between 1 and 256),
  primary key(project_id,id), unique(project_id,position)
);
create table public.tracks (
  project_id uuid not null references public.projects on delete cascade,
  id text not null check(length(id) between 1 and 100),
  name text not null check(length(trim(name)) between 1 and 120),
  position integer not null check(position >= 0),
  sound text not null check(sound in ('kick','snare','hat','clap')),
  muted boolean not null default false,
  solo boolean not null default false,
  primary key(project_id,id), unique(project_id,position)
);
create table public.patterns (
  project_id uuid not null references public.projects on delete cascade,
  id text not null check(length(id) between 1 and 100),
  name text not null check(length(trim(name)) between 1 and 120),
  primary key(project_id,id)
);
create table public.pattern_steps (
  project_id uuid not null,
  pattern_id text not null,
  step_index integer not null check(step_index between 0 and 15),
  primary key(project_id,pattern_id,step_index),
  foreign key(project_id,pattern_id) references public.patterns on delete cascade
);
create table public.clips (
  project_id uuid not null,
  id text not null check(length(id) between 1 and 100),
  movement_id text not null, track_id text not null, pattern_id text not null,
  start_bar integer not null check(start_bar between 0 and 255),
  repeats integer not null check(repeats between 1 and 256),
  primary key(project_id,id),
  foreign key(project_id,movement_id) references public.movements on delete cascade,
  foreign key(project_id,track_id) references public.tracks on delete cascade,
  foreign key(project_id,pattern_id) references public.patterns on delete cascade
);
create index clips_per_lane on public.clips(project_id,movement_id,track_id,start_bar);
create table public.collab_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  room_id uuid not null references public.beat_rooms on delete cascade,
  created_at timestamptz not null default now(),
  unique(project_id,room_id)
);
create table public.session_members (
  session_id uuid not null references public.collab_sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key(session_id,user_id)
);

-- No client may write arrangement rows directly; every write uses a checked,
-- atomic RPC. Helpers are outside the API-exposed public schema.
create function studio_private.member_role(pid uuid)
returns text language sql stable security definer set search_path='' as $$
  select role from public.project_members where project_id=pid and user_id=auth.uid()
$$;
grant usage on schema studio_private to authenticated;
revoke all on function studio_private.member_role(uuid) from public,anon;
grant execute on function studio_private.member_role(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles','projects','project_members','movements','tracks','patterns','pattern_steps','clips','collab_sessions','session_members'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public, anon, authenticated',t);
    execute format('grant select on table public.%I to authenticated',t);
    if t not in ('profiles','projects','session_members') then
      execute format('create policy member_reads on public.%I for select to authenticated using(studio_private.member_role(project_id) is not null)',t);
    end if;
  end loop;
end $$;
create policy member_reads on public.projects for select to authenticated using(studio_private.member_role(id) is not null);
create policy own_profile on public.profiles for all to authenticated using (id=auth.uid()) with check(id=auth.uid());
grant insert,update on public.profiles to authenticated;
create policy session_reads on public.session_members for select to authenticated using (
  user_id=auth.uid() or exists(select 1 from public.collab_sessions s where s.id=session_id)
);

create function studio_private.lock_project(pid uuid, expected bigint)
returns void language plpgsql security definer set search_path='' as $$
declare rev bigint;
begin
  select revision into rev from public.projects where id=pid for update;
  if coalesce(studio_private.member_role(pid),'') not in ('owner','editor') then
    raise exception 'Project editor required' using errcode='42501';
  end if;
  if rev is distinct from expected then
    raise exception 'Project has changed. Reload before applying your edit.' using errcode='40001';
  end if;
end $$;
revoke all on function studio_private.lock_project(uuid,bigint) from public,anon,authenticated;

create function public.set_studio_member(p_project_id uuid,p_user_id uuid,p_role text)
returns void language plpgsql security definer set search_path='' as $$
declare owner uuid;
begin
  select owner_id into owner from public.projects where id=p_project_id for update;
  if owner is null or owner is distinct from auth.uid() then raise exception 'Project owner required' using errcode='42501'; end if;
  if p_user_id=owner or (p_role is not null and p_role not in ('editor','viewer')) then raise exception 'Invalid membership change'; end if;
  if p_role is null then delete from public.project_members where project_id=p_project_id and user_id=p_user_id;
  else insert into public.project_members values(p_project_id,p_user_id,p_role)
    on conflict(project_id,user_id) do update set role=excluded.role;
  end if;
end $$;

alter table public.patterns add column position integer not null check(position>=0), add unique(project_id,position);
alter table public.clips add column position integer not null check(position>=0), add unique(project_id,position);

create function studio_private.replace_score(pid uuid, doc jsonb)
returns void language plpgsql set search_path='' as $$
declare k text;
begin
  if jsonb_typeof(doc) is distinct from 'object' or octet_length(doc::text)>2000000 then raise exception 'Invalid or oversized score'; end if;
  foreach k in array array['movements','tracks','patterns','clips'] loop
    if jsonb_typeof(doc->k) is distinct from 'array' then raise exception 'Invalid % array',k; end if;
  end loop;
  if jsonb_array_length(doc->'movements')=0 or jsonb_array_length(doc->'tracks')=0 then raise exception 'A score needs a movement and track'; end if;
  update public.projects set title=doc->>'title',bpm=(doc->>'bpm')::integer where id=pid;
  delete from public.movements where project_id=pid;
  delete from public.tracks where project_id=pid;
  delete from public.patterns where project_id=pid;
  insert into public.movements(project_id,id,name,bars,position)
    select pid,x->>'id',x->>'name',(x->>'bars')::integer,n-1 from jsonb_array_elements(doc->'movements') with ordinality a(x,n);
  insert into public.tracks(project_id,id,name,sound,position,muted,solo)
    select pid,x->>'id',x->>'name',x->>'sound',n-1,coalesce((x->>'muted')::boolean,false),coalesce((x->>'solo')::boolean,false)
    from jsonb_array_elements(doc->'tracks') with ordinality a(x,n);
  if exists(select 1 from jsonb_array_elements(doc->'patterns') p where jsonb_typeof(p->'steps') is distinct from 'array') then raise exception 'Invalid pattern steps'; end if;
  insert into public.patterns(project_id,id,name,position)
    select pid,x->>'id',x->>'name',n-1 from jsonb_array_elements(doc->'patterns') with ordinality a(x,n);
  insert into public.pattern_steps(project_id,pattern_id,step_index)
    select pid,x->>'id',v::integer from jsonb_array_elements(doc->'patterns') x cross join lateral jsonb_array_elements_text(x->'steps') s(v);
  insert into public.clips(project_id,id,movement_id,track_id,pattern_id,start_bar,repeats,position)
    select pid,x->>'id',x->>'movementId',x->>'trackId',x->>'patternId',(x->>'bar')::integer,(x->>'repeats')::integer,n-1
    from jsonb_array_elements(doc->'clips') with ordinality a(x,n);
  if exists(select 1 from public.clips c join public.movements m on m.project_id=c.project_id and m.id=c.movement_id
      where c.project_id=pid and c.start_bar+c.repeats>m.bars) then raise exception 'Clip extends past movement'; end if;
  if exists(select 1 from (
    select start_bar,lag(start_bar+repeats) over(partition by movement_id,track_id order by start_bar,id) as prior_end
    from public.clips where project_id=pid) l where start_bar<prior_end) then raise exception 'Clips overlap on a lane'; end if;
end $$;
revoke all on function studio_private.replace_score(uuid,jsonb) from public,anon,authenticated;

create function public.load_studio_project(p_project_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object('id',p.id,'revision',p.revision,'role',studio_private.member_role(p.id),'document',jsonb_build_object(
'title',p.title,'bpm',p.bpm,
'movements',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'bars',bars) order by position) from public.movements where project_id=p.id),'[]'),
'tracks',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'sound',sound,'muted',muted,'solo',solo) order by position) from public.tracks where project_id=p.id),'[]'),
'patterns',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'name',q.name,'steps',coalesce((select jsonb_agg(step_index order by step_index) from public.pattern_steps
where project_id=p.id and pattern_id=q.id),'[]')) order by q.position) from public.patterns q where q.project_id=p.id),'[]'),
'clips',coalesce((select jsonb_agg(jsonb_build_object('id',id,'movementId',movement_id,'trackId',track_id,'patternId',pattern_id,'bar',start_bar,'repeats',repeats) order by position) from public.clips where project_id=p.id),'[]')
)) from public.projects p where p.id=p_project_id and studio_private.member_role(p.id) is not null
$$;

create function public.create_studio_project(p_document jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to save a project' using errcode='42501'; end if;
  insert into public.projects(owner_id,title,bpm) values(auth.uid(),p_document->>'title',(p_document->>'bpm')::integer) returning id into pid;
  insert into public.project_members values(pid,auth.uid(),'owner');
  perform studio_private.replace_score(pid,p_document);
  return public.load_studio_project(pid);
end $$;
create function public.save_studio_project(p_project_id uuid,p_expected_revision bigint,p_document jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform studio_private.lock_project(p_project_id,p_expected_revision);
  perform studio_private.replace_score(p_project_id,p_document);
  update public.projects set revision=revision+1,updated_at=now() where id=p_project_id;
  return public.load_studio_project(p_project_id);
end $$;

create function public.capture_studio_jam(p_project_id uuid,p_expected_revision bigint,p_room_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  rid uuid; sid uuid; snapshot jsonb; sound_name text; lane text; pat text;
  mov text := gen_random_uuid()::text;
begin
  perform studio_private.lock_project(p_project_id,p_expected_revision);
  -- One statement reads both the committed room and its occupied active steps.
  select r.id,coalesce(jsonb_agg(jsonb_build_object('sound',s.sound,'step',s.step_index,'owner',s.owner_id) order by s.step_index)
         filter(where s.owner_id is not null and s.active),'[]')
  into rid,snapshot from public.beat_rooms r left join public.beat_steps s on s.room_id=r.id where r.code=p_room_code group by r.id;
  if rid is null then raise exception 'Room not found'; end if;
  if jsonb_array_length(snapshot)=0 then raise exception 'No active claimed beats to capture'; end if;
  insert into public.collab_sessions(project_id,room_id) values(p_project_id,rid)
    on conflict(project_id,room_id) do update set room_id=excluded.room_id returning id into sid;
  insert into public.session_members(session_id,user_id)
    select sid,(x->>'owner')::uuid from jsonb_array_elements(snapshot) x on conflict do nothing;
  insert into public.session_members values(sid,auth.uid()) on conflict do nothing;
  insert into public.movements(project_id,id,name,position,bars)
    select p_project_id,mov,'Jam: '||p_room_code,coalesce(max(position),-1)+1,1 from public.movements where project_id=p_project_id;
  for sound_name in select distinct x->>'sound' from jsonb_array_elements(snapshot) x order by 1 loop
    select id into lane from public.tracks where project_id=p_project_id and sound=sound_name order by position limit 1;
    if lane is null then
      lane:=gen_random_uuid()::text;
      insert into public.tracks(project_id,id,name,position,sound)
        select p_project_id,lane,initcap(sound_name),coalesce(max(position),-1)+1,sound_name from public.tracks where project_id=p_project_id;
    end if;
    pat:=gen_random_uuid()::text;
    insert into public.patterns(project_id,id,name,position)
      select p_project_id,pat,'Jam '||sound_name,coalesce(max(position),-1)+1 from public.patterns where project_id=p_project_id;
    insert into public.pattern_steps select p_project_id,pat,(x->>'step')::integer from jsonb_array_elements(snapshot) x where x->>'sound'=sound_name;
    insert into public.clips(project_id,id,movement_id,track_id,pattern_id,start_bar,repeats,position)
      select p_project_id,gen_random_uuid()::text,mov,lane,pat,0,1,coalesce(max(position),-1)+1 from public.clips where project_id=p_project_id;
  end loop;
  update public.projects set revision=revision+1,updated_at=now() where id=p_project_id;
  return public.load_studio_project(p_project_id);
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.load_studio_project(uuid)','public.create_studio_project(jsonb)','public.save_studio_project(uuid,bigint,jsonb)',
    'public.capture_studio_jam(uuid,bigint,text)','public.set_studio_member(uuid,uuid,text)'] loop
    execute 'revoke all on function '||f||' from public,anon,authenticated';
    execute 'grant execute on function '||f||' to authenticated';
  end loop;
end $$;
alter publication supabase_realtime add table public.projects;
