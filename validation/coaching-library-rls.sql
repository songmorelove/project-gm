begin;
select set_config('request.jwt.claim.sub',created_by::text,true),set_config('qc.document',id::text,true) from public.project_gm_coaching_documents where payload->>'name'='QC · Early cross depth · 24 Sep' limit 1;
set local role authenticated;
do $$ declare doc record; affected integer; begin
 select * into strict doc from public.project_gm_coaching_documents where id=current_setting('qc.document')::uuid;
 update public.project_gm_coaching_documents set payload=jsonb_set(payload,'{name}','"QC transaction only"') where id=doc.id and revision=doc.revision;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'First update failed'; end if;
 update public.project_gm_coaching_documents set payload=doc.payload where id=doc.id and revision=doc.revision;
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Stale revision overwrote data'; end if;
 begin
  update public.project_gm_coaching_documents set payload=jsonb_set(doc.payload,'{slots,gk}','["PLY_999999"]') where id=doc.id;
  raise exception 'Unknown player accepted';
 exception when invalid_parameter_value then null; end;
 begin
  update public.project_gm_coaching_documents set club_id='OTHER' where id=doc.id;
  raise exception 'Scope mutation accepted';
 exception when insufficient_privilege then null; end;
 if not exists(select 1 from public.project_gm_coaching_documents where id=doc.id and revision=doc.revision+1) then raise exception 'Revision not incremented'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000000',true);
set local role authenticated;
do $$ begin if exists(select 1 from public.project_gm_coaching_documents) then raise exception 'Unauthorized read'; end if; end $$;
reset role;
select 'PASS: update/revision, stale write, player validation, immutable scope, unauthorized read; rolled back' as result;
rollback;
