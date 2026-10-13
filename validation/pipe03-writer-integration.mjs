// Opt-in validation database rehearsal. No publication is committed.
// Supply PIPE03_DATABASE_URL securely; never pass credentials as CLI arguments.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publishPublicMatch,reconcilePublicMatchCommit} from '../application/public-match-writer.server.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
import {enrichPublicMatch,reconcilePublicMatchEnrichment} from '../application/public-match-enrichment-writer.server.mjs';
import {fingerprint} from '../application/ingestion.mjs';

// Separate password input avoids requiring the user to URL-encode symbols.
const localPassword=process.env.PIPE03_DATABASE_PASSWORD;
const raw=process.env.PIPE03_DATABASE_URL || (localPassword
 ? `postgresql://postgres.fkfzuvuiqlvioamcnyqe:${encodeURIComponent(localPassword)}@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`
 : undefined);
if(!raw){console.log('SKIPPED: PIPE03_DATABASE_URL is not configured. No database tests ran.');process.exit(0);}
const url=new URL(raw),ref='fkfzuvuiqlvioamcnyqe';
const direct=url.hostname===`db.${ref}.supabase.co`;
const pooler=url.hostname.endsWith('.pooler.supabase.com')&&decodeURIComponent(url.username)===`postgres.${ref}`;
assert.ok(['postgres:','postgresql:'].includes(url.protocol)&&(direct||pooler),'Only the approved validation project is allowed');
assert.ok(!url.searchParams.has('sslmode')||url.searchParams.get('sslmode')==='verify-full','Do not weaken TLS verification');
const {Client}=await import('pg');
const ca=readFileSync(new URL('./supabase-prod-ca-2021.crt',import.meta.url),'utf8');
const connections=[];
async function connect(){
 const c=new Client({host:url.hostname,port:Number(url.port||5432),user:decodeURIComponent(url.username),database:decodeURIComponent(url.pathname.slice(1)),password:process.env.PIPE03_DATABASE_URL?decodeURIComponent(url.password):localPassword,ssl:{rejectUnauthorized:true,ca},connectionTimeoutMillis:10000});
 connections.push(c);await c.connect();return c;
}
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
const source=JSON.stringify(['thaileague',report.season,report.tournament,report.sourceMatchNumber]);
const baselineSql='SELECT revision,report_hash,published FROM public.project_gm_public_match_revisions WHERE source_reference=$1 ORDER BY revision';
try{
 const observer=await connect();
 const before=(await observer.query(baselineSql,[source])).rows;
 const current=before.filter(r=>r.published);
 assert.equal(current.length,1,'The reviewed pilot must already be published');
 const revision=current[0].revision;
 const base={report,bindings:match35Identities,expectedRevision:revision,readerClubId:'CLB_POLICE_TERO',reviewReference:'INTEGRATION_ROLLBACK_ONLY'};
 const a=await connect(),b=await connect();
 assert.equal((await publishPublicMatch(a,base)).status,'NO_CHANGE');
 const correction={...base,report:{...report,venue:'SYNTHETIC ROLLBACK ONLY'}};
 const results=await Promise.all([publishPublicMatch(a,correction),publishPublicMatch(b,correction)]);
 assert.ok(results.every(r=>r.status==='DRY_RUN'&&r.revision===revision+1&&r.performances===8));
 const stale=await publishPublicMatch(a,{...correction,expectedRevision:revision-1});
 assert.equal(stale.status,'CONFLICT');
 // Inject an application-side failure after SQL INSERTs have actually run.
 let inserts=0;
 const failing={async query(sql,args){const result=await a.query(sql,args);if(sql.startsWith('INSERT INTO public.project_gm_public_match_performances')&&++inserts===2)throw Error('INJECTED_INTEGRATION_FAILURE');return result;}};
 await assert.rejects(publishPublicMatch(failing,correction),/INJECTED_INTEGRATION_FAILURE/);
 assert.deepEqual((await observer.query(baselineSql,[source])).rows,before);
 const performances=await observer.query('SELECT revision,count(*)::int AS count FROM public.project_gm_public_match_performances WHERE source_reference=$1 GROUP BY revision ORDER BY revision',[source]);
 assert.equal(performances.rows.find(r=>r.revision===revision)?.count,8);
 assert.ok(!performances.rows.some(r=>r.revision>revision));
 assert.equal((await reconcilePublicMatchCommit(observer,{sourceReference:source,revision,reportHash:current[0].report_hash})).status,'COMMITTED');
 const enrichment={sourceReference:source,expectedRevision:revision,expectedHash:current[0].report_hash,readerClubId:base.readerClubId,bindings:match35Identities,reviewReference:'INTEGRATION_ROLLBACK_ONLY'};
 assert.equal((await enrichPublicMatch(a,enrichment)).status,'NO_CHANGE');
 // Real lock contention must fail promptly and leave the second connection
 // usable after its rollback, not wait indefinitely or publish without a lock.
 await a.query('BEGIN');
 try{
  await a.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
  await assert.rejects(enrichPublicMatch(b,enrichment),error=>error.code==='55P03');
 }finally{await a.query('ROLLBACK');}
 assert.equal((await b.query('SELECT 1 AS healthy')).rows[0].healthy,1);
 const detailSql='SELECT player_id,performance FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2 ORDER BY player_id';
 const baseline=(await observer.query(detailSql,[source,revision])).rows;
 assert.equal(baseline.length,8);
 // A savepoint adapter tests the real INSERT branch inside an outer transaction.
 // Four existing rows are hidden only inside this transaction; external readers
 // retain all eight. Even the adapter's COMMIT means RELEASE, never real COMMIT.
 await a.query('BEGIN');
 try{
  await a.query("SET LOCAL statement_timeout = '10s'");
  await a.query("SET LOCAL lock_timeout = '5s'");
  await a.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
  const removed=await a.query('DELETE FROM public.project_gm_public_match_performances WHERE source_reference=$1 AND revision=$2 AND player_id=ANY($3::text[])',[source,revision,baseline.slice(4).map(p=>p.player_id)]);
  assert.equal(removed.rowCount,4);
  assert.deepEqual((await observer.query(detailSql,[source,revision])).rows,baseline);
  const nested={query(sql,args){
   if(sql==='BEGIN')return a.query('SAVEPOINT enrichment_rehearsal');
   if(sql==='COMMIT')return a.query('RELEASE SAVEPOINT enrichment_rehearsal');
   if(sql==='ROLLBACK')return a.query('ROLLBACK TO SAVEPOINT enrichment_rehearsal');
   return a.query(sql,args);
  }};
  assert.equal((await enrichPublicMatch(nested,enrichment)).inserted,4);
  assert.equal((await a.query(detailSql,[source,revision])).rows.length,4);
  let enrichedInserts=0;
  const failEnrichment={async query(sql,args){const result=await nested.query(sql,args);if(sql.startsWith('INSERT')&&++enrichedInserts===2)throw Error('INJECTED_ENRICHMENT_FAILURE');return result;}};
  await assert.rejects(enrichPublicMatch(failEnrichment,enrichment,{dryRun:false}),/INJECTED_ENRICHMENT_FAILURE/);
  assert.equal((await a.query(detailSql,[source,revision])).rows.length,4);
  const filled=await enrichPublicMatch(nested,enrichment,{dryRun:false});
  assert.deepEqual(filled,{status:'ENRICHED',revision,inserted:4});
  assert.equal((await enrichPublicMatch(nested,enrichment)).status,'NO_CHANGE');
  const enriched=(await a.query(detailSql,[source,revision])).rows;
  assert.equal(enriched.length,8);
  const receipt={sourceReference:source,revision,reportHash:current[0].report_hash,performances:enriched.slice(4).map(p=>({playerId:p.player_id,hash:fingerprint(p.performance)}))};
  assert.equal((await reconcilePublicMatchEnrichment(a,receipt)).status,'COMMITTED');
  assert.deepEqual((await observer.query(detailSql,[source,revision])).rows,baseline);
 }finally{await a.query('ROLLBACK');}
 assert.deepEqual((await observer.query(detailSql,[source,revision])).rows,baseline);
 assert.deepEqual((await observer.query(baselineSql,[source])).rows,before);
 console.log('PASS: additive enrichment real INSERTs, bounded lock contention, savepoint rollback, injected failure, idempotent replay, row reconciliation and unchanged external baseline. Outer transaction rolled back.');
 console.log('PASS: replay, concurrent rollback rehearsals, stale rejection, injected failure rollback and retained-revision reconciliation. No writes committed.');
}finally{await Promise.allSettled(connections.map(c=>c.end()));}
