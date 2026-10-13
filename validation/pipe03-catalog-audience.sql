-- Approved by owner on 6 October 2026: validation only, one edition-reader pair.
-- Default rehearsal ends in ROLLBACK. Do not replay after commit; reconcile first.
BEGIN ISOLATION LEVEL REPEATABLE READ;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
SET LOCAL idle_in_transaction_session_timeout='60s';
LOCK TABLE public.project_gm_edition_audiences IN SHARE ROW EXCLUSIVE MODE;
DO $audit$
DECLARE
 member_id uuid;
 before_digest jsonb='{}'::jsonb;
 after_digest text;
 table_record record;
 authorized_events integer;
 authorized_revisions integer;
 authorized_links integer;
 outsider_events integer;
 outsider_links integer;
 outsider_audiences integer;
 checked integer=0;
 expected_ids text[]=ARRAY['EVT_PIPE03_20260930_0001','EVT_PIPE03_20260930_0002','EVT_PIPE03_20260930_0003','EVT_PIPE03_20260930_0004','EVT_PIPE03_20261005_0001','EVT_PIPE03_20261005_0002','EVT_PIPE03_20261005_0003','EVT_PIPE03_20261005_0004'];
BEGIN
 IF EXISTS(SELECT 1 FROM public.project_gm_edition_audiences) THEN RAISE EXCEPTION 'Audience baseline changed; reconcile before any retry'; END IF;
 IF (SELECT array_agg(id ORDER BY id) FROM public.project_gm_competition_events WHERE edition_id='CPS_ENG008_001' AND published) IS DISTINCT FROM expected_ids THEN RAISE EXCEPTION 'Published event baseline changed'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class WHERE oid IN ('public.project_gm_edition_audiences'::regclass,'public.project_gm_competition_events'::regclass,'public.project_gm_competition_event_revisions'::regclass,'public.project_gm_event_report_links'::regclass) AND NOT relrowsecurity) THEN RAISE EXCEPTION 'RLS required'; END IF;
 SELECT m.auth_user_id INTO member_id FROM public.project_gm_club_memberships m
 JOIN public.project_gm_users u ON u.auth_user_id=m.auth_user_id
 JOIN public.project_gm_role_assignments a ON a.membership_id=m.id
 JOIN public.project_gm_role_permissions p ON p.role_id=a.role_id
 WHERE m.club_id='CLB_POLICE_TERO' AND m.status='active' AND u.is_active AND p.permission_code='fixtures:read'
 ORDER BY m.id LIMIT 1;
 IF member_id IS NULL THEN RAISE EXCEPTION 'Existing authorized member required'; END IF;
 IF EXISTS(SELECT 1 FROM public.project_gm_users WHERE auth_user_id='00000000-0000-4000-8000-000000000099') THEN RAISE EXCEPTION 'Outsider test identity collision'; END IF;
 FOR table_record IN SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'project_gm_%' AND tablename<>'project_gm_edition_audiences' ORDER BY tablename LOOP
  EXECUTE format('SELECT md5(coalesce(string_agg(to_jsonb(t)::text,''|'' ORDER BY to_jsonb(t)::text),'''')) FROM public.%I t',table_record.tablename) INTO after_digest;
  before_digest=before_digest||jsonb_build_object(table_record.tablename,after_digest);
  checked=checked+1;
 END LOOP;
 INSERT INTO public.project_gm_edition_audiences(edition_id,reader_club_id,active,review_reference)
 VALUES('CPS_ENG008_001','CLB_POLICE_TERO',true,'OWNER_APPROVED_P3_T2_CATALOG_VALIDATION_20261006');
 PERFORM set_config('request.jwt.claim.sub',member_id::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO authorized_events FROM public.project_gm_competition_events WHERE edition_id='CPS_ENG008_001';
 SELECT count(*) INTO authorized_revisions FROM public.project_gm_competition_event_revisions WHERE event_id=ANY(expected_ids);
 SELECT count(*) INTO authorized_links FROM public.project_gm_event_report_links WHERE event_id=ANY(expected_ids);
 IF authorized_events<>8 OR authorized_revisions<>8 OR authorized_links<>8 THEN RAISE EXCEPTION 'Authorized read mismatch'; END IF;
 IF has_table_privilege(current_user,'public.project_gm_edition_audiences','INSERT') OR has_table_privilege(current_user,'public.project_gm_edition_audiences','UPDATE') OR has_table_privilege(current_user,'public.project_gm_edition_audiences','DELETE') THEN RAISE EXCEPTION 'Audience write access forbidden'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO outsider_events FROM public.project_gm_competition_events;
 SELECT count(*) INTO outsider_links FROM public.project_gm_event_report_links;
 SELECT count(*) INTO outsider_audiences FROM public.project_gm_edition_audiences;
 IF outsider_events<>0 OR outsider_links<>0 OR outsider_audiences<>0 THEN RAISE EXCEPTION 'Outsider visibility must remain empty'; END IF;
 EXECUTE 'RESET ROLE';
 IF has_table_privilege('anon','public.project_gm_edition_audiences','SELECT') OR has_table_privilege('anon','public.project_gm_competition_events','SELECT') OR has_table_privilege('anon','public.project_gm_competition_event_revisions','SELECT') OR has_table_privilege('anon','public.project_gm_event_report_links','SELECT') THEN RAISE EXCEPTION 'Anonymous catalog table access forbidden'; END IF;
 FOR table_record IN SELECT key,value FROM jsonb_each_text(before_digest) LOOP
  EXECUTE format('SELECT md5(coalesce(string_agg(to_jsonb(t)::text,''|'' ORDER BY to_jsonb(t)::text),'''')) FROM public.%I t',table_record.key) INTO after_digest;
  IF after_digest IS DISTINCT FROM table_record.value THEN RAISE EXCEPTION 'Unrelated table changed: %',table_record.key; END IF;
 END LOOP;
 IF (SELECT count(*) FROM public.project_gm_edition_audiences)<>1 THEN RAISE EXCEPTION 'Unexpected audience delta'; END IF;
 PERFORM set_config('project_gm.catalog_audience_qc',jsonb_build_object(
  'editionId','CPS_ENG008_001','readerClubId','CLB_POLICE_TERO','reviewReference','OWNER_APPROVED_P3_T2_CATALOG_VALIDATION_20261006',
  'audienceDelta',1,'authorizedEvents',authorized_events,'authorizedRevisions',authorized_revisions,'authorizedLinks',authorized_links,
  'outsiderEvents',outsider_events,'outsiderLinks',outsider_links,'outsiderAudiences',outsider_audiences,
  'anonymousTableRead',false,'authenticatedAudienceWrite',false,'otherTablesUnchanged',checked)::text,true);
END $audit$;
SELECT current_setting('project_gm.catalog_audience_qc')::jsonb AS verification;
ROLLBACK;
