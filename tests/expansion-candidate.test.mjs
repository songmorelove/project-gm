import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprint} from '../application/ingestion.mjs';
import {prepareCombinedMatchPublication} from '../application/combined-match-publication.mjs';
import {prepareExpansionCandidate,loadExpansionCandidateEvidence,expansionSnapshotHash} from '../scripts/prepare-expansion-candidate.mjs';
import {checkExpansionPreflight} from '../validation/pipe03-expansion-preflight.mjs';
import {readFileSync} from 'node:fs';
const fixture=()=>loadExpansionCandidateEvidence();
function repin(v){v.snapshot.fingerprint=expansionSnapshotHash(v.snapshot);v.decisions.canonicalObservationHash=v.snapshot.fingerprint;v.decisions.providerReferenceHash=fingerprint(v.provider);v.decisions.providerEventHash=fingerprint(v.feed);return v;}
test('bounded candidate uses existing combined planner: four events, 80 selections, zero new identities',()=>{
 const r=prepareExpansionCandidate();assert.equal(r.canImport,false);assert.equal(r.writesPerformed,0);
 assert.deepEqual(r.manifest.delta,{events:4,eventRevisions:4,reportRevisions:4,performances:80,links:4,players:0,clubs:0,privateFixtures:0,coachingRecords:0,audienceChanges:0});
 assert.deepEqual(r.manifest.events.map(e=>e.performanceCount),[21,19,21,19]);
 assert.deepEqual(r.manifest.events.map(e=>e.providerKey),['37658','37654','37661','37674']);
 assert.ok(r.inputs.every(i=>i.eventPublication.expectedRevision===0&&i.reportPublication.expectedHash===null));
});
test('42 people project to 57 appearances and 23 unused substitutes, preserving unknown values',()=>{
 const v=fixture(),r=prepareExpansionCandidate(v),ps=r.inputs.flatMap(i=>prepareCombinedMatchPublication(i,undefined,v.snapshot.players.map(p=>p.id)).command.performances);
 assert.equal(new Set(ps.map(p=>p.canonicalPlayerId)).size,42);assert.equal(ps.filter(p=>p.appeared).length,57);assert.equal(ps.filter(p=>!p.appeared).length,23);
 assert.ok(ps.every(p=>p.minutes===null&&p.assists===null));
});
test('candidate and evidence are deterministic without modifying source objects',()=>{
 const v=fixture(),before=structuredClone(v),r=prepareExpansionCandidate(v);assert.deepEqual(prepareExpansionCandidate(v),r);assert.deepEqual(v,before);
});
test('frozen manifest is exactly the candidate rehearsed in validation, without import authority',()=>{
 const base=new URL('../data-staging/thai-league-2/2026-27/',import.meta.url);
 const frozen=JSON.parse(readFileSync(new URL('expansion-publication-candidate.json',base),'utf8'));
 const receipt=JSON.parse(readFileSync(new URL('expansion-validation-result.json',base),'utf8'));
 const actual=prepareExpansionCandidate();assert.deepEqual(frozen.manifest,actual.manifest);assert.equal(frozen.manifestHash,actual.manifestHash);
 assert.equal(receipt.candidateManifestHash,actual.manifestHash);assert.equal(receipt.canImport,false);assert.equal(receipt.durableWrites,0);
});
test('changed snapshot, provider reference and fresh event facts invalidate pinned review',()=>{
 for(const mutate of [v=>v.snapshot.players[0].name='OTHER',v=>v.provider.teams[0].club_id=999,v=>v.feed.records[0].home_goal_count=1]){
  const v=fixture();mutate(v);assert.throws(()=>prepareExpansionCandidate(v),/EVIDENCE_DRIFT/);
 }
});
test('wrong edition, year or participant evidence fails even in an amended review',()=>{
 for(const mutate of [v=>v.provider.tournament[0].season=32,v=>v.snapshot.editions[0].label='2025/26',v=>v.snapshot.participants[0].competition_season_id='OTHER',v=>v.snapshot.evidence[0].verification='Unverified']){
  const v=fixture();mutate(v);assert.throws(()=>prepareExpansionCandidate(repin(v)),/EDITION|CLUB_MAPPING|EVIDENCE_MISSING/);
 }
});
test('five-club mapping uses explicit IDs and Thai names, not English spelling guesses',()=>{
 const v=fixture();v.snapshot.clubs[1].official_name='different';assert.throws(()=>prepareExpansionCandidate(repin(v)),/CLUB_MAPPING/);
 const w=fixture();w.decisions.clubs[1].canonicalClubId=w.decisions.clubs[0].canonicalClubId;assert.throws(()=>prepareExpansionCandidate(w),/DUPLICATE_CLUB/);
});
test('cancelled, unapproved, reversed, different-score and missing provider records fail',()=>{
 for(const mutate of [r=>r.is_cancel=true,r=>r.is_ca_approve=false,r=>r.match_status=1,r=>r.home_goal_count=2,r=>{[r.home_team,r.away_team]=[r.away_team,r.home_team];}]){
  const v=fixture();mutate(v.feed.records[0]);assert.throws(()=>prepareExpansionCandidate(repin(v)),/PROVIDER_/);
 }
 const v=fixture();v.feed.records.pop();assert.throws(()=>prepareExpansionCandidate(repin(v)),/FEED_SCOPE/);
});
test('fresh inventory cannot silently remove or alter reviewed people',()=>{
 for(const mutate of [v=>v.snapshot.players.pop(),v=>v.snapshot.players[0].date_of_birth='1900-01-01',v=>v.snapshot.players.push(v.snapshot.players[0])]){
  const v=fixture();mutate(v);assert.throws(()=>prepareExpansionCandidate(repin(v)),/FRESH_PLAYER_DRIFT/);
 }
});
test('any existing publication component requires reconciliation, not another initial import',()=>{
 for(const key of ['events','revisions','reports','performances','links']){const v=fixture();v.snapshot[key].push({id:'existing'});assert.throws(()=>prepareExpansionCandidate(repin(v)),/RECONCILIATION/);}
});
test('report scope, proposed allocations and export keys cannot be swapped',()=>{
 let v=fixture();v.decisions.events[0].reportNumber=6;assert.throws(()=>prepareExpansionCandidate(v),/REPORT_SCOPE/);
 v=fixture();v.decisions.events[1].proposedEventId=v.decisions.events[0].proposedEventId;assert.throws(()=>prepareExpansionCandidate(v),/DUPLICATE_EVENT/);
 v=fixture();v.exports.entries[0].providerMatchKey='37654';assert.throws(()=>prepareExpansionCandidate(v),/PROVIDER_EVENT_STATE/);
});
test('preflight checks proposed IDs as well as provider/report keys and retains no write authority',()=>{
 const v=fixture(),c=prepareExpansionCandidate(v),s=structuredClone(v.snapshot);s.scope.proposedEventIds=c.manifest.events.map(e=>e.eventId);
 const r=checkExpansionPreflight(c,s);assert.equal(r.canImport,false);assert.equal(r.durableWrites,0);
 s.scope.proposedEventIds=[];assert.throws(()=>checkExpansionPreflight(c,s),/EVENT_IDS_NOT_CHECKED/);
});
test('preflight rejects collisions, drift and modified payload even after candidate preparation',()=>{
 const v=fixture(),c=prepareExpansionCandidate(v),s=structuredClone(v.snapshot);s.scope.proposedEventIds=c.manifest.events.map(e=>e.eventId);
 let changed=structuredClone(s);changed.events=[{id:c.manifest.events[0].eventId}];changed.fingerprint=expansionSnapshotHash(changed);assert.throws(()=>checkExpansionPreflight(c,changed),/COLLISION/);
 changed=structuredClone(s);changed.players[0].name='changed';changed.fingerprint=expansionSnapshotHash(changed);assert.throws(()=>checkExpansionPreflight(c,changed),/REFERENCE_DRIFT/);
 c.inputs[0].eventPublication.facts.homeScore=99;assert.throws(()=>checkExpansionPreflight(c,s),/CANDIDATE_DRIFT/);
});
