import test from 'node:test';
import assert from 'node:assert/strict';
import {previewNextUnresolvedIdentities,buildCollisionReview,previewCollisionReview} from '../scripts/preview-next-unresolved-identities.mjs';

test('unresolved queue covers exactly 106 selections without allocating or approving people',()=>{
 const queue=previewNextUnresolvedIdentities();
 assert.equal(queue.summary.unresolvedSelections,106);assert.equal(queue.canImport,false);assert.equal(queue.newPlayerAllocations,0);
 assert.ok(queue.rows.every(r=>r.canonicalPlayerId===null));
 const selections=queue.rows.flatMap(r=>r.selections.map(s=>JSON.stringify([s.report,s.side,s.shirtNumber])));
 assert.equal(new Set(selections).size,106);
 assert.deepEqual(previewNextUnresolvedIdentities(),queue);
});

function collisionFixture(){
 const reference={id:'PLY_000001',name:'Short Name',fullName:'Short Name',aliases:[],dateOfBirth:'1990-01-01',shirtNumber:null,shirtNumberStatus:'Unknown',squadSourceUrl:'https://example.test/archived-reference',lastUpdatedAt:'2026-08-26'};
 const group={observationKey:'synthetic-group',season:'2026/27',tournament:226,club:'Police Tero FC',reportedName:'LONG FULL NAME',dateOfBirth:reference.dateOfBirth,localNames:['ชื่อจำลอง'],canonicalPlayerId:null,dobCollisionCandidates:[{id:reference.id,name:reference.name}],selections:[{report:6,side:'home',shirtNumber:3,evidenceStatus:'DOCUMENT_ROSTER_CORROBORATED_NOT_CANONICAL'}]};
 const doc=(language,name)=>({status:'DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY',sourceReference:['thaileague','2026/27',226,6],folder:'round1-card-29',document:`starting-list-${language}.pdf`,sha256:'a'.repeat(64),pageCount:2,rows:[['home',3,name,'1990-01-01',1]]});
 return {queue:{status:'REVIEW_QUEUE_NOT_IDENTITY_APPROVAL',canImport:false,evidenceHash:'b'.repeat(64),rows:[group]},referenceSquad:[reference],englishDocuments:[doc('en',group.reportedName)],localDocuments:[doc('th',group.localNames[0])]};
}
test('collision packet exposes two-language page evidence without linking or changing inputs',()=>{
 const input=collisionFixture(),before=structuredClone(input),packet=buildCollisionReview(input);
 assert.deepEqual(input,before);assert.equal(packet.canImport,false);assert.equal(packet.rows[0].canonicalPlayerId,null);
 assert.equal(packet.rows[0].selections[0].local.page,1);assert.equal(packet.summary.documentFiles,2);assert.equal(packet.summary.linkedSelections,0);
 assert.equal(packet.rows[0].candidates[0].exactReviewedNameMatch,false);
});
test('even an exact pre-existing alias never auto-approves a collision',()=>{
 const input=collisionFixture();input.referenceSquad[0].aliases=['long full name'];
 const row=buildCollisionReview(input).rows[0];assert.equal(row.candidates[0].exactReviewedNameMatch,true);
 assert.equal(row.outcome,'UNRESOLVED');assert.equal(row.canonicalPlayerId,null);
});
test('document drift, duplicated selections and bad pages fail closed',()=>{
 for(const change of [
  x=>x.localDocuments[0].rows[0][2]='different name',
  x=>x.englishDocuments[0].rows[0][3]='1991-01-01',
  x=>x.englishDocuments[0].rows[0][4]=3,
  x=>x.englishDocuments.push(structuredClone(x.englishDocuments[0])),
  x=>x.queue.rows[0].selections.push(structuredClone(x.queue.rows[0].selections[0])),
  x=>x.localDocuments[0].folder='../outside',
 ]){const input=collisionFixture();change(input);assert.throws(()=>buildCollisionReview(input),/COLLISION/);}
});
test('wrong canonical reference or approved/other-season queue is rejected',()=>{
 for(const change of [
  x=>x.referenceSquad[0].dateOfBirth='1991-01-01',
  x=>x.referenceSquad[0].name='Different person',
  x=>x.referenceSquad.push(structuredClone(x.referenceSquad[0])),
  x=>x.queue.rows[0].canonicalPlayerId='PLY_000001',
  x=>x.queue.rows[0].season='2025/26',
  x=>x.queue.canImport=true,
 ]){const input=collisionFixture();change(input);assert.throws(()=>buildCollisionReview(input),/COLLISION/);}
});
test('changing a reviewed reference changes the packet fingerprint',()=>{
 const input=collisionFixture(),before=buildCollisionReview(input);
 input.referenceSquad[0].aliases=['Another short name'];
 assert.notEqual(buildCollisionReview(input).evidenceHash,before.evidenceHash);
});
test('archived Police Tero packet covers six groups and 21 selections, not six approved people',()=>{
 const packet=previewCollisionReview();assert.equal(packet.summary.observationGroups,6);assert.equal(packet.summary.selections,21);
 assert.deepEqual(packet.summary.reportNumbers,[6,10,20,29]);assert.equal(packet.summary.documentFiles,8);
 assert.equal(packet.summary.linkedSelections,0);assert.equal(packet.newPlayerAllocations,0);
 assert.ok(packet.rows.every(r=>r.outcome==='UNRESOLVED'&&r.canonicalPlayerId===null&&r.candidates.every(c=>!c.exactReviewedNameMatch)));
 assert.deepEqual(previewCollisionReview(),packet);
});
test('DOB collisions and damaged Thai text remain review gates, not name-based identity links',()=>{
 const {rows}=previewNextUnresolvedIdentities();
 assert.ok(rows.some(r=>r.reviewGate==='EXISTING_PERSON_COLLISION_REVIEW'));
 const glyph=rows.filter(r=>r.reviewGate==='DOCUMENT_TEXT_REVIEW');
 assert.equal(glyph.length,1);assert.equal(glyph[0].reportedName,'WONGSAKORN SAENRUECHA');
 assert.ok(rows.filter(r=>r.dobCollisionCandidates.length).every(r=>r.canonicalPlayerId===null));
});
