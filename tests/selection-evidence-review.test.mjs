import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';
import {reviewSelectionEvidence} from '../application/selection-evidence-review.mjs';
import {loadNextBatchRehearsal,checkNextCanonicalDecisions} from '../scripts/prepare-next-batch-rehearsal.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=n=>JSON.parse(readFileSync(new URL(n,base),'utf8'));
function fixture(){
 const documents=read('next-selection-dob-observations.json');
 return {reports:documents.map(d=>read(d.folder+'/report.json')),documents,inventory:read('next-player-inventory-observation.json').rows,decisions:read('next-existing-player-decisions.json')};
}
function rehash(v){v.decisions.inventoryHash=fingerprint(v.inventory);v.decisions.documentsHash=fingerprint(v.documents);return v;}
test('reviewed PDF evidence produces exact partial batch and never an import approval',()=>{
 const result=loadNextBatchRehearsal();assert.equal(result.canImport,false);
 assert.deepEqual([result.summary.reports,result.summary.linkedSelections,result.summary.unresolvedSelections,result.summary.uniqueLinkedPlayers],[4,70,106,37]);
 assert.deepEqual(result.summary.events.map(e=>e.performanceCount),[12,35,12,11]);
 assert.ok(result.inputs.every(i=>i.eventPublication.event.id.startsWith('EVT_REHEARSAL_')));
 assert.equal(result.summary.newPlayers,0);
});
test('different shirt number does not override reviewed name, DOB, season and club',()=>{
 const v=fixture(),result=reviewSelectionEvidence(v);
 assert.equal(result.bindings.filter(b=>b.canonicalPlayerId==='PLY_000025').length,4);
 assert.ok(result.bindings.filter(b=>b.canonicalPlayerId==='PLY_000025').every(b=>b.shirtNumber===19));
 assert.equal(result.bindings.filter(b=>b.canonicalPlayerId==='PLY_000015').length,0); // known name, unknown canonical DOB
});
test('names and dates alone never create review decisions',()=>{
 const v=fixture();v.decisions.entries=[];const result=reviewSelectionEvidence(v);
 assert.equal(result.linkedCount,0);assert.equal(result.unresolvedCount,176);
});
test('document or inventory drift invalidates review receipt',()=>{
 const v=fixture();v.documents[0].rows[0][3]='1995-11-25';assert.throws(()=>reviewSelectionEvidence(v),/EVIDENCE_DRIFT/);
 const w=fixture();w.inventory[0].date_of_birth='1999-09-07';assert.throws(()=>reviewSelectionEvidence(w),/EVIDENCE_DRIFT/);
});
test('duplicate canonical players and duplicate decisions fail even with updated hash',()=>{
 const v=fixture();v.inventory.push(v.inventory[0]);assert.throws(()=>reviewSelectionEvidence(rehash(v)),/INVENTORY/);
 const w=fixture();w.decisions.entries.push(w.decisions.entries[0]);assert.throws(()=>reviewSelectionEvidence(w),/DUPLICATE_REVIEW/);
});
test('DOB conflict, invalid date and document page errors fail',()=>{
 for(const mutate of [v=>v.documents[0].rows[1][3]='2003-02-18',v=>v.documents[0].rows[1][3]='2003-02-30',v=>v.documents[0].rows[1][4]=3]){
  const v=fixture();mutate(v);assert.throws(()=>reviewSelectionEvidence(rehash(v)),/DOB_CONFLICT|SELECTION_MISMATCH/);
 }
});
test('document coverage, duplicate selections, wrong scope and extraction-only status fail',()=>{
 for(const mutate of [v=>v.documents[0].rows.pop(),v=>v.documents[0].rows[1]=v.documents[0].rows[0],v=>v.documents[0].sourceReference[3]=999,v=>v.documents[0].status='EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW']){
  const v=fixture();mutate(v);assert.throws(()=>reviewSelectionEvidence(rehash(v)),/COVERAGE|SCOPE|UNREVIEWED/);
 }
});
test('same person cannot occupy two slots and altered name aliases are not guessed',()=>{
 const v=fixture();v.decisions.entries[1].canonicalPlayerId=v.decisions.entries[0].canonicalPlayerId;
 assert.throws(()=>reviewSelectionEvidence(v),/REVIEW_DECISION/);
 const w=fixture();w.decisions.entries[0].reportedName='Sattawas Different';assert.throws(()=>reviewSelectionEvidence(w),/NAME_ALIAS/);
});
test('club/season changes never silently reuse reviewed bindings',()=>{
 for(const field of ['club','season']){const v=fixture();v.decisions.entries[0][field]='different';assert.throws(()=>reviewSelectionEvidence(v),/UNUSED_REVIEW/);}
});
test('a used player cannot conceal an unused review for a different club or season',()=>{
 for(const field of ['club','season']){
  const v=fixture();v.decisions.entries.push({...v.decisions.entries[0],[field]:'different'});
  assert.throws(()=>reviewSelectionEvidence(v),/UNUSED_REVIEW/);
 }
});
const canonicalFixture=()=>[read('next-canonical-decisions.json'),read('next-canonical-reference-observation.json'),read('next-provider-reference-details.json'),read('next-provider-event-observations.json')];

function partialFixture(){
 const v=fixture();
 for(const doc of v.documents){
  const report=v.reports.find(r=>r.sourceMatchNumber===doc.sourceReference[3]);
  doc.status='PARTIAL_DOCUMENT_REVIEW_NOT_CANONICAL_IDENTITY';
  doc.reviewedSelectionKeys=doc.rows.filter(row=>v.decisions.entries.some(d=>d.club===report[row[0]]&&d.reportedName===row[2])).map(row=>row.slice(0,2));
 }
 return rehash(v);
}
test('partial review links only explicitly reviewed rows without changing raw observations',()=>{
 const v=partialFixture(),before=structuredClone(v),result=reviewSelectionEvidence(v);
 assert.equal(result.linkedCount,70);assert.equal(result.unresolvedCount,106);assert.equal(result.canImport,false);
 assert.deepEqual(v,before);
});
test('a linked row without visual review fails even after receipt hashes are recomputed',()=>{
 const v=partialFixture();v.documents[0].reviewedSelectionKeys.pop();
 assert.throws(()=>reviewSelectionEvidence(rehash(v)),/SELECTION_NOT_VISUALLY_REVIEWED/);
});
test('invalid, duplicated, absent and out-of-scope partial review keys fail',()=>{
 for(const mutate of [d=>delete d.reviewedSelectionKeys,d=>d.reviewedSelectionKeys.push(d.reviewedSelectionKeys[0]),d=>d.reviewedSelectionKeys.push(['home',999]),d=>d.reviewedSelectionKeys.push(['other',1]),d=>d.reviewedSelectionKeys.push(['home','1'])]){
  const v=partialFixture();mutate(v.documents[0]);assert.throws(()=>reviewSelectionEvidence(rehash(v)),/INVALID_PARTIAL_REVIEW/);
 }
});
test('partial review does not create identities from reviewed keys alone',()=>{
 const v=partialFixture();v.decisions.entries=[];const result=reviewSelectionEvidence(v);
 assert.equal(result.linkedCount,0);assert.equal(result.unresolvedCount,176);
});
test('changing visual-review scope invalidates the pinned document receipt',()=>{
 const v=partialFixture();v.documents[0].reviewedSelectionKeys.pop();
 assert.throws(()=>reviewSelectionEvidence(v),/EVIDENCE_DRIFT/);
});
test('reviewed canonical crosswalk preserves existing private fixture identities',()=>{
 const mappings=checkNextCanonicalDecisions(...canonicalFixture());
 assert.deepEqual(mappings.map(m=>m.privateFixtureId),['MCH_ENG008_001','MCH_ENG008_002','MCH_ENG008_003','MCH_ENG008_004']);
 assert.equal(mappings[1].homeClubId,'CLB_ENG008_002');assert.equal(mappings[1].awayClubId,'CLB_POLICE_TERO');
});
test('canonical drift, wrong provider club relation and wrong edition fail',()=>{
 let v=canonicalFixture();v[1].clubs[0].id='CLB_OTHER';assert.throws(()=>checkNextCanonicalDecisions(...v),/REFERENCE_DRIFT/);
 v=canonicalFixture();v[2].teams.find(t=>t.id===7141).club_id=77;assert.throws(()=>checkNextCanonicalDecisions(...v),/CLUB_REVIEW/);
 v=canonicalFixture();v[2].tournament.season=32;assert.throws(()=>checkNextCanonicalDecisions(...v),/EDITION_REVIEW/);
});
test('duplicate and reversed fixture identities fail',()=>{
 let v=canonicalFixture();v[0].fixtures[1].providerEventId=v[0].fixtures[0].providerEventId;assert.throws(()=>checkNextCanonicalDecisions(...v),/DUPLICATE_FIXTURE/);
 v=canonicalFixture();const e=v[3].feed.results[0];[e.home_team,e.away_team]=[e.away_team,e.home_team];assert.throws(()=>checkNextCanonicalDecisions(...v),/FIXTURE_REVIEW/);
});
