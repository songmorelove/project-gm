with objects as (
select c.* from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and (c.relname like 'project_gm_%' or c.relname='eng005_validation_runs') and c.relkind in ('r','v','S')
), signatures as (
select 'relation' kind,c.relname::text key,jsonb_build_object('kind',c.relkind,'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity,'options',c.reloptions) value from objects c
union all select 'column',c.relname||'.'||a.attname,jsonb_build_object('ordinal',a.attnum,'type',format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull,'default',pg_get_expr(d.adbin,d.adrelid),'identity',a.attidentity,'generated',a.attgenerated)
from objects c join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
union all select 'constraint',c.relname||'.'||k.conname,jsonb_build_object('type',k.contype,'definition',pg_get_constraintdef(k.oid),'validated',k.convalidated,'deferrable',k.condeferrable,'deferred',k.condeferred) from objects c join pg_constraint k on k.conrelid=c.oid
union all select 'index',ic.relname,jsonb_build_object('table',c.relname,'definition',pg_get_indexdef(i.indexrelid),'valid',i.indisvalid,'ready',i.indisready) from objects c join pg_index i on i.indrelid=c.oid join pg_class ic on ic.oid=i.indexrelid
union all select 'view',c.relname,jsonb_build_object('definition',pg_get_viewdef(c.oid,false)) from objects c where c.relkind='v'
union all select 'function',p.proname||'('||pg_get_function_identity_arguments(p.oid)||')',jsonb_build_object('definition',pg_get_functiondef(p.oid),'security_definer',p.prosecdef,'config',p.proconfig) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'project_gm_%' and p.prokind='f'
union all select 'trigger',c.relname||'.'||t.tgname,jsonb_build_object('definition',pg_get_triggerdef(t.oid,false),'enabled',t.tgenabled) from objects c join pg_trigger t on t.tgrelid=c.oid where not t.tgisinternal
union all select 'policy',p.schemaname||'.'||p.tablename||'.'||p.policyname,to_jsonb(p) from pg_policies p where (p.schemaname='public' and (p.tablename like 'project_gm_%' or p.tablename='eng005_validation_runs')) or (p.schemaname='storage' and p.policyname like 'eng005_%')
union all select 'table_grant',c.relname||'.'||case when x.grantee=0 then 'PUBLIC' else pg_get_userbyid(x.grantee) end||'.'||x.privilege_type,jsonb_build_object('grantable',x.is_grantable)
from objects c cross join lateral aclexplode(coalesce(c.relacl,acldefault(case when c.relkind='S' then 'S'::"char" else 'r'::"char" end,c.relowner))) x where x.grantee=0 or pg_get_userbyid(x.grantee) in ('anon','authenticated','service_role')
union all select 'function_grant',p.proname||'('||pg_get_function_identity_arguments(p.oid)||').'||case when x.grantee=0 then 'PUBLIC' else pg_get_userbyid(x.grantee) end||'.'||x.privilege_type,jsonb_build_object('grantable',x.is_grantable)
from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x where n.nspname='public' and p.proname like 'project_gm_%' and (x.grantee=0 or pg_get_userbyid(x.grantee) in ('anon','authenticated','service_role'))
) select kind,key,value from signatures order by kind,key;
