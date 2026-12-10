#!/bin/sh
set -eu
base="$(mktemp -d /tmp/beatpg.XXXXXX)"
# Use PG_BINDIR to select a PostgreSQL installation with initdb/pg_ctl.
bin="${PG_BINDIR:-$(pg_config --bindir)}"
repo="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$repo"
trap '"$bin/pg_ctl" -D "$base/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$base"' EXIT
"$bin/initdb" -U postgres -D "$base/db" --no-locale >/dev/null
"$bin/pg_ctl" -D "$base/db" -l "$base/postgres.log" -o "-c listen_addresses='' -k $base -c wal_level=logical" start >/dev/null
export PGHOST="$base" PGUSER=postgres
"$bin/psql" -v ON_ERROR_STOP=1 -q <<'SQL'
create role authenticated;
create role anon;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid stable language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
alter default privileges in schema public grant select,insert,update,delete on tables to authenticated;
create publication supabase_realtime;
SQL
for file in supabase/migrations/*.sql; do "$bin/psql" -v ON_ERROR_STOP=1 -q -f "$file"; done
"$bin/psql" -Xq -v ON_ERROR_STOP=1 -f supabase/tests/arrangement_studio.sql
"$bin/psql" -Xq -v ON_ERROR_STOP=1 -f supabase/tests/guided_jam_sessions.sql
# Every shipped demo seed must survive an exact save/load round trip.
node --input-type=module -e "import {seeds} from './src/arrangement.js'; process.stdout.write(JSON.stringify(seeds))" > "$base/fixtures.json"
"$bin/psql" -Xq -v ON_ERROR_STOP=1 -v fixtures="$(cat "$base/fixtures.json")" <<'SQL'
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
select set_config('test.fixtures', :'fixtures',true) is not null;
do $$
declare d jsonb; saved jsonb;
begin
 for d in select value from jsonb_array_elements(current_setting('test.fixtures')::jsonb) loop
   saved := public.create_studio_project(d);
   if (saved->'document') is distinct from d then raise exception 'Seed changed on round trip: %',d->>'title'; end if;
 end loop;
end $$;
rollback;
SQL
echo 'Project, capture, access and demo seed checks passed.'
