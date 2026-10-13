import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReadiness,loadReadiness,publishedPaths} from '../scripts/preview-league-readiness.mjs';
const mapping={season:'2026/2027',competitionSeasonId:'review-season',entries:[
 {displayName:'A',candidateClubId:'A-id',status:'existing_mapping_candidate'},
 {displayName:'B',candidateClubId:'B-id',status:'existing_mapping_candidate'}]};
const fixture={date:'2026-09-01',home:'A',away:'B',homeScore:1,awayScore:0,sourceStatus:'listed_result'};
const snapshot={season:'2026/2027',matches:[fixture]};
const report={...fixture,season:'2026/27',sourceMatchNumber:1};
test('imported but unpublished reports are excluded; registry drift fails closed',()=>{
 const imports="import ready from '../a/report.json';\nimport held from '../b/report.json';\n";
 assert.deepEqual(publishedPaths(imports+'const publishedReports:MatchReport[]=[ready];'),['a/report.json']);
 assert.throws(()=>publishedPaths(imports+'const publishedReports:MatchReport[]=[unknown];'));
 assert.throws(()=>publishedPaths(imports));
});
test('actual offline snapshot coverage and no fabricated database diff',()=>{
 const r=loadReadiness();
 assert.deepEqual(r.counts,{clubs:18,fixtures:306,candidateOnlyFixtures:210,identityReviewFixtures:96,publishedReports:35,completedWithoutReport:1});
 assert.deepEqual(r.errors,[]);
 assert.equal(r.canImport,false);assert.equal(r.liveDatabaseChecked,false);
 assert.deepEqual(r.databaseDiff,{insert:null,update:null,unchanged:null,conflicts:null});
 assert.ok(r.clubs.every(c=>c.affectedFixtures===34));
 assert.equal(r.clubs.find(c=>c.displayName==='MAHASARAKHAM CC FC').candidateClubId,null);
});
test('short and long season labels match but different seasons do not',()=>{
 assert.equal(buildReadiness(mapping,snapshot,[report]).fixtures[0].publishedReport,1);
 const r=buildReadiness(mapping,snapshot,[{...report,season:'2025/26'}]);
 assert.equal(r.fixtures[0].publishedReport,null);
 assert.ok(r.errors.includes('Unmatched published report: 1'));
 assert.ok(buildReadiness({...mapping,season:'2025/2026'},snapshot,[]).errors.includes('Season mismatch'));
});
test('no fuzzy name merge or promotion of spelling review',()=>{
 const r=buildReadiness({...mapping,entries:[mapping.entries[0],{...mapping.entries[1],status:'spelling_review'}]},snapshot,[]);
 assert.deepEqual(r.fixtures[0].reasons,['away_spelling_review']);
 const unknown=buildReadiness(mapping,{...snapshot,matches:[{...fixture,away:'b'}]},[]);
 assert.deepEqual(unknown.fixtures[0].reasons,['away_unknown_club']);
 assert.equal(unknown.fixtures[0].candidateAwayId,null);
});
test('postponed dates cannot silently create a second fixture',()=>{
 const r=buildReadiness(mapping,{...snapshot,matches:[fixture,{...fixture,date:'2026-09-02'}]},[]);
 assert.ok(r.fixtures[1].reasons.includes('duplicate_home_away_pair'));
 assert.ok(r.errors.some(e=>e.startsWith('Duplicate fixture pair:')));
});
test('duplicate labels, canonical candidates and reports remain conflicts',()=>{
 const r=buildReadiness({...mapping,entries:[...mapping.entries,mapping.entries[0]]},snapshot,[report,report]);
 assert.ok(r.errors.some(e=>e.startsWith('Duplicate club label:')));
 assert.ok(r.errors.some(e=>e.startsWith('Duplicate candidate ID:')));
 assert.ok(r.fixtures[0].reasons.includes('duplicate_report'));
 assert.equal(r.fixtures[0].publishedReport,null);
});
test('partial, negative scores and same-club fixtures are blocked',()=>{
 for(const scores of [{homeScore:1,awayScore:null},{homeScore:-1,awayScore:0}]){
  assert.equal(buildReadiness(mapping,{...snapshot,matches:[{...fixture,...scores}]},[]).fixtures[0].identityState,'REVIEW_REQUIRED');
 }
 assert.ok(buildReadiness(mapping,{...snapshot,matches:[{...fixture,away:'A'}]},[]).errors.includes('Fixture has same home/away club'));
});
test('result correction does not reuse the old report',()=>{
 const r=buildReadiness(mapping,{...snapshot,matches:[{...fixture,homeScore:2}]},[report]);
 assert.equal(r.fixtures[0].publishedReport,null);
 assert.equal(r.counts.completedWithoutReport,1);
});

test('scheduled placeholder scores are not completed results or report links',()=>{
 const future={...fixture,sourceStatus:'listed_fixture',homeScore:0,awayScore:0};
 const r=buildReadiness(mapping,{...snapshot,matches:[future]},[{...report,homeScore:0,awayScore:0}]);
 assert.equal(r.counts.completedWithoutReport,0);assert.equal(r.fixtures[0].publishedReport,null);
 assert.ok(r.errors.includes('Unmatched published report: 1'));
});
test('unknown source status is review-required, never inferred from a score',()=>{
 for(const sourceStatus of [undefined,'postponed']){
  const r=buildReadiness(mapping,{...snapshot,matches:[{...fixture,sourceStatus}]},[]);
  assert.equal(r.counts.completedWithoutReport,0);assert.equal(r.fixtures[0].identityState,'REVIEW_REQUIRED');
  assert.ok(r.errors.some(e=>e.startsWith('Unknown fixture status:')));
 }
});
test('invalid result scores cannot inflate missing-report coverage',()=>{
 for(const homeScore of [-1,null,undefined,'1']){
  const r=buildReadiness(mapping,{...snapshot,matches:[{...fixture,homeScore}]},[]);
  assert.equal(r.counts.completedWithoutReport,0);assert.equal(r.fixtures[0].identityState,'REVIEW_REQUIRED');
 }
});

