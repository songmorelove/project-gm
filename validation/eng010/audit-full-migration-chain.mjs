import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {normalizeImportRecord,normalizeSchemaRecord} from '../migration-equivalence-policy.mjs';
const root=new URL('../../',import.meta.url);
const providerDefaults=process.argv.includes('--provider-defaults');
const suffix=providerDefaults?'-provider-defaults':'';
const read=p=>readFile(new URL(p,root),'utf8');
const write=(p,v)=>writeFile(new URL(p,root),JSON.stringify(v,null,2)+'\n');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):typeof x==='string'?x.replaceAll('\r\n','\n'):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const db=new PGlite();
const applied=[];
try {
 // Platform scaffolding only, not Project GM schema. No hosted connection.
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
 create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key,name text,bucket_id text references storage.buckets(id));
 create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;`);
 if(providerDefaults)await db.exec('alter default privileges in schema public grant truncate,references,trigger,maintain on tables to anon,authenticated,service_role');
 const files=(await readdir(new URL('supabase/migrations/',root))).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();
 if(files.some(f=>f.includes('rollback'))||new Set(files.map(f=>f.split('_')[0])).size!==files.length)throw Error('Unsafe migration discovery');
 for(const file of files){await db.exec(await read('supabase/migrations/'+file));applied.push(file);console.log('LOCAL APPLIED '+file);}
 const local=(await db.query(await read('validation/eng010/migration-state-signature.sql'))).rows;
 const hosted=JSON.parse(await read('validation/migration-state-hosted.json'));
 await write('validation/migration-state-local'+suffix+'.json',local);
 const lm=new Map(local.map(r=>[r.kind+':'+r.key,r]));const hm=new Map(hosted.map(r=>[r.kind+':'+r.key,r]));
 if(lm.size!==local.length||hm.size!==hosted.length)throw Error('Signature key collision');
 const diffs=[];
 const logicalDiffs=[];
 for(const key of [...new Set([...lm.keys(),...hm.keys()])].sort()){
  const l=lm.get(key),h=hm.get(key);
  if(JSON.stringify(canonical(l))!==JSON.stringify(canonical(h)))diffs.push({key,status:!l?'HOSTED-ONLY':!h?'LOCAL-ONLY':'DIFFERENT',local:l?.value??null,hosted:h?.value??null});
  if(!l||!h||JSON.stringify(canonical(normalizeSchemaRecord(l)))!==JSON.stringify(canonical(normalizeSchemaRecord(h))))logicalDiffs.push(key);
 }
 const invariants=(await db.query(`select
 (select count(*) from project_gm_players) players,
 (select count(*) from project_gm_player_positions) positions,
 (select count(*) from project_gm_player_positions where position_code is null) unknown_positions,
 (select count(*) from project_gm_matches) matches,
 (select content_sha256 from project_gm_fixture_import_runs limit 1) fixture_hash,
 (select md5(jsonb_agg(t order by id)::text) from project_gm_players t) players_md5,
 (select md5(jsonb_agg(t order by id)::text) from project_gm_player_positions t) positions_md5,
 (select md5(jsonb_agg(t order by id)::text) from project_gm_matches t) matches_md5,
 (select jsonb_agg(t order by tier) from project_gm_competition_foundation_v1 t) competition_foundation,
 (select count(*) from project_gm_source_identity_policies) source_policies,
 (select count(*) from project_gm_player_observations) observations,
 (select count(*) from project_gm_player_source_identities) identities,
 (select count(*) from project_gm_player_alias_evidence) aliases,
 (select count(*) from project_gm_player_fact_evidence) facts,
 (select count(*) from project_gm_player_membership_evidence) membership_evidence,
 (select count(*) from project_gm_player_position_evidence) position_evidence`)).rows[0];
 const hc=JSON.parse(await read('validation/migration-ledger-canonical.json'))[0];
 const dataDiffs=Object.entries(invariants).filter(([k,v])=>JSON.stringify(canonical(v))!==JSON.stringify(canonical(hc[k]))).map(([key,value])=>({key,local:value,hosted:hc[key]}));
 const dataRows=(await db.query(await read('validation/eng010/migration-data-signature.sql'))).rows;
 const hostedData=JSON.parse(await read('validation/migration-data-hosted.json'));
 const fullDataDiffs=dataRows.flatMap(r=>{const h=hostedData.find(x=>x.table_name===r.table_name);return JSON.stringify(canonical(r))===JSON.stringify(canonical(h))?[]:[{local:r,hosted:h}];});
 await write('validation/migration-data-local.json',dataRows);
 await write('validation/migration-data-differences.json',fullDataDiffs);
 const importRows=(await db.query("select 'project_gm_import_runs' table_name,to_jsonb(t) row from project_gm_import_runs t union all select 'project_gm_fixture_import_runs',to_jsonb(t) from project_gm_fixture_import_runs t")).rows;
 const hostImports=JSON.parse(await read('validation/migration-import-metadata-hosted.json'));
 const importDifferences=importRows.map(r=>({table:r.table_name,fields:Object.keys(r.row).filter(k=>JSON.stringify(r.row[k])!==JSON.stringify(hostImports.find(h=>h.table_name===r.table_name).row[k]))}));
 await write('validation/migration-import-metadata-local.json',importRows);
 await write('validation/migration-import-metadata-differences.json',importDifferences);
 const acceptedImportTables=importRows.filter(r=>importRows.filter(x=>x.table_name===r.table_name).length===1&&hostImports.filter(x=>x.table_name===r.table_name).length===1&&dataRows.find(x=>x.table_name===r.table_name)?.row_count===1&&hostedData.find(x=>x.table_name===r.table_name)?.row_count===1&&JSON.stringify(canonical(normalizeImportRecord(r.table_name,r.row)))===JSON.stringify(canonical(normalizeImportRecord(r.table_name,hostImports.find(h=>h.table_name===r.table_name).row)))).map(r=>r.table_name);
 const normalizedDataDiffs=fullDataDiffs.filter(d=>!acceptedImportTables.includes(d.local.table_name));
 const summary={applied,localVersion:(await db.query('select version() version')).rows[0].version,localSignature:hash(local),hostedSignature:hash(hosted),localObjects:local.length,hostedObjects:hosted.length,differences:diffs.length,diffCounts:Object.fromEntries([...new Set(diffs.map(d=>d.key.split(':')[0]))].map(k=>[k,diffs.filter(d=>d.key.startsWith(k+':')).length])),invariants,dataDiffs};
 await write('validation/migration-state-differences'+suffix+'.json',diffs);
 await write('validation/migration-state-summary'+suffix+'.json',{...summary,providerDefaults,comparedDataTables:dataRows.length,fullDataDiffs,logicalDiffs,acceptedImportTables,normalizedDataDiffs,normalizedLocalSignature:hash(local.map(normalizeSchemaRecord)),normalizedHostedSignature:hash(hosted.map(normalizeSchemaRecord)),hostedCorrectionApplied:hm.has('constraint:project_gm_player_positions.project_gm_player_positions_player_id_position_code_key')});
 console.log('FULL DATA DIFFERENCES '+JSON.stringify(fullDataDiffs));
 console.log(JSON.stringify(summary,null,2));
} catch(e){await write('validation/migration-state-failure.json',{applied,error:String(e.message)});throw e;}finally{await db.close();}
