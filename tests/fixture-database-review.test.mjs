import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewFixtureDatabaseReview} from '../application/fixture-database-review.mjs';
const fixture={reviewKey:'review-only',home:'A',away:'B',date:'2026-09-20',candidateHomeId:'a',candidateAwayId:'b',identityState:'CANDIDATES_ONLY',reasons:[],publishedReport:35};
const readiness={competitionSeasonCandidate:'edition',errors:[],fixtures:[fixture]};
const match={id:'match',competition_season_id:'edition',club_scope_id:'a',home_club_id:'a',away_club_id:'b',local_date:'2026-09-20'};
test('exact candidate pair stays unapproved and comparison is immutable',()=>{
 const before=JSON.stringify([readiness,match]),r=previewFixtureDatabaseReview(readiness,[match]);
 assert.equal(r.counts.pairCandidates,1);assert.equal(r.canImport,false);assert.equal(r.writesPerformed,0);assert.equal(r.fixtures[0].canonicalMatchId,null);
 assert.deepEqual(r.fixtures[0].reasons,['STABLE_PROVIDER_FIXTURE_LINK_REQUIRED']);assert.equal(JSON.stringify([readiness,match]),before);
});
test('wrong edition and reversed sides cannot match',()=>{
 for(const m of [{...match,competition_season_id:'other'},{...match,home_club_id:'b',away_club_id:'a'}])assert.equal(previewFixtureDatabaseReview(readiness,[m]).counts.withoutPairCandidate,1);
});
test('unresolved clubs remain unresolved and do not borrow an old identity',()=>{
 const r=previewFixtureDatabaseReview({...readiness,fixtures:[{...fixture,candidateHomeId:null,identityState:'REVIEW_REQUIRED',reasons:['home_unresolved']}]},[match]);
 assert.equal(r.counts.clubIdentityReview,1);assert.equal(r.counts.withoutPairCandidate,1);assert.deepEqual(r.unreferencedDatabaseMatches,['match']);
});
test('date change, unknown date and duplicate pair are explicit review gates',()=>{
 assert.equal(previewFixtureDatabaseReview(readiness,[{...match,local_date:'2026-09-21'}]).counts.dateDifferences,1);
 assert.ok(previewFixtureDatabaseReview(readiness,[{...match,local_date:null}]).fixtures[0].reasons.includes('DATABASE_DATE_UNKNOWN'));
 assert.equal(previewFixtureDatabaseReview(readiness,[match,{...match,id:'other'}]).counts.ambiguousPairs,1);
});
test('invalid database scope and repeated IDs cannot yield import approval',()=>{
 const r=previewFixtureDatabaseReview(readiness,[match,{...match,club_scope_id:'foreign'}]);
 assert.ok(r.errors.includes('INVALID_OR_DUPLICATE_DATABASE_MATCH_ID'));assert.ok(r.errors.includes('INVALID_DATABASE_CLUB_SCOPE:match'));assert.equal(r.canImport,false);
 assert.throws(()=>previewFixtureDatabaseReview({},[]),/REVIEW_INPUT_REQUIRED/);
});
