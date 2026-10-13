import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fingerprint} from '../application/ingestion.mjs';
import {reportScope,projectPostMatch} from '../application/post-match-revisions.mjs';
import {match35Identities} from '../application/reviewed-match-identities.mjs';
import {preparePublicMatchEnrichment as prepare} from '../application/public-match-enrichment.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
const hash=fingerprint(report),source=reportScope(report);
const current={report,reportHash:hash,sourceReference:source,revision:1,readerClubId:'CLB_POLICE_TERO',reviewReference:'TEST'};
const projection=projectPostMatch({[source]:{report,hash,revision:1}},match35Identities).appearances.filter(p=>p.canonicalPlayerId);
const opts={current,expectedRevision:1,expectedHash:hash,readerClubId:'CLB_POLICE_TERO',bindings:match35Identities,knownPlayerIds:match35Identities.map(b=>b.canonicalPlayerId),existingPerformances:projection.slice(0,4),reviewReference:'TEST_ADDITIVE_REVIEW'};
test('unchanged report can add only newly reviewed identities, without a report revision',()=>{
 const before=JSON.stringify(opts),p=prepare(opts);assert.equal(p.status,'READY');assert.equal(p.revision,1);assert.equal(p.reportHash,hash);assert.equal(p.inserts.length,4);assert.equal(JSON.stringify(opts),before);
 assert.ok(p.inserts.every(p=>p.identityReview.enrichmentReviewReference==='TEST_ADDITIVE_REVIEW'));
});
test('replay is a no-op; partial bindings never delete existing history',()=>{
 assert.equal(prepare({...opts,existingPerformances:projection}).status,'NO_CHANGE');
 assert.equal(prepare({...opts,bindings:[]}).status,'NO_CHANGE');
});
test('stale hash, revision, unknown identities and wrong audience fail closed',()=>{
 for(const change of [{expectedHash:'other'},{expectedRevision:2},{knownPlayerIds:[]},{readerClubId:'OTHER'},{reviewReference:''}]){const r=prepare({...opts,...change});assert.equal(r.status,'BLOCKED');assert.deepEqual(r.inserts,[]);}
});
test('altered existing facts or identity cannot be overwritten by enrichment',()=>{
 for(const change of [{goals:999},{canonicalPlayerId:'PLY_999999'}])assert.equal(prepare({...opts,existingPerformances:[{...projection[0],...change}]}).status,'BLOCKED');
});
test('duplicate existing player rows block the entire batch',()=>{
 assert.equal(prepare({...opts,existingPerformances:[projection[0],projection[0]]}).status,'BLOCKED');
});

test('malformed tokens and invalid explicit bindings do not masquerade as successful replay',()=>{
 for(const change of [{expectedRevision:0},{expectedRevision:1.5},{reviewReference:42},{bindings:null},{bindings:[null]},{existingPerformances:[null]},{bindings:[{...match35Identities[0],reportedName:'DIFFERENT'}]},{bindings:[match35Identities[0],match35Identities[0]]},{bindings:[{...match35Identities[0],fixtureReference:'OTHER'}]}]){
  const result=prepare({...opts,...change});assert.equal(result.status,'BLOCKED');assert.deepEqual(result.inserts,[]);
 }
});
