import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareNextBatchIdentityReview as prepare} from '../application/next-batch-identity-review.mjs';
import {loadNextBatchIdentityReview} from '../scripts/preview-next-batch-identities.mjs';
import {checkNextProviderEvents,loadNextProviderEvents} from '../scripts/check-next-provider-events.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+name,import.meta.url),'utf8'));
const report=read('round2-card-26/report.json');
const player=()=>({id:'PLY_000031',club:report.home,season:report.season,shirtNumber:5,names:['EVSON PATRICIO VASCONCELOS DO NASCIMENTO'],reference:'TEST_REFERENCE'});
test('four archived reports yield 176 selections and only review candidates',()=>{
  const r=loadNextBatchIdentityReview();assert.equal(r.selectionCount,176);assert.equal(r.referenceInventoryCount,75);
  assert.deepEqual(r.summaries.map(v=>v.exactCandidates),[13,36,13,12]);assert.equal(r.distinctNameClubObservations,115);
  assert.equal(r.uniquePeopleCount,null);assert.deepEqual(r.canonicalBindings,[]);assert.ok(r.rows.every(v=>v.canonicalPlayerId===null&&!v.canImport));
});
test('same name/shirt never approves identity and shirt difference remains visible',()=>{
  const p=player();p.shirtNumber=99;const row=prepare([report],[p]).rows.find(v=>v.shirtNumber===5&&v.side==='home');
  assert.equal(row.status,'EXACT_NAME_CANDIDATE_REQUIRES_REVIEW');assert.equal(row.candidates[0].shirtAgrees,false);assert.equal(row.canonicalPlayerId,null);
});
test('club and season boundaries cannot be bypassed by an exact name',()=>{
  const p=player();p.club='OTHER';const r=prepare([report],[p]);assert.equal(r.rows.find(v=>v.shirtNumber===5&&v.side==='home').status,'OTHER_CLUB_NAME_REQUIRES_REVIEW');
  p.season='2025/26';assert.ok(prepare([report],[p]).rows.every(v=>v.candidates.length===0&&v.otherClubCandidates.length===0));
});
test('duplicate names are ambiguous; duplicate IDs/reports and malformed data rejected',()=>{
  const p=player();assert.ok(prepare([report],[p,{...p,id:'PLY_000032'}]).rows.some(v=>v.status==='AMBIGUOUS_NAME_REQUIRES_REVIEW'));
  assert.throws(()=>prepare([report],[p,p]),/INVENTORY/);assert.throws(()=>prepare([report,report],[p]),/DUPLICATE_REPORT/);
  for(const r of [null,{}, {...report,events:[null]}])assert.throws(()=>prepare([r],[p]),/INVALID_REPORT/);
});
test('repeated observations are not counted as unique people or merged across clubs',()=>{
  const r2=structuredClone(report);r2.sourceMatchNumber=999;
  const r=prepare([report,r2],[player()]);assert.equal(r.selectionCount,92);assert.equal(r.distinctNameClubObservations,46);assert.equal(r.uniquePeopleCount,null);
  assert.ok(r.groups.every(g=>g.reportReferences.length===2));
});
test('real API IDs are distinct from report numbers and remain non-importable',()=>{
  const r=loadNextProviderEvents();assert.deepEqual(r.entries.map(v=>[v.sourceMatchNumber,v.providerFixtureKey]),[[6,'37655'],[10,'37669'],[20,'37677'],[29,'37686']]);
  assert.equal(r.canImport,false);assert.ok(r.entries.every(v=>v.canonicalEventId===null));
});
test('provider drift, duplicate IDs, wrong tournament, partial page and reversed teams fail',()=>{
  const original=read('next-provider-event-observations.json'),review=read('next-event-header-review.json');
  for(const mutate of [o=>o.feed.results[0].home_goal_count=99,o=>o.feed.results[0].id=o.feed.results[1].id,o=>o.feed.results[0].tournament_id=224,o=>o.feed.next='next',o=>o.feed.results[0].home_team=o.feed.results[0].away_team,o=>o.feed.results[0].is_cancel=true,o=>o.discovery.selectedSeason='2025/2026',o=>o.feed.results[0].home_team_name_en='Police Tero FC']){
    const o=structuredClone(original);mutate(o);assert.throws(()=>checkNextProviderEvents(o,review));
  }
});

test('fresh report 29 differs only by one PDF creation timestamp; original lineage preserved',()=>{
  const evidence=read('match-29/report-refresh-review.json');
  const bytes=name=>readFileSync(new URL('../data-staging/thai-league-2/2026-27/match-29/'+name,import.meta.url));
  const a=bytes(evidence.archivedFile),b=bytes(evidence.refreshedFile);
  assert.equal(createHash('sha256').update(a).digest('hex'),evidence.archivedSha256);
  assert.equal(createHash('sha256').update(b).digest('hex'),evidence.refreshedSha256);
  assert.equal(a.length,evidence.bytesEach);assert.equal(b.length,evidence.bytesEach);
  const old=a.toString('latin1');assert.equal(old.split(evidence.archivedCreationDate).length-1,1);
  assert.equal(old.replace(evidence.archivedCreationDate,evidence.refreshedCreationDate),b.toString('latin1'));
  const doc=read('match-29/report.json').lineage.documents.find(d=>d.filename===evidence.archivedFile);
  assert.equal(doc.sha256,evidence.archivedSha256);assert.equal(doc.urlStatus,'LEGACY_DIRECT_URL_NOT_RECORDED');
});
