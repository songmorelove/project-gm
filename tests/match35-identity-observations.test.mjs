import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/round4-card-1/',import.meta.url);
const observations=JSON.parse(readFileSync(new URL('identity-observations.json',base)));
const report=JSON.parse(readFileSync(new URL('report.json',base)));
test('reviewed observations bind to the exact PDF bytes and match scope',()=>{
 assert.equal(createHash('sha256').update(readFileSync(new URL(observations.document,base))).digest('hex'),observations.sha256);
 assert.deepEqual(observations.sourceReference,['thaileague',report.season,report.tournament,report.sourceMatchNumber]);
 assert.equal(observations.status,'DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY');
});
test('all 45 selections have unique side/shirt, matching full name and valid DOB',()=>{
 assert.equal(observations.rows.length,45);
 assert.equal(new Set(observations.rows.map(r=>JSON.stringify(r.slice(0,2)))).size,45);
 for(const [side,shirt,name,dob,page] of observations.rows){
  assert.equal(report.lineups[side].find(p=>p.number===shirt)?.name,name);
  assert.match(dob,/^\d{4}-\d{2}-\d{2}$/);assert.equal(new Date(dob).toISOString().slice(0,10),dob);
  assert.ok(dob<report.date);assert.ok([1,2].includes(page));
 }
 assert.equal(observations.rows.filter(r=>r[0]==='home').length,23);
 assert.equal(observations.rows.filter(r=>r[0]==='away').length,22);
});
test('existing eight bindings remain unchanged; observations allocate no player IDs',()=>{
 assert.equal(match35Identities.length,8);
 for(const b of match35Identities){const r=observations.rows.find(r=>r[0]===b.side&&r[1]===b.shirtNumber);assert.equal(r[2],b.reportedName);assert.equal(b.evidenceSha256,observations.sha256);}
 assert.doesNotMatch(JSON.stringify(observations),/PLY_\d+/);
});
