// Validation-only, rollback-only vertical slice: 37 proposed identities and
// their performances. This script intentionally has NO commit mode.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Client} from 'pg';
import {reviewBilingualMatch} from '../application/bilingual-match-review.mjs';
import {reviewPlayerObservations} from '../application/player-identity-review.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
import {enrichPublicMatch} from '../application/public-match-enrichment-writer.server.mjs';
import {fingerprint} from '../application/ingestion.mjs';
import {projectPostMatch} from '../application/post-match-revisions.mjs';
import {validateBilingualIdentityDelta} from '../application/bilingual-identity-delta.mjs';

const root=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const load=p=>JSON.parse(readFileSync(new URL(p,root)));
const report=load('round4-card-1/report.json'),english=load('round4-card-1/identity-observations.json'),local=load('round4-card-1/identity-observations-th.json');
for(const doc of [english,local])assert.equal(createHash('sha256').update(readFileSync(new URL('round4-card-1/'+doc.document,root))).digest('hex'),doc.sha256);
const reviewed=reviewBilingualMatch({report,english,local,rosters:{home:load('pattaya-players.json'),away:load('phrae-players.json')}});
assert.equal(reviewed.status,'BILINGUAL_CORROBORATED_NOT_CANONICAL');
const manifest=load('round4-card-1/reviewed-identity-delta.json');
assert.deepEqual(validateBilingualIdentityDelta(manifest,reviewed,match35Identities,fingerprint(report)),[]);
const delta=manifest.proposed;
assert.equal(delta.length,37);
const password=process.env.PIPE03_DATABASE_PASSWORD;
if(!password)throw Error('LOCAL_PASSWORD_REQUIRED');
const config={host:'aws-0-ap-southeast-1.pooler.supabase.com',port:5432,user:'postgres.fkfzuvuiqlvioamcnyqe',database:'postgres',password,ssl:{rejectUnauthorized:true,ca:readFileSync(new URL('./supabase-prod-ca-2021.crt',import.meta.url),'utf8')},connectionTimeoutMillis:10000};
const writer=new Client(config),observer=new Client(config),source=reviewed.sourceReference,sourceId='SRC_PIPE03_MATCH35_TH_REVIEW';
const baselineSql=`SELECT
 (SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM public.project_gm_players p) players,
 (SELECT count(*)::int FROM public.project_gm_player_observations) observations,
 (SELECT count(*)::int FROM public.project_gm_player_fact_evidence) facts,
 (SELECT count(*)::int FROM public.project_gm_source_records) sources,
 (SELECT count(*)::int FROM public.project_gm_source_identity_policies) policies,
 (SELECT jsonb_agg(to_jsonb(p) ORDER BY player_id) FROM public.project_gm_public_match_performances p WHERE source_reference=$1) performances`;
let began=false;
try{
 await writer.connect();await observer.connect();
 const before=(await observer.query(baselineSql,[source])).rows[0];
 assert.equal(before.players.length,38);assert.equal(before.performances.length,8);
 await writer.query('BEGIN');began=true;
 await writer.query("SET LOCAL statement_timeout='10s'");await writer.query("SET LOCAL lock_timeout='5s'");
 await writer.query('LOCK TABLE public.project_gm_public_match_revisions IN SHARE ROW EXCLUSIVE MODE');
 await writer.query('LOCK TABLE public.project_gm_players IN SHARE ROW EXCLUSIVE MODE');
 const inventory=(await writer.query('SELECT id,name,full_name,date_of_birth::text FROM public.project_gm_players ORDER BY id')).rows;
 assert.equal(inventory.length,38);
 const aliases=(await writer.query('SELECT player_id,alias FROM public.project_gm_player_aliases')).rows;
 const norm=s=>String(s??'').normalize('NFKC').trim().toUpperCase();
 for(const r of delta){
  assert.ok(!inventory.some(p=>p.id===r.proposedPlayerId||p.date_of_birth===r.dateOfBirth||[p.name,p.full_name].some(n=>[r.reportedName,r.localName].some(v=>norm(n)===norm(v)))),'Canonical inventory collision');
  assert.ok(!aliases.some(a=>[r.reportedName,r.localName].some(n=>norm(a.alias)===norm(n))),'Existing alias collision');
 }
 const collisions=reviewPlayerObservations({rows:delta.map(r=>[r.side,r.shirtNumber,r.reportedName,r.dateOfBirth,r.englishPage])},[]).filter(r=>r.batchConflicts.length);
 assert.deepEqual(collisions.map(r=>[r.side,r.shirtNumber]),[['home',1],['away',5]]);
 assert.ok(collisions.every(r=>r.batchConflicts.length===1&&!r.batchConflicts[0].sameName));
 // Shared DOB reviewed in both language PDFs: two distinct names, clubs and
 // selections. Do not use DOB as a global unique identity key.
 const state=(await writer.query('SELECT revision,report_hash FROM public.project_gm_public_match_revisions WHERE source_reference=$1 AND published FOR UPDATE',[source])).rows;
 assert.equal(state.length,1);assert.equal(state[0].report_hash,fingerprint(report));
 assert.equal((await writer.query('SELECT id FROM public.project_gm_source_records WHERE id=$1',['SRC_PIPE03_MATCH35'])).rows.length,1);
 await writer.query('INSERT INTO public.project_gm_source_records(id,source_name,source_url,data_category,retrieved_at) VALUES($1,$2,$3,$4,$5)',[sourceId,'Thai League match 35 bilingual identity review',local.documentUrl,'PublicFact','2026-09-29T00:00:00Z']);
 await writer.query('INSERT INTO public.project_gm_source_identity_policies(id,namespace,rights,reference) VALUES($1,$2,$3,$4)',[sourceId,'thaileague:2026-27:226:35:bilingual-review','OfficialApproved','Validation rollback rehearsal only; two official language documents and season roster corroborated; no redistribution license asserted']);
 for(const r of delta){
  await writer.query('INSERT INTO public.project_gm_players(id,name,full_name,date_of_birth,last_updated_at) VALUES($1,$2,$2,$3,current_timestamp)',[r.proposedPlayerId,r.reportedName,r.dateOfBirth]);
  for(const [language,doc,name,src] of [['EN',english,r.reportedName,'SRC_PIPE03_MATCH35'],['TH',local,r.localName,sourceId]]){
   const observationId='OBS_PIPE03_BILINGUAL_'+language+'_'+r.proposedPlayerId;
   await writer.query('INSERT INTO public.project_gm_player_observations(id,source_id,source_player_id,reference,observed_at,player_id,state,review_basis,review_reference,observed_name) VALUES($1,$2,null,$3,$4,$5,$6,$7,$8,$9)',[observationId,src,'match35:'+r.side+':'+r.shirtNumber,'2026-09-29T00:00:00Z',r.proposedPlayerId,'Verified','IndependentEvidence','ROLLBACK ONLY: bilingual document review; sha256 '+doc.sha256+'; docs/PIPE03_IDENTITY_IMPORT.md',name]);
   // Preserve local spelling as observation, not a competing canonical name.
   if(language==='EN')for(const [field,value] of [['officialName',r.reportedName],['dob',r.dateOfBirth]])await writer.query('INSERT INTO public.project_gm_player_fact_evidence(id,player_id,observation_id,field,value,state) VALUES($1,$2,$3,$4,$5::jsonb,$6)',['FACT_PIPE03_BILINGUAL_'+field+'_'+r.proposedPlayerId,r.proposedPlayerId,observationId,field,JSON.stringify(value),'Verified']);
  }
 }
 const bindings=[...match35Identities,...delta.map(r=>({fixtureReference:source,side:r.side,shirtNumber:r.shirtNumber,canonicalPlayerId:r.proposedPlayerId,reportedName:r.reportedName,club:report[r.side],reviewReference:'PIPE03_BILINGUAL_REHEARSAL_ONLY',evidenceSha256:english.sha256}))];
 const nested={query(sql,args){
  if(sql==='BEGIN')return writer.query('SAVEPOINT bilingual_enrichment');
  if(sql==='COMMIT')return writer.query('RELEASE SAVEPOINT bilingual_enrichment');
  if(sql==='ROLLBACK')return writer.query('ROLLBACK TO SAVEPOINT bilingual_enrichment');
  return writer.query(sql,args);
 }};
 const input={sourceReference:source,expectedRevision:state[0].revision,expectedHash:state[0].report_hash,readerClubId:'CLB_POLICE_TERO',bindings,reviewReference:'BILINGUAL_REHEARSAL_ONLY'};
 assert.deepEqual(await enrichPublicMatch(nested,input,{dryRun:false}),{status:'ENRICHED',revision:state[0].revision,inserted:37});
 assert.equal((await enrichPublicMatch(nested,input)).status,'NO_CHANGE');
 const inside=(await writer.query(baselineSql,[source])).rows[0];
 assert.equal(inside.players.length,75);assert.equal(inside.performances.length,45);
 const projected=projectPostMatch({[source]:{report,hash:state[0].report_hash,revision:state[0].revision}},bindings).appearances;
 const withoutReview=p=>{const facts={...p};delete facts.identityReview;return facts;};
 for(const p of inside.performances){
  const expected=projected.find(r=>r.canonicalPlayerId===p.player_id);
  assert.ok(expected);assert.deepEqual(withoutReview(p.performance),withoutReview(expected));
 }
 assert.equal(new Set(inside.performances.map(p=>p.performance.matchLocalReference)).size,45);
 assert.equal(inside.performances.filter(p=>p.performance.starter).length,22);
 assert.equal(inside.performances.reduce((sum,p)=>sum+p.performance.goals,0),3);
 assert.deepEqual(inside.performances.filter(p=>before.performances.some(b=>b.player_id===p.player_id)),before.performances);
 assert.equal(inside.observations-before.observations,74);assert.equal(inside.facts-before.facts,74);
 assert.equal(inside.sources-before.sources,1);assert.equal(inside.policies-before.policies,1);
 assert.deepEqual(inside.players.filter(p=>before.players.some(b=>b.id===p.id)),before.players);
 assert.deepEqual((await observer.query(baselineSql,[source])).rows[0],before);
 await writer.query('ROLLBACK');began=false;
 assert.deepEqual((await observer.query(baselineSql,[source])).rows[0],before);
 console.log(JSON.stringify({status:'ROLLBACK_REHEARSAL_PASSED',proposedPlayers:37,proposedObservations:74,proposedFacts:74,proposedPerformances:37,insideTransactionPlayers:75,insideTransactionPerformances:45,retainedPlayers:38,retainedPerformances:8,baselineUnchanged:true,committed:false},null,2));
}finally{
 if(began)await writer.query('ROLLBACK').catch(()=>{});
 await Promise.allSettled([writer.end(),observer.end()]);
}
