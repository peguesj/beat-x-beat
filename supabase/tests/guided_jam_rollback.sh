#!/bin/sh
# Disposable PostgreSQL 16 rehearsal. Never accepts a remote database URL.
set -eu
umask 077
repo=$(cd "$(dirname "$0")/../.." && pwd)
bin=${PG_BINDIR:-$(pg_config --bindir)}
case "$("$bin/postgres" --version)" in
  *" 16."*) ;;
  *) echo "Set PG_BINDIR to the PostgreSQL 16 server bin directory." >&2; exit 1 ;;
esac
tmp=$(mktemp -d /tmp/bx-rollback.XXXXXX)
trap '"$bin/pg_ctl" -D "$tmp/db" -m immediate stop >/dev/null 2>&1 || :; rm -rf "$tmp"' EXIT
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS
export PGHOST="$tmp" PGPORT=5432 PGDATABASE=postgres PGUSER=postgres
"$bin/initdb" -U postgres -D "$tmp/db" --no-locale --auth=trust >/dev/null
"$bin/pg_ctl" -D "$tmp/db" -l "$tmp/postgres.log" \
  -o "-c listen_addresses='' -p 5432 -k $tmp -c wal_level=logical" start >/dev/null
cd "$repo"
forward=supabase/migrations/20261210235500_guided_jam_sessions.sql
inverse=supabase/rollback/20261210235500_guided_jam_sessions.sql
query() { "$bin/psql" -Xq -v ON_ERROR_STOP=1 "$@"; }
snapshot() {
  # Newer pg_dump emits a random session key in two psql meta-commands.
  "$bin/pg_dump" "$1" "$2" > "$tmp/raw"
  sed -e '/^\\restrict /d' -e '/^\\unrestrict /d' "$tmp/raw" > "$3"
}
refuse() {
  if query -d "$1" -v VERBOSITY=verbose -f "$inverse" >"$tmp/refusal" 2>&1; then
    echo "Unexpectedly rolled back $1." >&2; exit 1
  fi
  if ! grep -F "$2" "$tmp/refusal" >/dev/null; then
    cat "$tmp/refusal" >&2; exit 1
  fi
}

query -d postgres <<'SQL'
create role authenticated;
create role anon;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid stable language sql as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to authenticated,anon;
alter default privileges in schema public grant select,insert,update,delete on tables to authenticated;
create publication supabase_realtime;
SQL
for earlier in 20261210224500_beat_by_beat 20261210230000_clear_verification_beats 20261210233000_arrangement_studio; do
  query -d postgres -f "supabase/migrations/$earlier.sql"
done
query -d postgres >/dev/null <<'SQL'
insert into auth.users values
  ('00000000-0000-4000-b000-000000000001'), ('00000000-0000-4000-b000-000000000002');
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-b000-000000000001';
select public.create_studio_project('{"title":"Untouched pre-guided project","bpm":112,"movements":[{"id":"m","name":"Pulse","bars":1}],"tracks":[{"id":"k","name":"Kick","sound":"kick"}],"patterns":[],"clips":[]}');
SQL
"$bin/createdb" -T postgres occupied
snapshot postgres --schema-only "$tmp/baseline-schema"
snapshot postgres --data-only "$tmp/baseline-data"

# A separate database keeps the real refusal intact; this script never clears
# the populated guided tables to manufacture an empty rollback.
query -d occupied -f "$forward"
query -d occupied >/dev/null <<'SQL'
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-b000-000000000001';
select public.claim_beat_step('rollback-fixture',3,'Public beat');
select public.open_jam_session(id,'Ada') as sid from public.projects \gset
select public.issue_jam_invite(:'sid') as token \gset
set request.jwt.claim.sub='00000000-0000-4000-b000-000000000002';
select public.join_jam_session(:'token','Mira');
SQL
snapshot occupied --schema-only "$tmp/occupied-schema"
snapshot occupied --data-only "$tmp/occupied-data"
refuse occupied '55000: Guided session data exists; rollback refused.'
snapshot occupied --schema-only "$tmp/actual-schema"
snapshot occupied --data-only "$tmp/actual-data"
cmp "$tmp/occupied-schema" "$tmp/actual-schema"
cmp "$tmp/occupied-data" "$tmp/actual-data"
echo "Populated rollback refused (55000): project, public beat, session, both members, and invite preserved."

query -d postgres -f "$forward"
query -d postgres -c 'create view public.rollback_fixture_consumer as select id from public.jam_sessions'
snapshot postgres --schema-only "$tmp/dependent-schema"
refuse postgres '2BP01:'
snapshot postgres --schema-only "$tmp/actual-schema"
cmp "$tmp/dependent-schema" "$tmp/actual-schema"
query -d postgres -c 'drop view public.rollback_fixture_consumer'
echo "Later dependent view refused rollback (2BP01); preceding drops reverted."

query -d postgres -f "$inverse"
snapshot postgres --schema-only "$tmp/actual-schema"
snapshot postgres --data-only "$tmp/actual-data"
cmp "$tmp/baseline-schema" "$tmp/actual-schema"
cmp "$tmp/baseline-data" "$tmp/actual-data"
echo "Empty rollback restored the exact pre-guided schema and data dumps."

query -d postgres -f "$forward"
query -d postgres -f supabase/tests/guided_jam_sessions.sql >"$tmp/retest"
echo "Forward migration reapplied; guided-session integration checks passed."
