import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewFixtureCrosswalk} from '../application/fixture-crosswalk-preview.mjs';
import {reportScope} from '../application/post-match-revisions.mjs';
const report={season:'2026/27',tournament:226,sourceMatchNumber:35,home:'Home',away:'Away',date:'2026-09-20'};
const edition={id:'TEST_EDITION',season:report.season,tournament:226,reviewReference:'TEST_REVIEW'};
const clubMappings=['home','away'].map(side=>({sourceName:report[side],season:report.season,tournament:226,status:'REVIEWED',clubId:side,reviewReference:'TEST_REVIEW'}));
const match={id:'TEST_MATCH',editionId:edition.id,homeClubId:'home',awayClubId:'away',sourceReference:reportScope(report),date:report.date,reviewReference:'TEST_REVIEW'};
const options={edition,clubMappings,matches:[match]};
test('exact independently reviewed identity resolves without writes',()=>{
 const before=JSON.stringify(options),v=previewFixtureCrosswalk(report,options);
 assert.equal(v.status,'MATCHED_REVIEWED');assert.equal(v.fixture.matchId,'TEST_MATCH');assert.equal(v.writesPerformed,0);assert.equal(JSON.stringify(options),before);
});
test('candidate names, wrong edition and duplicate mappings do not become identities',()=>{
 for(const o of [{...options,edition:null},{...options,edition:{...edition,season:'2025/26'}},{...options,clubMappings:clubMappings.map(m=>({...m,status:'CANDIDATE'}))},{...options,clubMappings:[...clubMappings,clubMappings[0]]}])assert.equal(previewFixtureCrosswalk(report,o).fixture,null);
});
test('missing match, unlinked pair and changed date require distinct review',()=>{
 for(const [matches,issue] of [[[],'CANONICAL_MATCH_MISSING'],[[{...match,sourceReference:null}],'SOURCE_REFERENCE_REVIEW_REQUIRED'],[[{...match,date:'2026-09-21'}],'RESCHEDULE_REVIEW_REQUIRED']])assert.deepEqual(previewFixtureCrosswalk(report,{...options,matches}).issues,[issue]);
});
test('source references cannot migrate to another edition or reversed teams',()=>{
 for(const m of [{...match,editionId:'OTHER'},{...match,homeClubId:'away',awayClubId:'home'}])assert.deepEqual(previewFixtureCrosswalk(report,{...options,matches:[m]}).issues,['SOURCE_REFERENCE_SCOPE_CONFLICT']);
});
test('duplicate source identity and same club on both sides fail closed',()=>{
 assert.deepEqual(previewFixtureCrosswalk(report,{...options,matches:[match,{...match,id:'OTHER'}]}).issues,['DUPLICATE_SOURCE_REFERENCE']);
 assert.deepEqual(previewFixtureCrosswalk(report,{...options,clubMappings:clubMappings.map(m=>({...m,clubId:'same'}))}).issues,['SAME_CANONICAL_CLUB']);
});
