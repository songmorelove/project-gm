begin;
-- Approval-gated rollback only. Restores the known 40001 retry defect; NOT recommended on current hosted PostgREST.
-- No data or capability removal. Refuse to overwrite any subsequent RPC changes.
do $guard$
begin
 if replace((select prosrc from pg_proc where oid='public.project_gm_save_opponent_document(text,text,text,text,jsonb)'::regprocedure),E'\r\n',E'\n') is distinct from $expected$
declare k public.project_gm_opponent_knowledge;r public.project_gm_opponent_reports;v integer;sv integer;result jsonb;
begin
 if auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:read') or not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:write') then raise exception 'Denied' using errcode='42501';end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) or p_opponent_id=p_club_id or not exists(select 1 from public.project_gm_clubs where id=p_opponent_id) then raise exception 'Invalid context';end if;
 if not p_command ? 'expectedRevision' or not p_command ? 'snapshotKnowledgeRevision' or jsonb_typeof(p_command->'expectedRevision') not in ('null','number') or jsonb_typeof(p_command->'snapshotKnowledgeRevision') not in ('null','number') then raise exception 'Revision required';end if;
 v:=(p_command->>'expectedRevision')::integer;sv:=(p_command->>'snapshotKnowledgeRevision')::integer;
 if v<1 or sv<1 then raise exception 'Invalid revision';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_club_id||':'||p_opponent_id||':'||coalesce(p_match_id,''),0));
 if p_match_id is null then
  if sv is not null then raise exception 'Invalid snapshot';end if;
  select * into k from public.project_gm_opponent_knowledge where owner_club_id=p_club_id and opponent_club_id=p_opponent_id for update;
  if k.revision is distinct from v then raise exception 'Stale revision' using errcode='PT409';end if;
  if k.id is null then insert into public.project_gm_opponent_knowledge(owner_club_id,opponent_club_id,revision,content,updated_by) values(p_club_id,p_opponent_id,1,p_command->'content',auth.uid()) returning * into k;
  else update public.project_gm_opponent_knowledge set content=p_command->'content',revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=k.id returning * into k;end if;
  result:=to_jsonb(k);
 else
  select * into r from public.project_gm_opponent_reports where owner_club_id=p_club_id and match_id=p_match_id for update;
  if r.revision is distinct from v or (r.id is not null and (sv is not null or r.season_id<>p_season_id or r.opponent_club_id<>p_opponent_id)) then raise exception 'Stale revision or immutable snapshot' using errcode='PT409';end if;
  if r.id is null then
   if sv is not null then select * into k from public.project_gm_opponent_knowledge where owner_club_id=p_club_id and opponent_club_id=p_opponent_id for share;if k.revision is distinct from sv then raise exception 'Source changed' using errcode='PT409';end if;end if;
   insert into public.project_gm_opponent_reports(owner_club_id,opponent_club_id,season_id,match_id,revision,content,source_knowledge_id,source_knowledge_revision,source_snapshot,updated_by) values(p_club_id,p_opponent_id,p_season_id,p_match_id,1,p_command->'content',k.id,k.revision,k.content,auth.uid()) returning * into r;
  else update public.project_gm_opponent_reports set content=p_command->'content',revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=r.id and opponent_club_id=p_opponent_id returning * into r;if r.id is null then raise exception 'Wrong opponent';end if;end if;
  result:=to_jsonb(r);
 end if;
 return result;
end;$expected$ then
  raise exception 'ENG015 RPC differs from reviewed definition; abort without changes';
 end if;
end $guard$;
create or replace function public.project_gm_save_opponent_document(p_club_id text,p_season_id text,p_opponent_id text,p_match_id text,p_command jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare k public.project_gm_opponent_knowledge;r public.project_gm_opponent_reports;v integer;sv integer;result jsonb;
begin
 if auth.uid() is null or not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:read') or not public.project_gm_has_club_permission(p_club_id,'opponent_intelligence:write') then raise exception 'Denied' using errcode='42501';end if;
 if not exists(select 1 from public.project_gm_seasons where id=p_season_id and club_id=p_club_id) or p_opponent_id=p_club_id or not exists(select 1 from public.project_gm_clubs where id=p_opponent_id) then raise exception 'Invalid context';end if;
 if not p_command ? 'expectedRevision' or not p_command ? 'snapshotKnowledgeRevision' or jsonb_typeof(p_command->'expectedRevision') not in ('null','number') or jsonb_typeof(p_command->'snapshotKnowledgeRevision') not in ('null','number') then raise exception 'Revision required';end if;
 v:=(p_command->>'expectedRevision')::integer;sv:=(p_command->>'snapshotKnowledgeRevision')::integer;
 if v<1 or sv<1 then raise exception 'Invalid revision';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_club_id||':'||p_opponent_id||':'||coalesce(p_match_id,''),0));
 if p_match_id is null then
  if sv is not null then raise exception 'Invalid snapshot';end if;
  select * into k from public.project_gm_opponent_knowledge where owner_club_id=p_club_id and opponent_club_id=p_opponent_id for update;
  if k.revision is distinct from v then raise exception 'Stale revision' using errcode='40001';end if;
  if k.id is null then insert into public.project_gm_opponent_knowledge(owner_club_id,opponent_club_id,revision,content,updated_by) values(p_club_id,p_opponent_id,1,p_command->'content',auth.uid()) returning * into k;
  else update public.project_gm_opponent_knowledge set content=p_command->'content',revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=k.id returning * into k;end if;
  result:=to_jsonb(k);
 else
  select * into r from public.project_gm_opponent_reports where owner_club_id=p_club_id and match_id=p_match_id for update;
  if r.revision is distinct from v or (r.id is not null and (sv is not null or r.season_id<>p_season_id or r.opponent_club_id<>p_opponent_id)) then raise exception 'Stale revision or immutable snapshot' using errcode='40001';end if;
  if r.id is null then
   if sv is not null then select * into k from public.project_gm_opponent_knowledge where owner_club_id=p_club_id and opponent_club_id=p_opponent_id for share;if k.revision is distinct from sv then raise exception 'Source changed' using errcode='40001';end if;end if;
   insert into public.project_gm_opponent_reports(owner_club_id,opponent_club_id,season_id,match_id,revision,content,source_knowledge_id,source_knowledge_revision,source_snapshot,updated_by) values(p_club_id,p_opponent_id,p_season_id,p_match_id,1,p_command->'content',k.id,k.revision,k.content,auth.uid()) returning * into r;
  else update public.project_gm_opponent_reports set content=p_command->'content',revision=revision+1,updated_at=now(),updated_by=auth.uid() where id=r.id and opponent_club_id=p_opponent_id returning * into r;if r.id is null then raise exception 'Wrong opponent';end if;end if;
  result:=to_jsonb(r);
 end if;
 return result;
end;$$;
commit;
