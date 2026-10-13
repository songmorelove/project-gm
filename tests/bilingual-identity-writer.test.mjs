import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadIdentityPublicationEvidence} from '../validation/pipe03-identity-publication-evidence.mjs';
import {prepareBilingualIdentityPublication} from '../application/bilingual-identity-publication.mjs';
import {publishBilingualIdentityBatch} from '../application/bilingual-identity-writer.server.mjs';
import {projectPostMatch} from '../application/post-match-revisions.mjs';
const evidence=loadIdentityPublicationEvidence(),plan=prepareBilingualIdentityPublication(evidence);
const tables={project_gm_source_records:'sources',project_gm_source_identity_policies:'policies',project_gm_players:'players',project_gm_player_observations:'observations',project_gm_player_fact_evidence:'facts',project_gm_public_match_performances:'performances'};
function fixture({published=false,partial=false,failAt=0,loseCommit=false,collision=false,alias=false,stale=false,linked=false}={}){
 const calls=[];let inserted=0;
 let stored=Object.fromEntries(Object.keys(plan.rows).map(k=>[k,published?structuredClone(plan.rows[k]):[]]));
 if(partial)stored.sources=structuredClone(plan.rows.sources);
 const client={async query(sql,args){
  calls.push(sql);
  if(sql.startsWith('SELECT EXISTS'))return {rows:[{linked}]};
  if(sql.startsWith('SELECT (SELECT'))return {rows:[{...stored,reports:[{report_hash:plan.receipt.reportHash}]}]};
  if(sql.startsWith('SELECT id,name'))return {rows:Array.from({length:38},(_,i)=>({id:'PLY_'+String(i+1).padStart(6,'0'),name:'baseline-'+i,full_name:'baseline-'+i,date_of_birth:collision&&i===0?evidence.manifest.proposed[0].dateOfBirth:null}))};
  if(sql.startsWith('SELECT player_id,alias'))return {rows:alias?[{player_id:'PLY_000001',alias:evidence.manifest.proposed[0].localName}]:[]};
  if(sql.startsWith('SELECT id FROM'))return {rows:[{id:'SRC_PIPE03_MATCH35'}]};
  if(sql.startsWith('SELECT source_reference'))return {rows:[{source_reference:plan.receipt.sourceReference,revision:stale?2:1,reader_club_id:plan.readerClubId,report_hash:plan.receipt.reportHash,report:evidence.report,review_reference:'initial'}]};
  if(sql.startsWith('SELECT player_id,performance'))return {rows:projectPostMatch({[plan.receipt.sourceReference]:{report:evidence.report,hash:plan.receipt.reportHash,revision:1}},evidence.existingBindings).appearances.filter(p=>p.canonicalPlayerId).map(performance=>({player_id:performance.canonicalPlayerId,performance}))};
  if(sql.startsWith('INSERT INTO')){const table=sql.match(/public\.(\w+)\(/)[1];stored[tables[table]]=JSON.parse(args[0]);if(++inserted===failAt)throw Error('INJECTED');}
  if(sql==='ROLLBACK')stored=Object.fromEntries(Object.keys(plan.rows).map(k=>[k,[]]));
  if(sql==='COMMIT'&&loseCommit)throw Error('ACK_LOST');
  return {rows:[]};
 }};
 return {client,calls,getStored:()=>stored};
}
test('writer defaults to rollback, uses six bounded inserts and never updates existing data',async()=>{
 const f=fixture(),result=await publishBilingualIdentityBatch(f.client,evidence);
 assert.equal(result.status,'DRY_RUN');assert.equal(f.calls.filter(s=>s.startsWith('INSERT')).length,6);assert.equal(f.calls.at(-1),'ROLLBACK');assert.ok(!f.calls.some(s=>/^(UPDATE|DELETE)/.test(s)));
});

test('linked report cannot receive legacy identity enrichment; completed replay remains safe',async()=>{
 for(const linked of [true,null]){const f=fixture({linked});await assert.rejects(publishBilingualIdentityBatch(f.client,evidence),/LINKED_EVENT|INVALID_EVENT_LINK_STATE/);assert.ok(!f.calls.some(s=>s.startsWith('INSERT')));}
 const f=fixture({published:true,linked:true});assert.equal((await publishBilingualIdentityBatch(f.client,evidence)).status,'NO_CHANGE');
});
test('complete replay does no writes; partial import is blocked',async()=>{
 const full=fixture({published:true});assert.equal((await publishBilingualIdentityBatch(full.client,evidence,{dryRun:false})).status,'NO_CHANGE');assert.ok(!full.calls.some(s=>s.startsWith('INSERT')));
 const partial=fixture({partial:true});await assert.rejects(publishBilingualIdentityBatch(partial.client,evidence),/PARTIAL_REVIEW_REQUIRED/);assert.equal(partial.calls.at(-1),'ROLLBACK');
});
test('fresh inventory collisions, aliases and stale reports block before insertion',async()=>{
 for(const options of [{collision:true},{alias:true},{stale:true}]){const f=fixture(options);await assert.rejects(publishBilingualIdentityBatch(f.client,evidence));assert.ok(!f.calls.some(s=>s.startsWith('INSERT')));assert.equal(f.calls.at(-1),'ROLLBACK');}
});
test('each failed insertion rolls back; unknown commit returns exact receipt without retry',async()=>{
 for(let failAt=1;failAt<=6;failAt++){const f=fixture({failAt});await assert.rejects(publishBilingualIdentityBatch(f.client,evidence),/INJECTED/);assert.equal(f.calls.at(-1),'ROLLBACK');}
 const f=fixture({loseCommit:true});await assert.rejects(publishBilingualIdentityBatch(f.client,evidence,{dryRun:false}),e=>{assert.equal(e.code,'IDENTITY_BATCH_COMMIT_UNKNOWN');assert.deepEqual(e.receipt,plan.receipt);return true;});assert.equal(f.calls.at(-1),'COMMIT');assert.equal(f.calls.filter(s=>s==='COMMIT').length,1);
});
test('invalid commit mode or evidence fails before opening a transaction',async()=>{
 const f=fixture();await assert.rejects(publishBilingualIdentityBatch(f.client,evidence,{dryRun:null}),/EXPLICIT_BOOLEAN/);assert.deepEqual(f.calls,[]);
 const changed=structuredClone(evidence);changed.manifest.proposed.pop();await assert.rejects(publishBilingualIdentityBatch(f.client,changed));assert.deepEqual(f.calls,[]);
});
