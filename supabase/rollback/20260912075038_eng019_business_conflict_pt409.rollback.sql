begin;
-- Only three explicit business conflicts; all predicates and permissions preserved.
do $correction$
declare f regprocedure; body text; old text; replacement text; message text; expected integer; changed integer;
begin
foreach f in array array['public.project_gm_save_master_tactic(text,text,jsonb)'::regprocedure,'public.project_gm_save_fixture_plan(text,text,text,jsonb)'::regprocedure] loop
body:=pg_get_functiondef(f); changed:=0;
foreach message in array array['Tactic revision conflict.','Source revision conflict.'] loop
old:=format('raise exception %L using errcode=%L',message,'PT409');
replacement:=format('raise exception %L using errcode=%L',message,'23505');
if strpos(body,old)>0 then body:=replace(body,old,replacement);changed:=changed+1;end if;
end loop;
expected:=case when f='public.project_gm_save_master_tactic(text,text,jsonb)'::regprocedure then 1 else 2 end;
if changed<>expected then raise exception 'Unexpected business-conflict definition; stop';end if;
execute body;
end loop;
end $correction$;
commit;
