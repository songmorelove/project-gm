import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewBilingualMatch} from '../application/bilingual-match-review.mjs';
import {validateBilingualIdentityDelta as validate} from '../application/bilingual-identity-delta.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
import {fingerprint} from '../application/ingestion.mjs';
const root=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url),load=p=>JSON.parse(readFileSync(new URL(p,root)));
const report=load('round4-card-1/report.json');
const reviewed=reviewBilingualMatch({report,english:load('round4-card-1/identity-observations.json'),local:load('round4-card-1/identity-observations-th.json'),rosters:{home:load('pattaya-players.json'),away:load('phrae-players.json')}});
const manifest=load('round4-card-1/reviewed-identity-delta.json'),hash=fingerprint(report);
test('frozen 37-person proposal covers exactly the remaining reviewed selections',()=>{
 const before=JSON.stringify(manifest);assert.deepEqual(validate(manifest,reviewed,match35Identities,hash),[]);assert.equal(manifest.proposed.length,37);assert.equal(JSON.stringify(manifest),before);
 assert.deepEqual(manifest.proposed.filter(p=>p.dateOfBirth==='1999-06-23').map(p=>[p.side,p.shirtNumber]),manifest.sharedDobReview.selections);
});
test('changed source evidence, report or committed bridge invalidates proposal',()=>{
 for(const mutate of [m=>m.documentHashes[0]='0'.repeat(64),m=>m.expected.reportHash='changed',m=>m.expected.existingBindingsHash='changed',m=>m.sourceReference='other',m=>m.status='COMMITTED']){
  const m=structuredClone(manifest);mutate(m);assert.ok(validate(m,reviewed,match35Identities,hash).length);
 }
});
test('duplicate IDs, existing IDs, missing selections or altered facts are rejected',()=>{
 for(const mutate of [m=>m.proposed[0].proposedPlayerId=m.proposed[1].proposedPlayerId,m=>m.proposed[0].proposedPlayerId=match35Identities[0].canonicalPlayerId,m=>m.proposed.pop(),m=>m.proposed[0].localName+='X',m=>m.proposed[0].dateOfBirth='2000-01-01',m=>m.proposed[0].shirtNumber=999,m=>m.proposed[1]=m.proposed[0]]){
  const m=structuredClone(manifest);mutate(m);assert.ok(validate(m,reviewed,match35Identities,hash).length);
 }
});

test('shared birth date requires the exact explicit distinct-person review',()=>{
 for(const mutate of [m=>delete m.sharedDobReview,m=>m.sharedDobReview.decision='AUTO_MATCH',m=>m.sharedDobReview.dateOfBirth='2000-01-01',m=>m.sharedDobReview.selections.pop(),m=>m.sharedDobReview.selections.push(['away',9]),m=>m.sharedDobReview.selections[1]=m.sharedDobReview.selections[0]]){
  const m=structuredClone(manifest);mutate(m);assert.match(validate(m,reviewed,match35Identities,hash)[0],/^SHARED_DOB_REVIEW/);
 }
 const reordered=structuredClone(manifest);reordered.sharedDobReview.selections.reverse();
 assert.deepEqual(validate(reordered,reviewed,match35Identities,hash),[]);
});

test('malformed review collections fail closed without throwing',()=>{
 for(const bindings of [null,{},[null]])assert.deepEqual(validate(manifest,reviewed,bindings,hash),['INVALID_REVIEW_INPUT']);
 for(const rows of [null,{},[null]])assert.deepEqual(validate(manifest,{...reviewed,rows},match35Identities,hash),['INVALID_REVIEW_INPUT']);
});

test('a changed corroborated document cannot reuse an approval for ambiguous people',()=>{
 const m=structuredClone(manifest),r=structuredClone(reviewed);
 const pair=m.proposed.filter(p=>p.dateOfBirth===m.sharedDobReview.dateOfBirth);
 pair[1].localName=pair[0].localName;
 r.rows.find(row=>row.side===pair[1].side&&row.shirtNumber===pair[1].shirtNumber).localName=pair[0].localName;
 assert.deepEqual(validate(m,r,match35Identities,hash),['SHARED_DOB_IDENTITY_AMBIGUOUS']);
});

test('an approval becomes stale when the reviewed collision disappears',()=>{
 const m=structuredClone(manifest),r=structuredClone(reviewed);
 const row=m.proposed.find(p=>p.side==='away'&&p.shirtNumber===5);
 row.dateOfBirth='1999-06-24';
 r.rows.find(p=>p.side===row.side&&p.shirtNumber===row.shirtNumber).dateOfBirth=row.dateOfBirth;
 assert.deepEqual(validate(m,r,match35Identities,hash),['STALE_SHARED_DOB_REVIEW']);
});
