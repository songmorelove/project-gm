import test from 'node:test';
import assert from 'node:assert/strict';
import {checkNextLocalEvidence} from '../scripts/check-next-local-evidence.mjs';

test('four reviewed Thai PDFs corroborate all English selections without approving identity',()=>{
 const result=checkNextLocalEvidence();
 assert.equal(result.canImport,false);assert.equal(result.writesPerformed,0);
 assert.deepEqual([result.summary.documents,result.summary.selections,result.summary.rosterCorroborated,result.summary.ownRosterReview,result.summary.glyphReview,result.summary.rosterReview],[4,176,175,0,1,0]);
 assert.ok(result.rows.every(r=>!Object.hasOwn(r,'canonicalPlayerId')));
 assert.deepEqual([6,10,20,29].map(n=>result.rows.filter(r=>r.report===n).length),[44,46,42,44]);
});
test('private-use Thai glyph remains an explicit unresolved text issue',()=>{
 const rows=checkNextLocalEvidence().rows.filter(r=>r.status==='TEXT_GLYPH_REVIEW');
 assert.equal(rows.length,1);assert.equal(rows[0].report,29);assert.equal(rows[0].side,'away');assert.equal(rows[0].shirtNumber,70);
 assert.equal(rows[0].rosterCandidates,0);assert.match(rows[0].localName,/[\uE000-\uF8FF]/u);
});
