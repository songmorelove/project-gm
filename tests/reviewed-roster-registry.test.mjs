import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewedRosterRegistry,resolveReviewedRosterIdentity} from '../application/reviewed-roster-registry.mjs';
import {previewReviewedRosterRegistry} from '../scripts/preview-reviewed-roster-registry.mjs';
import {teamPlayerObservationReference} from '../application/team-player-observation.mjs';

function existingPublicationFixture(){
 const record=structuredClone(previewReviewedRosterRegistry().registry[0]);
 delete record.publicationReceiptDigest;
 return {...record,status:'REVIEWED_SNAPSHOT_EXISTING_PUBLICATION',rosterReviewHash:'1'.repeat(64),
  publicationVerificationHash:'2'.repeat(64),existingPublicationManifestHash:'3'.repeat(64)};
}

test('all 84 real profiles retain exact 45 linked / 39 unresolved parity',()=>{
 const {registry,observations,summary}=previewReviewedRosterRegistry();assert.equal(summary.consumerSwitched,false);
 assert.deepEqual([summary.observations,summary.linked,summary.unresolved],[84,45,39]);
 for(const {scope,player,legacyIdentity} of observations){
  const current=resolveReviewedRosterIdentity(registry,scope,player);
  assert.equal(current?.canonicalPlayerId,legacyIdentity?.canonicalPlayerId);
  assert.equal(current?.dateOfBirth,legacyIdentity?.dateOfBirth);
 }
});
test('snapshot, season, edition, provider club and namespace must all match',()=>{
 const {registry}=previewReviewedRosterRegistry(),r=registry[0];
 for(const [key,value] of Object.entries({snapshotVersion:'new-snapshot',snapshotHash:'0'.repeat(64),season:'2027/28',tournamentId:999,providerClubId:999,providerNamespace:'other',club:'OTHER'}))assert.equal(resolveReviewedRosterIdentity(registry,{...r.scope,[key]:value},r.observation),null);
});
test('every observation field participates; matching name or shirt is insufficient',()=>{
 const {registry}=previewReviewedRosterRegistry(),r=registry[0];
 for(const [key,value] of Object.entries({rowKey:r.observation.rowKey+'0',name:r.observation.name+'X',shirtNumber:999,position:'OTHER',country:'OTHER'}))assert.equal(resolveReviewedRosterIdentity(registry,r.scope,{...r.observation,[key]:value}),null);
 assert.equal(r.observationReference,teamPlayerObservationReference(r.observation));
});
test('duplicate/conflicting observations and duplicate scoped people fail closed',()=>{
 const {registry}=previewReviewedRosterRegistry(),r=structuredClone(registry[0]);
 assert.throws(()=>createReviewedRosterRegistry([r,r]),/AMBIGUOUS/);
 assert.throws(()=>createReviewedRosterRegistry([r,{...r,canonicalPlayerId:'PLY_999999'}]),/AMBIGUOUS/);
 assert.throws(()=>createReviewedRosterRegistry([r,{...r,observation:{...r.observation,shirtNumber:999}}]),/AMBIGUOUS/);
 assert.throws(()=>createReviewedRosterRegistry([r,{...r,canonicalPlayerId:'PLY_999999',observation:{...r.observation,name:'Different person',shirtNumber:999}}]),/AMBIGUOUS/);
});
test('unpublished, incomplete evidence, malformed resource and invented DOB are rejected',()=>{
 const {registry}=previewReviewedRosterRegistry(),r=registry[0];
 for(const change of [{status:'REVIEWED_FOR_ROLLBACK_REHEARSAL_ONLY'},{publicationReceiptDigest:null},{evidenceSha256:'bad'},{dateOfBirth:'2000-02-30'},{canonicalPlayerId:'new-person'}])assert.throws(()=>createReviewedRosterRegistry([{...r,...change}]),/UNVERIFIED/);
 assert.throws(()=>createReviewedRosterRegistry([{...r,observation:{...r.observation,rowKey:'tl226-club999-row-0'}}]),/RESOURCE/);
});
test('caller mutations cannot rewrite registry; forged frozen arrays are not accepted',()=>{
 const {registry}=previewReviewedRosterRegistry(),copy=structuredClone(registry[0]);const result=createReviewedRosterRegistry([copy]);copy.canonicalPlayerId='PLY_999999';copy.observation.name='changed';
 assert.equal(result[0].canonicalPlayerId,registry[0].canonicalPlayerId);
 assert.equal(resolveReviewedRosterIdentity(Object.freeze([registry[0]]),registry[0].scope,registry[0].observation),null);
 for(const value of [null,{},[],{name:registry[0].observation.name}])assert.equal(resolveReviewedRosterIdentity(result,result[0].scope,value),null);
});

test('new snapshot review proof is separate from legacy publication receipts without changing records',()=>{
 const legacy=previewReviewedRosterRegistry().registry,newRecord=existingPublicationFixture();
 assert.deepEqual(createReviewedRosterRegistry(legacy),legacy);
 const registry=createReviewedRosterRegistry([newRecord]);
 assert.deepEqual(registry[0],newRecord);
 assert.equal(Object.hasOwn(registry[0],'publicationReceiptDigest'),false);
 assert.equal(resolveReviewedRosterIdentity(registry,newRecord.scope,newRecord.observation),registry[0]);
 assert.throws(()=>createReviewedRosterRegistry([legacy[0],newRecord]),/AMBIGUOUS/);
});

test('new snapshot review requires every proof hash and rejects receipt or status substitution',()=>{
 const record=existingPublicationFixture();
 for(const field of ['rosterReviewHash','publicationVerificationHash','existingPublicationManifestHash']){
  const missing={...record};delete missing[field];
  assert.throws(()=>createReviewedRosterRegistry([missing]),/UNVERIFIED/);
  for(const value of [null,undefined,'','bad','a'.repeat(63),'A'.repeat(64)])assert.throws(()=>createReviewedRosterRegistry([{...record,[field]:value}]),/UNVERIFIED/);
 }
 for(const value of [undefined,null,'4'.repeat(64)])assert.throws(()=>createReviewedRosterRegistry([{...record,publicationReceiptDigest:value}]),/UNVERIFIED/);
 for(const status of ['COMMITTED_VALIDATION','REVIEW_REQUIRED','REVIEWED_FOR_ROLLBACK_REHEARSAL_ONLY'])assert.throws(()=>createReviewedRosterRegistry([{...record,status}]),/UNVERIFIED/);
});

test('legacy receipt proof rejects mixed snapshot review fields even when empty',()=>{
 const record=previewReviewedRosterRegistry().registry[0];
 for(const field of ['rosterReviewHash','publicationVerificationHash','existingPublicationManifestHash']){
  for(const value of [undefined,null,'1'.repeat(64)])assert.throws(()=>createReviewedRosterRegistry([{...record,[field]:value}]),/UNVERIFIED/);
 }
 assert.throws(()=>createReviewedRosterRegistry([{...record,...existingPublicationFixture(),status:'COMMITTED_VALIDATION'}]),/UNVERIFIED/);
});

test('new proof records retain exact lookup and immutable snapshot binding',()=>{
 const record=existingPublicationFixture(),registry=createReviewedRosterRegistry([record]),approved=structuredClone(record);
 record.rosterReviewHash='4'.repeat(64);record.observation.name='changed';record.scope.snapshotHash='5'.repeat(64);
 assert.deepEqual(registry[0],approved);
 assert.throws(()=>registry[0].publicationVerificationHash='6'.repeat(64),TypeError);
 for(const [field,value] of Object.entries({snapshotVersion:'new-snapshot',snapshotHash:'0'.repeat(64),season:'2027/28',tournamentId:999,providerClubId:999,providerNamespace:'other',club:'OTHER'}))assert.equal(resolveReviewedRosterIdentity(registry,{...approved.scope,[field]:value},approved.observation),null);
 for(const [field,value] of Object.entries({rowKey:approved.observation.rowKey+'0',name:approved.observation.name+'X',shirtNumber:999,position:'OTHER',country:'OTHER'}))assert.equal(resolveReviewedRosterIdentity(registry,approved.scope,{...approved.observation,[field]:value}),null);
 assert.equal(resolveReviewedRosterIdentity(Object.freeze([registry[0]]),approved.scope,approved.observation),null);
});
