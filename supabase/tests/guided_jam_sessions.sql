-- Exercise the demo in four distinct authenticated identities. Roll back all data.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
 ('00000000-0000-4000-a000-000000000001'), ('00000000-0000-4000-a000-000000000002'),
 ('00000000-0000-4000-a000-000000000003'), ('00000000-0000-4000-a000-000000000004');

create function pg_temp.expect(ok boolean, explanation text) returns void
language plpgsql as $$begin
  if ok is not true then raise exception 'Failed: %', explanation; end if;
end$$;
create function pg_temp.reject(stmt text, expected_state text, explanation text) returns void
language plpgsql as $$begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = expected_state then return; end if;
    raise;
  end;
  raise exception 'Failed (action succeeded): %', explanation;
end$$;

set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000001';
select public.create_studio_project('{"title":"First Four rehearsal","bpm":112,"movements":[{"id":"m0","name":"Pulse","bars":1}],"tracks":[{"id":"kick","name":"Kick","sound":"kick"}],"patterns":[],"clips":[]}')->>'id' as pid \gset
select pg_temp.reject(format('select public.open_jam_session(%L, %L)', :'pid', '  '), '22023', 'unnamed lead');
select public.open_jam_session(:'pid','  Ada ') as sid \gset
select pg_temp.expect(public.open_jam_session(:'pid','Ada') = :'sid', 'creation retry returns same session');
select pg_temp.expect((select count(*)=1 from public.jam_session_members where display_name='Ada'), 'lead joined once');
select public.issue_jam_invite(:'sid') as token \gset

-- Mira previews on a second identity. Seeing a title is not joining.
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000002';
select pg_temp.expect(public.preview_jam_invite(:'token') = 'First Four rehearsal', 'consent screen identifies destination');
select pg_temp.expect((select count(*)=0 from public.jam_sessions) and (select count(*)=0 from public.jam_session_members), 'preview does not admit or show roster');
select pg_temp.reject(format('select public.join_jam_session(%L, %L)', :'sid','Mira'),'42501','session ID cannot admit');
select pg_temp.reject(format('select public.join_jam_session(%L, %L)', :'pid','Mira'),'42501','project ID cannot admit');
select pg_temp.reject(format('select public.join_jam_session(%L, %L)', :'token',repeat('x',25)),'22023','invalid guest name');
select pg_temp.expect(public.join_jam_session(:'token','Mira')=:'sid', 'guest joins target session');
select pg_temp.expect(public.join_jam_session(:'token','Different label')=:'sid', 'same identity can retry join');
select pg_temp.expect((select count(*)=2 and count(*) filter(where display_name='Mira')=1 from public.jam_session_members), 'retry leaves one stable guest');
select pg_temp.expect(public.load_studio_project(:'pid') is null and (select count(*)=0 from public.project_members), 'no implied project grant');
select pg_temp.reject(format('select public.issue_jam_invite(%L)', :'sid'),'42501','listener cannot rotate invite');
select pg_temp.reject(format('select public.end_jam_session(%L)', :'sid'),'42501','listener cannot close session');
select pg_temp.reject('select * from studio_private.jam_session_invites','42501','guests cannot read invite digests');
select pg_temp.reject('delete from public.jam_session_members','42501','no direct roster mutation');

-- Independent project permissions still do not confer a session role.
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000001';
select public.set_studio_member(:'pid','00000000-0000-4000-a000-000000000003','editor');
select public.issue_jam_invite(:'sid') as replacement \gset
select pg_temp.expect(:'token' <> :'replacement', 'reissue rotates the bearer token');
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000003';
select pg_temp.expect((select count(*)=0 from public.jam_sessions), 'project editor cannot see private roster by default');
select pg_temp.reject(format('select public.open_jam_session(%L, %L)', :'pid','Theo'),'42501','editor cannot open a lead session');
select pg_temp.reject(format('select public.preview_jam_invite(%L)', :'token'),'42501','rotated URL no longer previews');
select pg_temp.reject(format('select public.join_jam_session(%L,%L)', :'token','Theo'),'42501','old QR cannot admit');
select pg_temp.expect(public.join_jam_session(:'replacement','Theo')=:'sid','replacement admits to original session');

-- Expire the synthetic token without sleeping or changing a hosted system.
reset role;
update studio_private.jam_session_invites set expires_at=clock_timestamp()-interval '1 second' where session_id=:'sid';
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000004';
select pg_temp.reject(format('select public.join_jam_session(%L,%L)', :'replacement','Jo'),'42501','expired invite cannot admit');
select pg_temp.expect((select count(*)=0 from public.jam_session_members),'failure never enrolled Jo');
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000001';
select public.issue_jam_invite(:'sid') as renewed \gset
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000004';
select pg_temp.expect(public.join_jam_session(:'renewed','Jo')=:'sid','Jo can join when the lead renews the invite');
select pg_temp.expect((select count(*)=4 from public.jam_session_members where session_id=:'sid'), 'independent members share one roster');
select pg_temp.expect((select count(*)=0 from public.beat_steps), 'joining did not claim a pad');
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000001';
select public.end_jam_session(:'sid');
select public.end_jam_session(:'sid');
select pg_temp.reject(format('select public.issue_jam_invite(%L)', :'sid'),'42501','ended session cannot issue more invites');
select pg_temp.reject(format('select public.preview_jam_invite(%L)', :'renewed'),'42501','closed session cannot preview');
select pg_temp.reject(format('select public.join_jam_session(%L,%L)', :'renewed','Jo'),'42501','closed session rejects even prior guest');
select public.open_jam_session(:'pid','Ada') as next_sid \gset
select pg_temp.expect(:'sid'<>:'next_sid' and (select count(*)=1 from public.jam_session_members where session_id=:'next_sid'), 'new gathering starts with fresh membership');
select pg_temp.expect((select count(*)=0 from public.collab_sessions) and (select count(*)=0 from public.session_members), 'admission never fabricated a capture');
set local request.jwt.claim.sub='00000000-0000-4000-a000-000000000004';
select pg_temp.expect((select count(*)=1 and bool_and(ended_at is not null) from public.jam_sessions), 'old member sees old gathering only');
set local role anon;
select pg_temp.reject(format('select public.preview_jam_invite(%L)', :'renewed'),'42501','unsigned request cannot call preview');
rollback;
\echo 'Guided session: create, preview, join, rotate, expire, close and isolation passed.'
