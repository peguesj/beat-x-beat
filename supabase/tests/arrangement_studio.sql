-- PostgreSQL integration tests. Run against a fresh migrated local database.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
create function pg_temp.assert_ok(condition boolean,message text) returns void language plpgsql as $$
begin if condition is not true then raise exception '%',message; end if; end $$;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
select public.create_studio_project('{"title":"Proof","bpm":100,"movements":[{"id":"m","name":"Intro","bars":2}],"tracks":[{"id":"k","name":"Drum","sound":"kick"}],"patterns":[{"id":"p","name":"Pulse","steps":[0,4,8,12]}],"clips":[{"id":"c","movementId":"m","trackId":"k","patternId":"p","bar":0,"repeats":2}]}')->>'id' as pid \gset
select set_config('test.project_id',:'pid',true);
select pg_temp.assert_ok(public.load_studio_project(:'pid')->'document'->'patterns'->0->'steps'='[0,4,8,12]'::jsonb,'Step round trip failed');
select public.set_studio_member(:'pid','00000000-0000-4000-8000-000000000002','viewer');
select public.claim_beat_step('studio-proof-room',1,'First participant');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
select public.claim_beat_step('studio-proof-room',4,'Second participant');
update public.beat_steps set sound='snare' where owner_id=auth.uid();
select pg_temp.assert_ok(public.load_studio_project(:'pid')->>'role'='viewer','Viewer cannot read');
do $$
declare p uuid:=current_setting('test.project_id')::uuid; d jsonb:=public.load_studio_project(p)->'document';
begin
  begin perform public.save_studio_project(p,1,d); raise exception 'Viewer saved'; exception when insufficient_privilege then null; end;
  begin update public.projects set revision=10 where id=p; raise exception 'Direct project write'; exception when insufficient_privilege then null; end;
  begin perform public.set_studio_member(p,auth.uid(),'editor'); raise exception 'Viewer escalated role'; exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
select public.set_studio_member(:'pid','00000000-0000-4000-8000-000000000002','editor');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
select pg_temp.assert_ok((public.capture_studio_jam(:'pid',1,'studio-proof-room')->>'revision')::integer=2,'Capture did not advance revision');
update public.beat_steps set active=false where owner_id=auth.uid();
do $$
declare p uuid:=current_setting('test.project_id')::uuid; d jsonb:=public.load_studio_project(p)->'document';
begin
  perform pg_temp.assert_ok(jsonb_array_length(d->'movements')=2 and jsonb_array_length(d->'clips')=3,'Capture did not retain both sounds');
  perform pg_temp.assert_ok(d->'patterns'->2->'steps'='[4]'::jsonb,'Later live edits leaked into captured snare');
  begin perform public.save_studio_project(p,1,d); raise exception 'Stale edit saved'; exception when serialization_failure then null; end;
  begin perform public.save_studio_project(p,2,jsonb_set(d,'{clips,0,repeats}','3')); raise exception 'Bad bound accepted';
    exception when raise_exception then if sqlerrm<>'Clip extends past movement' then raise; end if; end;
  begin perform public.save_studio_project(p,2,jsonb_set(d,'{clips}',(d->'clips')||jsonb_build_array(jsonb_set(d->'clips'->0,'{id}','"extra"'))));
    raise exception 'Overlap accepted'; exception when raise_exception then if sqlerrm<>'Clips overlap on a lane' then raise; end if; end;
  perform pg_temp.assert_ok(public.load_studio_project(p)->'document'=d,'Failed save changed the score');
  perform pg_temp.assert_ok((public.save_studio_project(p,2,jsonb_set(d,'{title}','"Revision three"'))->>'revision')::int=3,'Editor could not save');
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
select pg_temp.assert_ok(public.load_studio_project(:'pid') is null and (select count(*) from public.clips where project_id=:'pid')=0,'Nonmember read private score');
do $$
begin
  begin perform public.capture_studio_jam(current_setting('test.project_id')::uuid,3,'studio-proof-room'); raise exception 'Nonmember captured room'; exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
select public.set_studio_member(:'pid','00000000-0000-4000-8000-000000000002',null);
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
select pg_temp.assert_ok(public.load_studio_project(:'pid') is null,'Jam participation bypassed membership revocation');
rollback;
