import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';
import {committedMatch35Identities} from '../application/committed-match35-identities.mjs';
import {loadExpansionReview} from '../scripts/preview-expansion-identities.mjs';
import {reviewExpansionSelections,loadExpansionSelectionReview,reviewExpansionEvents} from '../scripts/review-expansion-selections.mjs';
const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,base),'utf8'));
function fixture(){const review=read('expansion-evidence-review.json');return {packet:loadExpansionReview(),review,rawDocuments:read('expansion-selection-dob-observations.json'),reports:review.entries.map(e=>read(e.folder+'/report.json')),inventoryObservation:read('next-player-inventory-observation.json'),decisions:read('expansion-existing-player-decisions.json'),references:structuredClone(committedMatch35Identities)};}
test('four-report review links 80 selections to 42 existing people, never 80 appearances',()=>{
 const r=loadExpansionSelectionReview();
 assert.deepEqual([r.selectionCount,r.linkedCount,r.uniqueLinkedPlayers,r.unresolvedCount],[176,80,42,96]);
 assert.deepEqual(r.summaries.map(s=>[s.report,s.linked,s.unresolved]),[[3,21,24],[7,19,27],[18,21,21],[23,19,24]]);
 assert.equal(r.canImport,false);assert.equal(r.writesPerformed,0);assert.equal(r.newPlayers,0);
 assert.equal(r.inventoryObservedOn,'2026-09-30');assert.equal(r.status,'REVIEWED_PARTIAL_BATCH_REHEARSAL_ONLY');
 assert.ok(!('inputs' in r)); // no publication manifest or synthetic event mapping
});
test('review keeps the 96 unreviewed observations and spelling variants unresolved',()=>{
 const r=loadExpansionSelectionReview(),missing=r.rows.filter(row=>row.canonicalPlayerId===null);
 assert.equal(missing.length,96);
 assert.ok(missing.some(row=>row.name==='KAINA NUNES DE SILVA AMARANTE'));
 assert.ok(missing.some(row=>row.name==='THANAPONG BOONTAB'));
});
test('no decisions means no identity resolution despite corroborating names and DOBs',()=>{
 const v=fixture();v.decisions.entries=[];const r=reviewExpansionSelections(v);
 assert.equal(r.linkedCount,0);assert.equal(r.unresolvedCount,176);
});
test('raw rows and historical inventory remain unchanged and output is deterministic',()=>{
 const v=fixture(),before=structuredClone(v),first=reviewExpansionSelections(v);
 assert.deepEqual(reviewExpansionSelections(v),first);assert.deepEqual(v,before);
 assert.ok(v.rawDocuments.every(d=>d.status==='EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW'));
});
test('inventory changes, even with its own fingerprint updated, require reviewed receipt',()=>{
 const v=fixture();v.inventoryObservation.rows[0].name='CHANGED';v.inventoryObservation.fingerprint=fingerprint(v.inventoryObservation.rows);
 assert.throws(()=>reviewExpansionSelections(v),/REVIEW_EVIDENCE_DRIFT/);
});
test('changing evidence packet, reference or document rows invalidates decisions',()=>{
 for(const mutate of [v=>v.decisions.evidencePacketHash='0'.repeat(64),v=>v.references[0].dateOfBirth='1990-01-01',v=>v.rawDocuments[0].rows[0][2]='CHANGED']){
  const v=fixture();mutate(v);assert.throws(()=>reviewExpansionSelections(v),/DRIFT/);
 }
});
test('wrong club, name, DOB, ID and new alias are not accepted as exact reviewed identity',()=>{
 for(const mutate of [d=>d.club='Police Tero FC',d=>d.reportedName='MERITAN DIFFERENT',d=>d.dateOfBirth='2000-01-01',d=>d.canonicalPlayerId='PLY_999999',d=>d.reviewedAliases=['OTHER']]){
  const v=fixture();mutate(v.decisions.entries[0]);assert.throws(()=>reviewExpansionSelections(v),/IDENTITY.*DRIFT/);
 }
});
test('unreviewed candidate or missing visual key cannot be linked',()=>{
 let v=fixture();v.packet.rows.find(r=>r.candidates.length).gate='VISUAL_REVIEW_REQUIRED';assert.throws(()=>reviewExpansionSelections(v),/CANDIDATE_DRIFT/);
 v=fixture();v.review.entries[0].reviewedSelectionKeys.pop();assert.throws(()=>reviewExpansionSelections(v),/EVIDENCE_DRIFT/);
});
test('publication authority and fresh observation dates cannot be inferred',()=>{
 let v=fixture();v.decisions.canImport=true;assert.throws(()=>reviewExpansionSelections(v),/EXPLICIT_REVIEW/);
 v=fixture();v.inventoryObservation.observedOn='2026-10-04';assert.throws(()=>reviewExpansionSelections(v),/PLAYER_INVENTORY_DRIFT/);
});
test('event review separates 57 appearances from 23 unused substitutes, never guesses total minutes',()=>{
 const result=loadExpansionSelectionReview().eventReview;
 assert.deepEqual(result.summaries.map(s=>[s.report,s.events,s.linkedAppearances,s.linkedUnusedSubstitutes]),[[3,13,14,7],[7,17,15,4],[18,12,14,7],[23,14,14,5]]);
 assert.ok(result.summaries.every(s=>s.totalPlayingMinutes===null&&s.assists===null));
 assert.equal(result.canImport,false);assert.equal(result.writesPerformed,0);
});
test('event minute/side/type/score drift, missing pages and duplicate reports invalidate visual review',()=>{
 for(const mutate of [v=>v.reports[0].events[0].minute=34,v=>v.reports[0].events[0].side='home',v=>v.reports[1].events[1].type='goal',v=>v.reports[0].homeScore=1,v=>v.review.entries[0].pages=[1],v=>v.reports[1]=v.reports[0]]){
  const v={reports:fixture().reports,review:read('expansion-match-event-review.json')};mutate(v);
  assert.throws(()=>reviewExpansionEvents(v.review,v.reports,[]),/EVENT_REVIEW/);
 }
});
