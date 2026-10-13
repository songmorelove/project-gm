import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {auditCoverage,rosterPaths,summarizeCoverage,verifyDocuments} from '../scripts/audit-football-coverage.mjs';
const match={date:'2026-09-01',home:'A',away:'B',homeScore:0,awayScore:0,sourceStatus:'listed_result'};
const snapshot=()=>({season:'2026/2027',observedOn:'2026-09-25',matches:[{...match}]});
const roster=()=>({clubName:'A',season:'2026/2027',observedOn:'2026-09-25',sourceUrl:'https://example.test',pageCounts:[1],rows:[[1,'Test player']]});
const report=()=>({...match,season:'2026/27'});
test('inventory counts observations without claiming canonical players or completeness',()=>{
 const r=summarizeCoverage(snapshot(),[roster()],[report()]);
 assert.equal(r.counts.linkedReports,1);assert.equal(r.registeredPlayerTotal,null);assert.equal(r.allScopeComplete,false);assert.equal(r.canImport,false);assert.deepEqual(r.errors,[]);
});
test('upcoming zero score is not a completed match',()=>{
 const s=snapshot();s.matches[0].sourceStatus='listed_fixture';
 const r=summarizeCoverage(s,[],[]);assert.equal(r.counts.listedResults,0);
});
test('roster page mismatch and season mismatch fail',()=>{
 const r=roster();r.pageCounts=[2];r.season='2025/2026';
 assert.equal(summarizeCoverage(snapshot(),[r],[]).errors.length,2);
});
test('duplicate roster and unknown club fail',()=>{
 const r=roster();r.clubName='C';assert.ok(summarizeCoverage(snapshot(),[r,r],[]).errors.includes('duplicate_roster:C'));
});
test('duplicate reports are not silently accepted',()=>{
 const r=summarizeCoverage(snapshot(),[],[report(),report()]);
 assert.ok(r.errors.some(e=>e.startsWith('duplicate_report:')));
 assert.equal(r.counts.linkedReports,0);
});
test('matching invalid scores cannot be counted as coverage',()=>{
 const s=snapshot();s.matches[0].homeScore=-1;
 const r=summarizeCoverage(s,[],[{...report(),homeScore:-1}]);
 assert.equal(r.counts.linkedReports,0);assert.ok(r.errors.some(e=>e.startsWith('invalid_result:')));
});
test('CLI passes archived integrity checks without certifying league completeness',()=>{
 const run=spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/audit-football-coverage.mjs',import.meta.url))],{encoding:'utf8'});
 assert.equal(run.status,0);assert.equal(run.stderr,'');
 const result=JSON.parse(run.stdout);assert.equal(result.canImport,false);assert.equal(result.documents.issues.length,0);assert.equal(result.allScopeComplete,false);
});
test('report wrong season and score conflict fail',()=>{
 assert.ok(summarizeCoverage(snapshot(),[],[{...report(),season:'2025/26'}]).errors.some(e=>e.startsWith('report_fixture_link:')));
 assert.ok(summarizeCoverage(snapshot(),[],[{...report(),homeScore:1}]).errors.some(e=>e.startsWith('report_score_conflict:')));
});
test('missing report is an explicit gap',()=>{
 assert.equal(summarizeCoverage(snapshot(),[],[]).resultsWithoutPublishedReport.length,1);
});
test('duplicate fixtures and unknown statuses are review errors',()=>{
 const s=snapshot();s.matches.push({...match});
 assert.ok(summarizeCoverage(s,[],[]).errors.some(e=>e.startsWith('duplicate_fixture:')));
 s.matches=[{...match,sourceStatus:'unrecognized'}];
 assert.ok(summarizeCoverage(s,[],[]).errors.some(e=>e.startsWith('unknown_fixture_status:')));
});
test('conflicting score does not count as report coverage',()=>{
 const r=summarizeCoverage(snapshot(),[],[{...report(),homeScore:5}]);
 assert.equal(r.counts.linkedReports,0);assert.equal(r.resultsWithoutPublishedReport.length,1);
});
test('publication roster loader ignores unpublished imports and rejects drift',()=>{
 const text="import a from '../data-staging/a-players.json'; import b from '../data-staging/next-tero-roster-observation.json'; const datasets=[a];";
 assert.deepEqual(rosterPaths(text),['data-staging/a-players.json']);assert.throws(()=>rosterPaths('const datasets = getAll()'));
 assert.throws(()=>rosterPaths(text.replace('[a]','[a,a]')));
 assert.deepEqual(rosterPaths(text.replace('[a]','[a,b]')),['data-staging/a-players.json','data-staging/next-tero-roster-observation.json']);
 assert.throws(()=>rosterPaths(text.replace('data-staging/a-players.json','application/unrelated.json')));
});
test('document checks detect missing and modified raw evidence',()=>{
 const raw=Buffer.from('synthetic test bytes');const hash=createHash('sha256').update(raw).digest('hex');
 const records=[{path:'data/test/report.json',report:{lineage:{documents:[{filename:'a.pdf',sha256:hash}]}}}];
 assert.equal(verifyDocuments(records,()=>raw).checked,1);
 assert.equal(verifyDocuments(records,()=>Buffer.from('changed')).issues[0].reason,'checksum_mismatch');
 assert.equal(verifyDocuments(records,()=>{throw Error();}).issues[0].reason,'unreadable_document');
 records[0].report.lineage.documents[0].filename='../a.pdf';
 assert.equal(verifyDocuments(records,()=>raw).issues[0].reason,'invalid_document_filename');
});
test('real local inventory remains internally consistent; wider scope not certified',()=>{
 const r=auditCoverage();assert.deepEqual(r.errors,[]);
 // Byte integrity is complete; football scope completeness is still partial.
 assert.equal(r.documents.issues.length,0);
 assert.equal(r.documents.checked,71);
 assert.equal(r.counts.fixtures,306);assert.equal(r.counts.rosterClubs,18);assert.equal(r.counts.rosterObservations,666);assert.equal(r.counts.publishedReports,35);
 assert.deepEqual(r.clubsWithoutPublishedOpponentRoster,[]);
 assert.ok(r.otherCompetitionCoverage.every(c=>!c.complete&&c.expectedFixtures===null));
});
