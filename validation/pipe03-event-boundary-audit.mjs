// Read-only deployment/state fingerprint. Prints counts/hashes, never row data.
import {createValidationClient} from './pipe03-validation-client.mjs';
import {fingerprint} from '../application/ingestion.mjs';
const c=createValidationClient();
const newTables=['project_gm_edition_audiences','project_gm_competition_events','project_gm_competition_event_revisions','project_gm_event_report_links','project_gm_club_event_links'];
try{
  await c.connect();await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await c.query("SET LOCAL statement_timeout='12s'");
  const names=(await c.query("select tablename from pg_tables where schemaname='public' and tablename like 'project_gm_%' order by tablename")).rows.map(r=>r.tablename);
  const originals=names.filter(n=>!newTables.includes(n));
  const statements=originals.map(t=>{
    if(!/^project_gm_[a-z0-9_]+$/.test(t))throw Error('UNSAFE_TABLE_NAME');
    return `select '${t}' as name,count(*)::text as count,md5(coalesce(string_agg(to_jsonb(t)::text,'|' order by to_jsonb(t)::text),'')) as digest from public.${t} t`;
  });
  const baseline=(await c.query(statements.join(' union all ')+' order by name')).rows;
  const tables=[];
  for(const table of newTables){
    if(!names.includes(table)){tables.push({table,present:false});continue;}
    const count=Number((await c.query(`select count(*) n from public.${table}`)).rows[0].n);
    const security=(await c.query("select relrowsecurity rls,has_table_privilege('anon',oid,'SELECT') anon_read,has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') client_write from pg_class where oid=$1::regclass",['public.'+table])).rows[0];
    tables.push({table,present:true,count,...security});
  }
  const migrations=(await c.query("select version,name,md5(array_to_string(statements,E'\n')) sql_md5,md5(rtrim(replace(array_to_string(statements,E'\n'),chr(13),''),chr(10))||chr(10)) normalized_sql_md5 from supabase_migrations.schema_migrations where name like '%competition_event_boundary%' order by version")).rows;
  const result={status:'READ_ONLY_BOUNDARY_AUDIT',originalTableCount:originals.length,originalDataFingerprint:fingerprint(baseline),counts:Object.fromEntries(baseline.filter(r=>['project_gm_matches','project_gm_players','project_gm_public_match_revisions','project_gm_public_match_performances','project_gm_fixture_tactical_plans','project_gm_coaching_documents'].includes(r.name)).map(r=>[r.name,Number(r.count)])),tables,migrations};
  await c.query('ROLLBACK');console.log(JSON.stringify(result,null,2));
}finally{await c.query('ROLLBACK').catch(()=>{});await c.end();}
