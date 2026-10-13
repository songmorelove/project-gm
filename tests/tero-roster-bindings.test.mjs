import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';
import {resolveReviewedRosterIdentity} from '../application/reviewed-roster-registry.mjs';
import {createRosterIdentityReader} from '../application/roster-identity-reader.mjs';
import {squad,squadSeason} from '../app/squad-data.ts';
import {loadTeroRosterBindingEvidence,prepareTeroRosterBindings} from '../scripts/prepare-tero-roster-bindings.mjs';
import {previewReviewedRosterRegistry} from '../scripts/preview-reviewed-roster-registry.mjs';
import {preparePublishedRosterArtifact} from '../scripts/prepare-published-roster-artifact.mjs';

const evidence=loadTeroRosterBindingEvidence();
const read=file=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+file,import.meta.url),'utf8'));
// Exact reviewed rows, not a mapping inferred from names or shirt numbers.
const approved=[
 [1,2,'PLY_000011','2005-09-07'],[5,6,'PLY_000017','2003-02-17'],[7,8,'PLY_000018','2000-12-26'],
 [9,10,'PLY_000023','2004-05-27'],[10,11,'PLY_000024','1992-04-03'],[12,14,'PLY_000030','2007-11-02'],
 [14,16,'PLY_000019','2005-04-14'],[15,17,'PLY_000010','2003-02-24'],[16,18,'PLY_000001','1999-09-06'],
 [17,19,'PLY_000025','2005-11-03'],[19,21,'PLY_000012','2006-04-09'],[21,23,'PLY_000004','2003-01-19'],
 [24,27,'PLY_000014','2004-04-03'],[27,47,'PLY_000022','2002-03-10'],[32,99,'PLY_000003','2006-10-17'],
];

test('the pinned review exposes only the exact 15 existing identities and leaves 18 rows unresolved',()=>{
 const before=fingerprint(evidence),result=prepareTeroRosterBindings(evidence);
 assert.equal(result.status,'REVIEWED_SNAPSHOT_BINDINGS');
 assert.deepEqual([result.summary.observations,result.summary.linked,result.summary.unresolved,result.summary.databaseWrites],[33,15,18,0]);
 assert.equal(result.summary.existingPublicationObservedAt,evidence.publication.observedAt);
 assert.equal(result.summary.registryHash,fingerprint(result.records));
 assert.deepEqual(result.records.map(r=>[Number(r.observation.rowKey.split('-row-')[1]),r.observation.shirtNumber,r.canonicalPlayerId,r.dateOfBirth]),approved);
 const unresolved=[];
 for(const row of evidence.packet.rows){
  const record=resolveReviewedRosterIdentity(result.records,evidence.packet.scope,row.observation);
  const expected=approved.find(([index])=>row.observation.rowKey===`tl226-club94-row-${index}`);
  assert.equal(record?.canonicalPlayerId??null,expected?.[2]??null);
  assert.equal(record?.dateOfBirth??null,expected?.[3]??null);
  if(!record)unresolved.push(row.observation.shirtNumber);
 }
 assert.deepEqual(unresolved,[1,3,4,5,7,9,13,15,20,22,24,25,30,31,55,66,70,77]);
 assert.equal(fingerprint(evidence),before);
 assert.equal(evidence.packet.summary.approvedBindings,0);
 assert.deepEqual(evidence.packet.canonicalBindings,[]);
 assert.equal(evidence.packet.canPublish,false);assert.equal(evidence.packet.canImport,false);
});

test('new binding proof pins its separate review and readback without fabricating a publication receipt',()=>{
 const {records}=prepareTeroRosterBindings(evidence);
 for(const record of records){
  assert.equal(record.status,'REVIEWED_SNAPSHOT_EXISTING_PUBLICATION');
  assert.equal(record.rosterReviewHash,fingerprint(evidence.review));
  assert.equal(record.publicationVerificationHash,fingerprint(evidence.publication));
  assert.equal(record.existingPublicationManifestHash,'0d4aae1a5c8ed3e89bdca65a23cc1baf88ecebcf8e4f92767e3d29063c4d350a');
  assert.equal(record.reviewReference,'TERO_ROSTER_EXACT_ROWS_20261009');
  assert.equal(Object.hasOwn(record,'publicationReceiptDigest'),false);
  const row=evidence.packet.rows.find(r=>r.observation.rowKey===record.observation.rowKey);
  const decision=evidence.review.entries.find(r=>r.rowKey===record.observation.rowKey);
  assert.equal(record.evidenceSha256,fingerprint({row,decision,publicationVerificationHash:fingerprint(evidence.publication)}));
 }
 assert.equal(evidence.publication.mode,'SELECT_ONLY');assert.equal(evidence.publication.databaseWrites,0);
});

test('packet pins reject altered scope, rows and absent selection evidence',()=>{
 for(const mutate of [
  e=>e.packet.scope.season='2025/26',e=>e.packet.scope.providerClubId=77,e=>e.packet.scope.snapshotVersion='roster-new',
  e=>e.packet.scope.snapshotHash='0'.repeat(64),e=>e.packet.rows.reverse(),
  e=>e.packet.rows[1].observation.rowKey='tl226-club94-row-0',e=>e.packet.rows[1].observation.name='RATTANAI SONGSANGCHAN',
  e=>e.packet.rows[1].selections=[],e=>e.packet.rows[1].candidate=null,
 ]){
  const changed=structuredClone(evidence);mutate(changed);
  assert.throws(()=>prepareTeroRosterBindings(changed),/TERO_PACKET_DRIFT/);
 }
});

test('review pins reject changed identity, DOB, scope, duplicates and attempts to approve unresolved rows',()=>{
 for(const mutate of [
  e=>e.review.status='REVIEW_REQUIRED',e=>e.review.scope.club='Phrae United',e=>e.review.rosterPacketHash='0'.repeat(64),
  e=>e.review.entries[0].canonicalPlayerId='PLY_000002',e=>e.review.entries[0].dateOfBirth='2000-01-01',
  e=>e.review.entries[0].canonicalReferenceHash='0'.repeat(64),e=>e.review.entries[0].priorMatchDecisionHash='0'.repeat(64),
  e=>e.review.entries[0].observationHash='0'.repeat(64),e=>e.review.entries[0].rowKey='tl226-club94-row-0',
  e=>e.review.entries.push(structuredClone(e.review.entries[0])),e=>e.review.entries=[],
  e=>e.review.retainedDifferences=[],e=>e.review.localSpellingReview.baselineAlias='สุริยา มหาสาร',
 ]){
  const changed=structuredClone(evidence);mutate(changed);
  assert.throws(()=>prepareTeroRosterBindings(changed),/TERO_ROW_REVIEW_DRIFT/);
 }
});

test('publication pins reject wrong target, missing or changed payloads and unverifiable current publication',()=>{
 for(const mutate of [
  e=>e.publication.projectRef='another-project',e=>e.publication.manifestHash='0'.repeat(64),
  e=>e.publication.status='COMMITTED_VALIDATION',e=>e.publication.currentPublicationVerified=false,
  e=>e.publication.historicalPayloadsMatch=false,e=>e.publication.mode='REPLAY',e=>e.publication.databaseWrites=1,
  e=>e.publication.issues.push('REPORT_NOT_CURRENT'),e=>e.publication.events.pop(),
  e=>e.publication.events[0].canonicalPlayerIds=[],e=>e.publication.events[0].reportHash='0'.repeat(64),
  e=>e.publication.canonicalPlayers[0].date_of_birth='2000-01-01',e=>e.publication.canonicalPlayers=[],
 ]){
  const changed=structuredClone(evidence);mutate(changed);
  assert.throws(()=>prepareTeroRosterBindings(changed),/TERO_PUBLICATION_READBACK_DRIFT/);
 }
});

test('recomputed caller hashes cannot authorize changed packet, review or publication evidence',()=>{
 const packet=structuredClone(evidence),row=packet.packet.rows[1];
 row.observation.name='Changed source name';row.observationHash=fingerprint({observation:row.observation,localName:row.localName});
 packet.packet.evidenceHash=fingerprint({scope:packet.packet.scope,sourceHashes:packet.packet.sourceHashes,rows:packet.packet.rows});
 packet.review.rosterPacketHash=packet.packet.evidenceHash;packet.publication.rosterPacketHash=packet.packet.evidenceHash;
 assert.throws(()=>prepareTeroRosterBindings(packet),/TERO_PACKET_DRIFT/);
 const review=structuredClone(evidence);
 review.review.entries[0].canonicalPlayerId='PLY_000002';review.rosterReviewHash=fingerprint(review.review);
 assert.throws(()=>prepareTeroRosterBindings(review),/TERO_ROW_REVIEW_DRIFT/);
 const publication=structuredClone(evidence);
 publication.publication.canonicalPlayers[0].date_of_birth='2000-01-01';
 publication.publication.canonicalPlayersHash=fingerprint(publication.publication.canonicalPlayers);
 publication.publicationVerificationHash=fingerprint(publication.publication);
 assert.throws(()=>prepareTeroRosterBindings(publication),/TERO_PUBLICATION_READBACK_DRIFT/);
 for(const key of ['packet','review','publication']){
  for(const value of [null,undefined,{}])assert.throws(()=>prepareTeroRosterBindings({...evidence,[key]:value}));
 }
});

test('the baseline 30, Suriya spelling and three dated shirt differences remain unchanged',()=>{
 const before=fingerprint({squadSeason,squad});
 assert.equal(squad.length,30);
 assert.equal(before,'c4274f01ce7255d4bfe5f008ee8b9412cc90bda88d5f0ae1a685e8a39600f896');
 const {records}=prepareTeroRosterBindings(evidence);
 assert.deepEqual(evidence.review.retainedDifferences,[
  {canonicalPlayerId:'PLY_000011',baselineShirt:58,observedShirt:2},
  {canonicalPlayerId:'PLY_000030',baselineShirt:40,observedShirt:14},
  {canonicalPlayerId:'PLY_000025',baselineShirt:69,observedShirt:19},
 ]);
 for(const difference of evidence.review.retainedDifferences){
  assert.equal(squad.find(p=>p.id===difference.canonicalPlayerId).shirtNumber,difference.baselineShirt);
  assert.equal(records.find(r=>r.canonicalPlayerId===difference.canonicalPlayerId).observation.shirtNumber,difference.observedShirt);
 }
 assert.deepEqual(squad.find(p=>p.id==='PLY_000003').aliases,['สุริยา มหาศาล']);
 assert.equal(evidence.packet.rows.find(r=>r.observation.shirtNumber===99).localName,'สุริยา มหาสาร');
 assert.equal(evidence.review.localSpellingReview.baselineAlias,'สุริยา มหาศาล');
 assert.equal(evidence.review.localSpellingReview.observedLocalName,'สุริยา มหาสาร');
 assert.equal(fingerprint({squadSeason,squad}),before);
 assert.equal(read('next-existing-player-decisions.json').status,'REVIEWED_FOR_ROLLBACK_REHEARSAL_ONLY');
});

test('the new reader rejects altered snapshots and exact observations without a fallback',()=>{
 const {records}=prepareTeroRosterBindings(evidence),scope=records[0].scope;
 for(const mutate of [d=>d.rows.reverse(),d=>d.observedOn='2026-10-09',d=>d.rows[1][0]=58,d=>d.sourceIdentifiers.tournament='174']){
  const dataset=read('next-tero-roster-observation.json');
  const reader=createRosterIdentityReader({dataset,expectedDataset:structuredClone(dataset),scope,records});
  mutate(dataset);assert.equal(reader.resolve(scope.club,records[0].observation),null);
 }
 const dataset=read('next-tero-roster-observation.json'),reader=createRosterIdentityReader({dataset,expectedDataset:structuredClone(dataset),scope,records});
 assert.equal(reader.resolve('Phrae United',records[0].observation),null);
 for(const [field,value] of Object.entries({rowKey:'tl226-club94-row-0',shirtNumber:58,name:'changed',position:'MF',country:'Other'}))assert.equal(reader.resolve(scope.club,{...records[0].observation,[field]:value}),null);
 assert.equal(reader.resolve(scope.club,evidence.packet.rows[0].observation),null);
});

test('the expanded artifact preserves the original 45 records and adds only the 15 reviewed rows',()=>{
 const legacy=previewReviewedRosterRegistry(),before=fingerprint(legacy.registry),artifact=preparePublishedRosterArtifact();
 const oldRecords=artifact.snapshots.filter(s=>s.scope.providerClubId!==94).flatMap(s=>s.records);
 assert.deepEqual(oldRecords,legacy.registry);assert.equal(fingerprint(oldRecords),before);
 assert.equal(oldRecords.length,45);assert.ok(oldRecords.every(r=>r.status==='COMMITTED_VALIDATION'));
 assert.equal(artifact.snapshots.find(s=>s.scope.providerClubId===94).records.length,15);
 assert.equal(artifact.snapshots.reduce((count,s)=>count+s.records.length,0),60);
});
