create table public.beat_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9-]{3,40}$'),
  bpm integer not null default 112 check (bpm between 60 and 180),
  created_at timestamptz not null default now()
);

create table public.beat_steps (
  room_id uuid not null references public.beat_rooms(id) on delete cascade,
  step_index integer not null check (step_index between 0 and 15),
  owner_id uuid references auth.users(id) on delete set null,
  display_name text check (char_length(display_name) between 1 and 24),
  sound text not null default 'kick' check (sound in ('kick','snare','hat','clap')),
  active boolean not null default true,
  color text not null default '#ff5c35' check (color ~ '^#[0-9a-fA-F]{6}$'),
  updated_at timestamptz not null default now(),
  primary key (room_id, step_index),
  unique (room_id, owner_id)
);

alter table public.beat_rooms enable row level security;
alter table public.beat_steps enable row level security;

create policy "rooms readable by participants" on public.beat_rooms
  for select to authenticated using (true);
create policy "steps readable by participants" on public.beat_steps
  for select to authenticated using (true);
create policy "owners update their step" on public.beat_steps
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create or replace function public.claim_beat_step(
  p_room_code text,
  p_step_index integer,
  p_display_name text
) returns public.beat_steps
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.beat_rooms;
  v_step public.beat_steps;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if p_step_index < 0 or p_step_index > 15 then raise exception 'invalid step'; end if;
  if char_length(trim(p_display_name)) < 1 or char_length(trim(p_display_name)) > 24 then
    raise exception 'name must be 1-24 characters';
  end if;

  insert into public.beat_rooms(code) values (p_room_code)
    on conflict (code) do update set code = excluded.code
    returning * into v_room;

  if exists (
    select 1 from public.beat_steps
    where room_id = v_room.id and owner_id = auth.uid()
  ) then raise exception 'you already control one beat'; end if;

  insert into public.beat_steps(room_id, step_index, owner_id, display_name)
    values (v_room.id, p_step_index, auth.uid(), trim(p_display_name))
    on conflict (room_id, step_index) do update
      set owner_id = auth.uid(), display_name = trim(p_display_name), updated_at = now()
      where beat_steps.owner_id is null
    returning * into v_step;

  if v_step is null then raise exception 'that beat is already taken'; end if;
  return v_step;
end;
$$;

revoke all on function public.claim_beat_step(text, integer, text) from public;
grant execute on function public.claim_beat_step(text, integer, text) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.beat_steps;
exception when duplicate_object then null;
end $$;
