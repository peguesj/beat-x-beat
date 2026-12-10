-- Deployment operator only. Requires the applied guided-session and studio migrations,
-- a direct/session psql connection with SET ROLE, and four pre-reserved anonymous users.
-- -v proof_run=<fresh UUID marker> -v proof_lead=<UUID> -v proof_mira=<UUID>
-- -v proof_theo=<UUID> -v proof_jo=<UUID>. No auth user is created or deleted here.
-- Use a new psql -X process with ON_ERROR_STOP; a failure closes it and rolls back.
\set ON_ERROR_STOP on
\set ECHO none
\set VERBOSITY terse
\set QUIET on
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '20s';
CREATE FUNCTION pg_temp.proof_ok(ok boolean, checkpoint text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN
  IF ok IS NOT TRUE THEN RAISE EXCEPTION 'Admission proof failed: %',checkpoint; END IF;
END $$;
CREATE FUNCTION pg_temp.proof_denied(stmt text, expected_state text, checkpoint text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER AS $$ BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = expected_state THEN RETURN; END IF;
    RAISE EXCEPTION 'Admission proof failed: %, expected %, got %', checkpoint, expected_state, SQLSTATE;
  END;
  RAISE EXCEPTION 'Admission proof failed: % was allowed', checkpoint;
END $$;
CREATE FUNCTION pg_temp.proof_subject(actor uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER AS $$ BEGIN
  PERFORM set_config('request.jwt.claim.sub',coalesce(actor::text,''),true);
  PERFORM set_config('request.jwt.claims',
    CASE WHEN actor IS NULL THEN '{"role":"anon"}' ELSE
      jsonb_build_object('sub', actor, 'role','authenticated','is_anonymous',true)::text END,true);
  IF auth.uid() IS DISTINCT FROM actor THEN RAISE EXCEPTION 'Identity simulation mismatch'; END IF;
END $$;
-- Hosted default function ACLs need not match a fresh PostgreSQL cluster.
GRANT EXECUTE ON FUNCTION pg_temp.proof_ok(boolean,text),pg_temp.proof_denied(text,text,text),
  pg_temp.proof_subject(uuid) TO authenticated, anon;

-- UUID casts, distinct primary keys, and the exact run marker fail closed.
-- Never identify test users by approximate name, time, metadata alone, or a global count.
SELECT pg_temp.proof_ok(count(*)=4,'four distinct dedicated anonymous identities with the same run marker')
  FROM auth.users WHERE id IN (:'proof_lead'::uuid,:'proof_mira'::uuid,:'proof_theo'::uuid,:'proof_jo'::uuid)
    AND is_anonymous IS TRUE AND raw_user_meta_data->>'bxb_proof'=(:'proof_run'::uuid)::text;
SELECT pg_temp.proof_ok(NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('anon','authenticated')
    AND (rolsuper OR rolbypassrls)), 'application roles must respect RLS');
SELECT pg_temp.proof_ok(NOT has_function_privilege('anon','public.preview_jam_invite(uuid)','EXECUTE'),
  'unsigned role lacks preview RPC execute privilege');
SELECT 'Admission proof '||gen_random_uuid() AS proof_title \gset
SET LOCAL ROLE authenticated;
SELECT pg_temp.proof_subject(:'proof_lead');
SELECT jsonb_build_object('title',:'proof_title','bpm',112,'movements',
  '[{"id":"proof-m","name":"Pulse","bars":1}]'::jsonb,'tracks','[{"id":"kick","name":"Kick","sound":"kick"}]'::jsonb,
  'patterns','[{"id":"p","name":"Kick on one","steps":[0]}]'::jsonb,
  'clips','[{"id":"c","movementId":"proof-m","trackId":"kick","patternId":"p","bar":0,"repeats":1}]'::jsonb) AS proof_doc \gset
SELECT public.create_studio_project(:'proof_doc'::jsonb)->>'id' AS proof_pid \gset
SELECT public.load_studio_project(:'proof_pid') AS proof_before \gset
SELECT pg_temp.proof_ok((:'proof_before'::jsonb->>'role')='owner','owner can read initial score');
SELECT public.open_jam_session(:'proof_pid',' Ada ') AS proof_sid \gset
SELECT pg_temp.proof_ok(public.open_jam_session(:'proof_pid','Ada')=:'proof_sid','host retry returns same session');
SELECT pg_temp.proof_ok(count(*)=1 AND bool_and(user_id=:'proof_lead' AND display_name='Ada'),'one lead row')
  FROM public.jam_session_members WHERE session_id=:'proof_sid';
SELECT clock_timestamp() AS before_issue \gset
SELECT public.issue_jam_invite(:'proof_sid') AS proof_token \gset
SELECT clock_timestamp() AS after_issue \gset
RESET ROLE;
SELECT pg_temp.proof_ok(count(*)=1 AND bool_and(token_hash=sha256(convert_to(:'proof_token','UTF8'))
  AND expires_at BETWEEN :'before_issue'::timestamptz+interval '2 hours' AND :'after_issue'::timestamptz+interval '2 hours'),
  'one exact digest with two-hour expiry') FROM studio_private.jam_session_invites WHERE session_id=:'proof_sid';

-- Test the unsigned role on a still-valid token. Check as an authenticated guest immediately after.
SET LOCAL ROLE anon;
SELECT pg_temp.proof_subject(NULL);
SELECT pg_temp.proof_denied(format('select public.preview_jam_invite(%L)',:'proof_token'),'42501','unsigned preview');
SET LOCAL ROLE authenticated;
SELECT pg_temp.proof_subject(:'proof_mira');
SELECT pg_temp.proof_ok(public.preview_jam_invite(:'proof_token')=:'proof_title','valid title-only preview');
SELECT pg_temp.proof_ok(NOT EXISTS (SELECT 1 FROM public.jam_sessions WHERE id=:'proof_sid')
 AND NOT EXISTS (SELECT 1 FROM public.jam_session_members WHERE session_id=:'proof_sid'),'preview did not admit guest');
SELECT pg_temp.proof_denied(format('select public.join_jam_session(%L,%L)',:'proof_sid','Mira'),'42501','session ID is not an invite');
SELECT pg_temp.proof_denied(format('select public.join_jam_session(%L,%L)',:'proof_pid','Mira'),'42501','project ID is not an invite');
SELECT pg_temp.proof_denied(format('select public.join_jam_session(%L,%L)',:'proof_token',' '),'22023','blank guest name');
SELECT pg_temp.proof_ok(public.join_jam_session(:'proof_token','Mira')=:'proof_sid','admit guest');
SELECT pg_temp.proof_ok(public.join_jam_session(:'proof_token','Other name')=:'proof_sid','retry same identity');
SELECT pg_temp.proof_ok(count(*)=2 AND count(*) FILTER (WHERE user_id=:'proof_mira' AND display_name='Mira')=1,
  'stable guest name, exactly two members') FROM public.jam_session_members WHERE session_id=:'proof_sid';
SELECT pg_temp.proof_ok(public.load_studio_project(:'proof_pid') IS NULL,'joining did not grant project read');
SELECT pg_temp.proof_denied(format('select public.issue_jam_invite(%L)',:'proof_sid'),'42501','guest cannot rotate');
SELECT pg_temp.proof_denied(format('select public.end_jam_session(%L)',:'proof_sid'),'42501','guest cannot close');
SELECT pg_temp.proof_denied(format('select token_hash from studio_private.jam_session_invites where session_id=%L',:'proof_sid'),
  '42501','guest cannot read digest');
SELECT pg_temp.proof_denied(format('delete from public.jam_session_members where session_id=%L and user_id=%L',:'proof_sid',:'proof_lead'),
  '42501','guest cannot mutate roster');
SELECT pg_temp.proof_denied(format('update public.jam_sessions set lead_id=%L where id=%L',:'proof_mira',:'proof_sid'),
  '42501','guest cannot set session lead');
SELECT pg_temp.proof_denied(format('select public.set_studio_member(%L,%L,%L)',:'proof_pid',:'proof_mira','editor'),
  '42501','guest cannot grant studio edit rights');
SELECT pg_temp.proof_subject(:'proof_lead');
SELECT public.set_studio_member(:'proof_pid',:'proof_theo','editor');
SELECT public.issue_jam_invite(:'proof_sid') AS second_token \gset
SELECT pg_temp.proof_subject(:'proof_theo');
SELECT pg_temp.proof_ok(public.load_studio_project(:'proof_pid')->>'role'='editor'
 AND NOT EXISTS (SELECT 1 FROM public.jam_sessions WHERE id=:'proof_sid')
 AND NOT EXISTS (SELECT 1 FROM public.jam_session_members WHERE session_id=:'proof_sid'),'editor grant is not session admission');
SELECT pg_temp.proof_denied(format('select public.open_jam_session(%L,%L)',:'proof_pid','Theo'),'42501','editor cannot host');
SELECT pg_temp.proof_denied(format('select public.preview_jam_invite(%L)',:'proof_token'),'42501','rotated preview denied');
SELECT pg_temp.proof_denied(format('select public.join_jam_session(%L,%L)',:'proof_token','Theo'),'42501','rotated join denied');
SELECT pg_temp.proof_ok(public.join_jam_session(:'second_token','Theo')=:'proof_sid','replacement admits editor');
-- Advance only this proof invite's expiry, under the operator's role, inside the same rollback.
RESET ROLE;
UPDATE studio_private.jam_session_invites SET expires_at=clock_timestamp()-interval '1 second'
  WHERE session_id=:'proof_sid' AND token_hash=sha256(convert_to(:'second_token','UTF8'));
SET LOCAL ROLE authenticated;
SELECT pg_temp.proof_subject(:'proof_jo');
SELECT pg_temp.proof_denied(format('select public.preview_jam_invite(%L)',:'second_token'),'42501','expired preview denied');
SELECT pg_temp.proof_denied(format('select public.join_jam_session(%L,%L)',:'second_token','Jo'),'42501','expired guest denied');
SELECT pg_temp.proof_subject(:'proof_lead');
SELECT pg_temp.proof_ok(NOT EXISTS (SELECT 1 FROM public.jam_session_members WHERE session_id=:'proof_sid' AND user_id=:'proof_jo'),
  'expiry did not add a guest');
SELECT public.issue_jam_invite(:'proof_sid') AS third_token \gset
SELECT pg_temp.proof_subject(:'proof_jo');
SELECT pg_temp.proof_ok(public.join_jam_session(:'third_token','Jo')=:'proof_sid','fresh invite admits final listener');
SELECT pg_temp.proof_ok(count(*)=4 AND count(*) FILTER (WHERE user_id IN (:'proof_lead',:'proof_mira',:'proof_theo',:'proof_jo'))=4,
  'four exact members share one roster') FROM public.jam_session_members WHERE session_id=:'proof_sid';
SELECT pg_temp.proof_subject(:'proof_lead');
SELECT public.end_jam_session(:'proof_sid');
SELECT public.end_jam_session(:'proof_sid');
SELECT pg_temp.proof_denied(format('select public.issue_jam_invite(%L)',:'proof_sid'),'42501','closed session cannot issue');
SELECT pg_temp.proof_subject(:'proof_jo');
SELECT pg_temp.proof_denied(format('select public.preview_jam_invite(%L)',:'third_token'),'42501','closed preview denied');
SELECT pg_temp.proof_denied(format('select public.join_jam_session(%L,%L)',:'third_token','Jo'),'42501','closed join denied');
SELECT pg_temp.proof_ok(EXISTS (SELECT 1 FROM public.jam_sessions WHERE id=:'proof_sid' AND ended_at IS NOT NULL),
  'member retains ended-session read');
SELECT pg_temp.proof_subject(:'proof_lead');
SELECT public.open_jam_session(:'proof_pid','Ada again') AS next_sid \gset
SELECT pg_temp.proof_ok(:'next_sid'::uuid<>:'proof_sid'::uuid AND count(*)=1 AND bool_and(user_id=:'proof_lead'),
  'new session starts fresh') FROM public.jam_session_members WHERE session_id=:'next_sid';
SELECT pg_temp.proof_ok(public.load_studio_project(:'proof_pid')=:'proof_before'::jsonb,'score and revision unchanged');
SELECT pg_temp.proof_ok(count(*)=2 AND count(*) FILTER (WHERE user_id=:'proof_lead' AND role='owner')=1
  AND count(*) FILTER (WHERE user_id=:'proof_theo' AND role='editor')=1,'no unintended new project role')
  FROM public.project_members WHERE project_id=:'proof_pid';
SELECT pg_temp.proof_ok(NOT EXISTS (SELECT 1 FROM public.collab_sessions WHERE project_id=:'proof_pid'),'no capture created');
SELECT pg_temp.proof_subject(:'proof_jo');
SELECT pg_temp.proof_ok(NOT EXISTS (SELECT 1 FROM public.jam_sessions WHERE id=:'next_sid'),'old member cannot see new session');
-- A rollback receipt from an RLS-filtered role could be false. Require unrestricted reads
-- under the original operator before and after rollback, and leave one synthetic token in
-- the fresh session so the post-rollback absence check covers the private table too.
SELECT pg_temp.proof_subject(:'proof_lead');
SELECT public.issue_jam_invite(:'next_sid') AS final_token \gset
RESET ROLE;
SET LOCAL row_security=off;
SELECT pg_temp.proof_ok(EXISTS (SELECT 1 FROM public.projects WHERE id=:'proof_pid')
 AND EXISTS (SELECT 1 FROM studio_private.jam_session_invites WHERE session_id=:'next_sid'),
 'operator sees proof records before rollback');
ROLLBACK;

BEGIN READ ONLY;
SET LOCAL row_security=off;
SELECT NOT EXISTS (SELECT 1 FROM public.projects WHERE id=:'proof_pid')
 AND NOT EXISTS (SELECT 1 FROM public.project_members WHERE project_id=:'proof_pid')
 AND NOT EXISTS (SELECT 1 FROM public.jam_sessions WHERE project_id=:'proof_pid' OR id IN (:'proof_sid',:'next_sid'))
 AND NOT EXISTS (SELECT 1 FROM public.jam_session_members WHERE session_id IN (:'proof_sid',:'next_sid'))
 AND NOT EXISTS (SELECT 1 FROM studio_private.jam_session_invites WHERE session_id IN (:'proof_sid',:'next_sid'))
 AND (SELECT count(*)=4 FROM auth.users WHERE id IN (:'proof_lead',:'proof_mira',:'proof_theo',:'proof_jo')
      AND is_anonymous IS TRUE AND raw_user_meta_data->>'bxb_proof'=(:'proof_run'::uuid)::text) AS rollback_ok \gset
\if :rollback_ok
\else
  DO $$BEGIN RAISE EXCEPTION 'Admission proof failed: exact post-rollback absence or identity check'; END$$;
\endif
ROLLBACK;
\echo PASS: database roles, admission, denials, score preservation, and exact post-rollback absence
