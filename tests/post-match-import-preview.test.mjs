import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {previewPerformanceImport} from '../application/post-match-import-preview.mjs';
import {reportScope} from '../application/post-match-revisions.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
// Deliberately synthetic IDs: no production crosswalk is asserted by tests.
const opts={bindings:match35Identities,knownPlayerIds:match35Identities.map(b=>b.canonicalPlayerId),reviewReference:'test-review',fixture:{sourceReference:reportScope(report),matchId:'TEST_MATCH',homeClubId:'TEST_HOME',awayClubId:'TEST_AWAY',homeName:report.home,awayName:report.away,date:report.date,season:report.season,tournament:report.tournament,editionId:'TEST_EDITION',reviewReference:'synthetic-fixture-review'}};
test('explicit fixture and inventory yield eight candidate rows, not DB writes',()=>{
 const v=previewPerformanceImport(report,opts);assert.equal(v.status,'READY_FOR_SCHEMA_REVIEW');assert.equal(v.rows.length,8);assert.equal(v.unresolved.length,37);assert.equal(v.writesPerformed,0);
 assert.ok(v.rows.every(r=>r.minutes===null&&r.assists===null));
 assert.equal(v.rows.find(r=>r.playerId==='PLY_000038').appeared,false);
});
test('missing or mismatched fixture blocks all writes',()=>{
 for(const fixture of [null,{...opts.fixture,sourceReference:'other'},{...opts.fixture,homeName:'other'},{...opts.fixture,awayClubId:'TEST_HOME'},{...opts.fixture,date:'2026-09-21'},{...opts.fixture,season:'2025/26'},{...opts.fixture,tournament:999},{...opts.fixture,editionId:null}]){
 const v=previewPerformanceImport(report,{...opts,fixture});assert.equal(v.status,'BLOCKED');assert.deepEqual(v.rows,[]);
 }
});
test('missing canonical inventory and invalid score fail closed',()=>{
 assert.equal(previewPerformanceImport(report,{...opts,knownPlayerIds:[]}).status,'BLOCKED');
 assert.equal(previewPerformanceImport({...report,homeScore:99},opts).status,'BLOCKED');
});
test('replay produces identical payload without mutating evidence',()=>{
 const before=JSON.stringify(report);assert.deepEqual(previewPerformanceImport(report,opts),previewPerformanceImport(report,opts));assert.equal(JSON.stringify(report),before);
});
