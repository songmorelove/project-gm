import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reviewBilingualMatch} from '../application/bilingual-match-review.mjs';
const root=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const load=p=>JSON.parse(readFileSync(new URL(p,root)));
const input={report:load('round4-card-1/report.json'),english:load('round4-card-1/identity-observations.json'),local:load('round4-card-1/identity-observations-th.json'),rosters:{home:load('pattaya-players.json'),away:load('phrae-players.json')}};
test('both official PDF byte hashes are exact and all 45 identities corroborate without allocation',()=>{
 for(const doc of [input.english,input.local])assert.equal(createHash('sha256').update(readFileSync(new URL('round4-card-1/'+doc.document,root))).digest('hex'),doc.sha256);
 const before=JSON.stringify(input),r=reviewBilingualMatch(input);
 assert.equal(r.status,'BILINGUAL_CORROBORATED_NOT_CANONICAL');assert.equal(r.rows.length,45);assert.ok(r.rows.every(p=>p.canonicalPlayerId===null));assert.equal(JSON.stringify(input),before);
 assert.equal(r.rows.filter(p=>p.dateOfBirth==='1999-06-23').length,2);
});
test('same shirt or similar name cannot bridge a different match, club or season',()=>{
 for(const mutate of [x=>x.local.sourceReference[3]++,x=>x.rosters.home.clubName='OTHER',x=>x.rosters.away.season='2025/2026',x=>x.rosters.away.sourceIdentifiers.tournament='OTHER',x=>x.local.rows[0][2]+='X']){
  const x=structuredClone(input);mutate(x);const r=reviewBilingualMatch(x);assert.equal(r.status,'REVIEW_REQUIRED');assert.deepEqual(r.rows,[]);
 }
});
test('birth date mismatch, duplicate selection and partial document fail the whole batch',()=>{
 for(const mutate of [x=>x.local.rows[0][3]='2000-01-01',x=>x.local.rows.push(x.local.rows[0]),x=>x.english.rows.pop(),x=>x.rosters.home.rows.push(x.rosters.home.rows[0]),x=>x.local.sha256=x.english.sha256]){
  const x=structuredClone(input);mutate(x);assert.equal(reviewBilingualMatch(x).status,'REVIEW_REQUIRED');
 }
});
test('Unicode rendering normalization is exact, not fuzzy transliteration',()=>{
 const row=reviewBilingualMatch(input).rows.find(p=>p.side==='home'&&p.shirtNumber===23);
 assert.equal(row.localName,'สมคิด ชํานาญศิลป์');assert.equal(input.rosters.home.rows[row.rosterRowIndex][1],'สมคิด ชำนาญศิลป์');
 const x=structuredClone(input);x.local.rows.find(r=>r[0]==='home'&&r[1]===23)[2]='สมคิด ชำนาญศิลป';assert.equal(reviewBilingualMatch(x).status,'REVIEW_REQUIRED');
});
