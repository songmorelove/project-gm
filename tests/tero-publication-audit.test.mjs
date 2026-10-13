import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fingerprint} from '../application/ingestion.mjs';
import {loadTeroPublicationAuditExpectations,readTeroPublicationAudit,teroPublicationManifestHash,verifyTeroPublicationObservation} from '../validation/pipe03-tero-publication-audit.mjs';

const expected=loadTeroPublicationAuditExpectations();

// Synthetic database rows reconstructed from the reviewed local commands.
// These fixtures are not a live readback or evidence that publication occurred.
function observation(){
 const rows={events:[],revisions:[],reports:[],links:[],performances:[],players:structuredClone(expected.players)};
 for(const c of expected.commands){
  rows.events.push({id:c.event.id,edition_id:c.event.editionId,provider_namespace:c.event.providerNamespace,
   provider_event_key:c.event.providerEventKey,home_club_id:c.event.homeClubId,away_club_id:c.event.awayClubId,
   review_reference:c.event.reviewReference,evidence_sha256:c.event.evidenceSha256,published:true});
  rows.revisions.push({event_id:c.event.id,revision:c.eventRevision,published:true,local_date:c.facts.localDate,
   kickoff_at:c.facts.kickoffAt,venue_name:c.facts.venueName,status:c.facts.status,home_score:c.facts.homeScore,
   away_score:c.facts.awayScore,content_sha256:c.eventHash});
  rows.reports.push({source_reference:c.sourceReference,revision:c.reportRevision,published:true,
   reader_club_id:c.readerClubId,report_hash:c.reportHash,report:structuredClone(c.report)});
  rows.links.push({event_id:c.event.id,event_revision:c.eventRevision,source_reference:c.sourceReference,
   report_revision:c.reportRevision,review_reference:c.mapping.reviewReference});
  rows.performances.push(...c.performances.map(p=>({source_reference:c.sourceReference,revision:c.reportRevision,
   player_id:p.canonicalPlayerId,performance:structuredClone(p)})));
 }
 return rows;
}

function assertConflict(rows,issue,label=issue){
 const result=verifyTeroPublicationObservation(expected,rows);
 assert.equal(result.status,'CONFLICT',label);
 assert.equal(result.currentPublicationVerified,false,label);
 assert.ok(result.issues.includes(issue),`${label}: ${result.issues.join(', ')}`);
 assert.equal(result.databaseWrites,0,label);
 return result;
}

const tables={project_gm_competition_events:'events',project_gm_competition_event_revisions:'revisions',
 project_gm_public_match_revisions:'reports',project_gm_event_report_links:'links',
 project_gm_public_match_performances:'performances',project_gm_players:'players'};

function fakeClient(rows=observation(),failQuery){
 const calls=[];
 return {calls,async query(sql,params){
  calls.push({sql,params});
  if(failQuery)await failQuery(sql);
  if(sql==='BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'||sql==='ROLLBACK'||sql.startsWith('SET LOCAL '))return {rows:[]};
  const table=sql.match(/^SELECT\b[\s\S]*?\bFROM public\.(\w+)\b/)?.[1];
  assert.ok(table&&tables[table],`Unexpected database operation: ${sql}`);
  return {rows:structuredClone(rows[tables[table]])};
 }};
}

function assertReadOnlyCalls(calls){
 assert.equal(calls.filter(c=>/^BEGIN\b/.test(c.sql)).length,1);
 assert.equal(calls[0].sql,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 assert.equal(calls.at(-1).sql,'ROLLBACK');
 assert.equal(calls.filter(c=>c.sql==='ROLLBACK').length,1);
 assert.ok(calls.every(c=>/^(BEGIN|SET LOCAL|SELECT|ROLLBACK)\b/.test(c.sql)));
 assert.ok(calls.every(c=>! /\b(INSERT|UPDATE|DELETE|MERGE|TRUNCATE|GRANT|REVOKE|ALTER|CREATE|DROP|COMMIT|COPY|CALL|DO)\b/i.test(c.sql)));
 assert.ok(calls.every(c=>! /\b(auth|coaching|memberships|project_gm_matches)\b/i.test(c.sql)));
}

test('reviewed expectations verify four reports, 70 performances and 15 canonical players without mutation',()=>{
 const rows=observation(),before=fingerprint({expected,rows}),result=verifyTeroPublicationObservation(expected,rows);
 assert.equal(expected.manifestHash,teroPublicationManifestHash);
 assert.equal(teroPublicationManifestHash,'0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a');
 assert.deepEqual([expected.commands.length,rows.reports.length,rows.performances.length,expected.players.length],[4,4,70,15]);
 assert.equal(result.status,'EXISTING_PUBLICATION_VERIFIED');assert.deepEqual(result.issues,[]);
 assert.equal(result.historicalPayloadsMatch,true);assert.equal(result.currentPublicationVerified,true);
 assert.equal(result.mode,'SELECT_ONLY');assert.equal(result.databaseWrites,0);
 assert.equal(result.manifestHash,expected.manifestHash);assert.equal(result.rosterPacketHash,expected.packetHash);
 assert.equal(result.projectRef,expected.projectRef);assert.equal(result.events.length,4);
 assert.equal(result.events.reduce((total,event)=>total+event.performanceCount,0),70);
 assert.deepEqual(result.canonicalPlayers,expected.players);
 assert.equal(result.canonicalPlayersHash,fingerprint(expected.players));
 assert.equal(fingerprint({expected,rows}),before);
});

test('row ordering does not change the verified observation',()=>{
 const rows=observation();for(const values of Object.values(rows))values.reverse();
 assert.deepEqual(verifyTeroPublicationObservation(expected,rows),verifyTeroPublicationObservation(expected,observation()));
});

test('identity, payload, hash, reader scope, link and performance key drift fail closed',()=>{
 const cases=[
  ['provider key','EVENT_IDENTITY',r=>{r.events[0].provider_event_key='different';}],
  ['event lineage','EVENT_IDENTITY',r=>{r.events[0].evidence_sha256='0'.repeat(64);}],
  ['event payload with retained hash','EVENT_FACTS',r=>{r.revisions[0].home_score++;}],
  ['stored event hash','EVENT_FACTS',r=>{r.revisions[0].content_sha256='0'.repeat(64);}],
  ['report payload with retained hash','REPORT',r=>{r.reports[0].report.attendance++;}],
  ['stored report hash','REPORT',r=>{r.reports[0].report_hash='0'.repeat(64);}],
  ['self-consistent changed report','REPORT',r=>{r.reports[0].report.attendance++;r.reports[0].report_hash=fingerprint(r.reports[0].report);}],
  ['reader club','REPORT',r=>{r.reports[0].reader_club_id='OTHER_CLUB';}],
  ['link event','LINK',r=>{r.links[0].event_id='OTHER_EVENT';}],
  ['link source','LINK',r=>{r.links[0].source_reference='OTHER_REPORT';}],
  ['link event revision','LINK',r=>{r.links[0].event_revision++;}],
  ['link report revision','LINK',r=>{r.links[0].report_revision++;}],
  ['link review','LINK',r=>{r.links[0].review_reference='UNREVIEWED';}],
  ['performance payload','PERFORMANCES',r=>{r.performances[0].performance.goals++;}],
  ['database player key','PERFORMANCES',r=>{r.performances[0].player_id='OTHER_PLAYER';}],
  ['payload player key','PERFORMANCES',r=>{r.performances[0].performance.canonicalPlayerId='OTHER_PLAYER';}],
  ['payload fixture','PERFORMANCES',r=>{r.performances[0].performance.fixtureReference='OTHER_REPORT';}],
  ['payload revision','PERFORMANCES',r=>{r.performances[0].performance.revision++;}],
  ['database performance revision','PERFORMANCES',r=>{r.performances[0].revision++;}],
  ['missing performance payload','PERFORMANCES',r=>{r.performances[0].performance=null;}],
 ];
 for(const [label,issue,mutate] of cases){
  const rows=observation();mutate(rows);
  assert.equal(assertConflict(rows,`${expected.commands[0].event.id}:${issue}`,label).historicalPayloadsMatch,false,label);
 }
});

test('missing and duplicated rows in every observed table fail closed',()=>{
 const issues={events:'EVENT_IDENTITY',revisions:'EVENT_FACTS',reports:'REPORT',links:'LINK',performances:'PERFORMANCES',players:'CANONICAL_PLAYERS'};
 for(const [table,issue] of Object.entries(issues))for(const duplicate of [false,true]){
  const rows=observation();
  if(duplicate)rows[table].push(structuredClone(rows[table][0]));else rows[table].shift();
  assertConflict(rows,table==='players'?issue:`${expected.commands[0].event.id}:${issue}`,`${table}: ${duplicate?'duplicate':'missing'}`);
 }
 const collision=observation();collision.events.push({...collision.events[0],id:'OTHER_EVENT_WITH_SAME_PROVIDER_KEY'});
 assertConflict(collision,'EVENT_SCOPE','provider identity collision');
});

test('hidden roots and revisions reject current publication while preserving historical payload agreement',()=>{
 for(const [table,issue] of [['events','EVENT_NOT_CURRENT'],['revisions','EVENT_NOT_CURRENT'],['reports','REPORT_NOT_CURRENT']]){
  const rows=observation();rows[table][0].published=false;
  const result=assertConflict(rows,`${expected.commands[0].event.id}:${issue}`,`hidden ${table}`);
  assert.deepEqual(result.issues,[`${expected.commands[0].event.id}:${issue}`]);
  assert.equal(result.historicalPayloadsMatch,true);
 }
});

test('later draft, superseding published and simultaneously published revisions cannot verify as current',()=>{
 for(const [table,issue] of [['revisions','EVENT_NOT_CURRENT'],['reports','REPORT_NOT_CURRENT']]){
  for(const state of ['draft','superseded','both published']){
   const rows=observation(),original=rows[table][0];
   rows[table].push({...structuredClone(original),revision:original.revision+1,published:state!=='draft'});
   if(state==='superseded')original.published=false;
   const result=assertConflict(rows,`${expected.commands[0].event.id}:${issue}`,`${table}: ${state}`);
   assert.equal(result.historicalPayloadsMatch,true);
  }
 }
});

test('selected canonical name, full name, date of birth and identity must match exactly',()=>{
 for(const [field,value] of [['name','Changed name'],['full_name','Changed full name'],['date_of_birth','2000-01-01'],['date_of_birth',null],['id','OTHER_PLAYER']]){
  const rows=observation();rows.players[0][field]=value;
  assert.equal(assertConflict(rows,'CANONICAL_PLAYERS',field).historicalPayloadsMatch,false);
 }
});

test('reader scopes all six SELECTs with parameters in one timed read-only repeatable-read transaction',async()=>{
 const client=fakeClient(),result=await readTeroPublicationAudit(client,expected);
 assert.equal(result.status,'EXISTING_PUBLICATION_VERIFIED');assert.equal(result.databaseWrites,0);
 assert.match(result.observedAt,/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
 assertReadOnlyCalls(client.calls);
 assert.equal(client.calls.length,9);
 assert.match(client.calls[1].sql,/SET LOCAL statement_timeout='10s'/);
 assert.match(client.calls[1].sql,/SET LOCAL lock_timeout='3s'/);
 const selects=client.calls.filter(c=>c.sql.startsWith('SELECT'));
 assert.equal(selects.length,6);
 const ids=expected.commands.map(c=>c.event.id),refs=expected.commands.map(c=>c.sourceReference),first=expected.commands[0].event;
 assert.deepEqual(selects.map(c=>c.params),[
  [ids,first.providerNamespace,first.editionId,expected.commands.map(c=>c.event.providerEventKey)],
  [ids],[refs],[ids,refs],[refs],[expected.players.map(p=>p.id)],
 ]);
 for(const call of selects){
  assert.match(call.sql,/\bWHERE\b/);assert.match(call.sql,/ANY\(\$\d+::text\[\]\)/);
  for(const value of call.params.flat())assert.ok(!call.sql.includes(value),`Scope value interpolated into SQL: ${value}`);
 }
 assert.match(selects[0].sql,/id=ANY\(\$1::text\[\]\) OR \(provider_namespace=\$2 AND edition_id=\$3 AND provider_event_key=ANY\(\$4::text\[\]\)\)/);
 assert.match(selects[3].sql,/event_id=ANY\(\$1::text\[\]\) OR source_reference=ANY\(\$2::text\[\]\)/);
});

test('a conflicting readback rolls back without repair, replay or a second transaction',async()=>{
 const rows=observation();rows.reports[0].published=false;
 const client=fakeClient(rows),result=await readTeroPublicationAudit(client,expected);
 assert.equal(result.status,'CONFLICT');assert.equal(result.currentPublicationVerified,false);
 assert.equal(result.databaseWrites,0);assertReadOnlyCalls(client.calls);assert.equal(client.calls.length,9);
});

test('timeout setup and first or last SELECT failures propagate after rollback',async()=>{
 for(const [stage,callCount] of [['SET LOCAL',3],['FROM public.project_gm_competition_events',4],['FROM public.project_gm_players',9]]){
  const failure=Error(`injected failure: ${stage}`),client=fakeClient(observation(),sql=>{if(sql.includes(stage))throw failure;});
  await assert.rejects(()=>readTeroPublicationAudit(client,expected),error=>error===failure);
  assertReadOnlyCalls(client.calls);
  assert.equal(client.calls.length,callCount,stage);
 }
});

test('rollback failure cannot mask the original read failure',async()=>{
 const failure=Error('injected read failure'),client=fakeClient(observation(),sql=>{
  if(sql.startsWith('SELECT'))throw failure;
  if(sql==='ROLLBACK')throw Error('injected rollback failure');
 });
 await assert.rejects(()=>readTeroPublicationAudit(client,expected),error=>error===failure);
 assertReadOnlyCalls(client.calls);
});

test('CLI rejects commit and replay options before loading a database client',()=>{
 for(const arg of ['--commit','--replay']){
  const result=spawnSync(process.execPath,['validation/pipe03-tero-publication-audit.mjs',arg],{
   cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:10000,windowsHide:true,
  });
  assert.equal(result.error,undefined);assert.notEqual(result.status,0);
  assert.match(result.stderr,/NO_WRITE_OR_REPLAY_OPTIONS_SUPPORTED/);
  assert.doesNotMatch(result.stderr,/LOCAL_PASSWORD_REQUIRED|AUDIT_FAILED/);
 }
});
