-- Read only; no participant values or tokens. Execute with --read-only.
-- A matching function body does not certify relation/ACL structure or Auth delivery.
with expected(sig, source_sha) as (values
 ('studio_private.is_jam_session_member(uuid)','492c11a2c02ba964d37691a75ac88938e339e4c73eacbdf6d516c0e092e3463f'),
 ('studio_private.jam_display_name(text)','268eaff2a66b7aa172f53cd0db20f458ac373f22dd533b51c36e1cc6c3b24cb8'),
 ('public.open_jam_session(uuid,text)','a63434401f7880b92f03f6bafa6e874693b8faac5337aefca8c0a139c9ebdaff'),
 ('public.issue_jam_invite(uuid)','855bf9ee52504c4030f5cc1d09e494b4e7e872ba3cfded87aae86a2fec39a302'),
 ('public.preview_jam_invite(uuid)','3613ca60fe1e5f9987bac35aa38cf9fe5fe405876fa7de773ffbeeea39d2d10b'),
 ('public.join_jam_session(uuid,text)','791d3778c394cf406dc87a0a537bc4a7eb40ff2fafffb6d4a1af047cbc01a039'),
 ('public.end_jam_session(uuid)','a70820367afb59c7f59e472e9248cb4bc37673c221e133bea4b37af2fd81c43e')
), relations(name) as (values ('public.jam_sessions'),('public.jam_session_members'),('studio_private.jam_session_invites'))
select jsonb_build_object(
 'dependencies', jsonb_build_object('studio_private',to_regnamespace('studio_private') is not null,
  'projects',to_regclass('public.projects') is not null,'auth_users',to_regclass('auth.users') is not null,
  'auth_uid',to_regprocedure('auth.uid()') is not null,'load_studio_project',to_regprocedure('public.load_studio_project(uuid)') is not null),
 'functions', (select jsonb_agg(jsonb_build_object(
   'signature',e.sig,'present',p.oid is not null,
   'body_matches',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=e.source_sha,
   'security_definer',p.prosecdef,'settings',p.proconfig,
   'anon_execute',has_function_privilege('anon',p.oid,'EXECUTE'),
   'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE')) order by e.sig)
   from expected e left join pg_proc p on p.oid=to_regprocedure(e.sig)),
 'tables', (select jsonb_agg(jsonb_build_object('name',r.name,'present',c.oid is not null,'rls',c.relrowsecurity,
   'anon_read',has_table_privilege('anon',c.oid,'SELECT'),
   'authenticated_read',has_table_privilege('authenticated',c.oid,'SELECT'),
   'authenticated_any_write',has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),
   'anon_any_write',has_table_privilege('anon',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) order by r.name)
   from relations r left join pg_class c on c.oid=to_regclass(r.name)),
 'indexes', jsonb_build_object('one_open',to_regclass('public.jam_sessions_one_open_per_project') is not null,
                               'member_lookup',to_regclass('public.jam_session_members_by_user') is not null),
 'policies', (select coalesce(jsonb_agg(jsonb_build_object('name',policyname,'on',tablename,'roles',roles,'cmd',cmd,'using',qual) order by tablename,policyname),'[]'::jsonb)
              from pg_policies where (schemaname||'.'||tablename) in (select name from relations))
) as guided_inventory;
