import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,basename,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {planEditionFoundation} from '../scripts/plan-edition-foundation.mjs';
import {loadEditionFoundationPlan} from '../scripts/preview-edition-foundation.mjs';

const base = 'data-staging/thai-league-2/2025-26/';
const reviewPath = base + 'edition-208-foundation-review-20261010.json';
const read = name => JSON.parse(readFileSync(base + name));
const inputs = () => [read('edition-208-foundation-review-20261010.json'),
  read('edition-208-foundation-observation-20261010.json'),
  read('edition-208-foundation-provider-observation-20261010.json')];
const total = rows => Object.values(rows).reduce((n,rows) => n+rows.length,0);
function rejected(change) {
  const args=inputs(); change(...args);
  let result;
  try { result=planEditionFoundation(...args); }
  catch (error) { assert.ok(error instanceof Error); return; }
  assert.ok(result.conflicts.length > 0, 'Altered input must not produce a clean delta');
  assert.equal(result.canImport,false);
}

test('frozen reviewed proposal yields 66 additive rows and no execution authority', () => {
  const result=loadEditionFoundationPlan(reviewPath);
  assert.equal(result.status,'OFFLINE_FOUNDATION_DELTA_NOT_APPROVAL');
  assert.equal(result.canImport,false);
  assert.equal(result.writesPerformed,0);
  assert.deepEqual(result.conflicts,[]);
  assert.equal(total(result.insertRows),66);
  assert.equal(total(result.noopRows),0);
  assert.equal(Object.keys(result.inputSha256).length,6);
  assert.deepEqual(Object.fromEntries(Object.entries(result.insertRows).filter(([,v])=>v.length).map(([k,v])=>[k,v.length])), {
    sourceRecords:2,evidence:20,footballSeasons:1,competitionSeasons:1,editionDetails:1,
    clubs:1,clubDetails:2,clubAliases:2,participants:18,participantEvidence:18,
  });
});

test('pure planner is deterministic and leaves review/provider/canonical inputs unchanged', () => {
  const args=inputs(), before=structuredClone(args);
  assert.deepEqual(planEditionFoundation(...args),planEditionFoundation(...args));
  assert.deepEqual(args,before);
});

test('previous season is not a workspace season or current-year edition', () => {
  const {insertRows:r}=planEditionFoundation(...inputs());
  assert.deepEqual(r.footballSeasons.map(s=>[s.label,s.start_year,s.end_year]),[['2025/26',2025,2026]]);
  assert.equal(r.competitionSeasons[0].season_id,null);
  assert.equal(r.competitionSeasons[0].competition_id,'CMP_ENG008_001');
  assert.equal(r.editionDetails[0].expected_participants,18);
  assert.equal(r.editionDetails[0].unresolved_count,0);
  assert.equal(r.participantEvidence.length,18);
  assert.ok(r.participants.every(p=>p.data_status==='Public'));
});

test('only Trat is new; SBT gets historical details without global provider alias or CC resolution', () => {
  const {insertRows:r}=planEditionFoundation(...inputs());
  assert.deepEqual(r.clubs.map(c=>[c.id,c.name]),[['CLB_PIPE03_TRAT','Trat FC']]);
  assert.deepEqual(r.clubDetails.map(c=>c.club_id).sort(),['CLB_ENG008_014','CLB_PIPE03_TRAT']);
  assert.ok(r.clubAliases.every(a=>a.provider_namespace===null&&a.source_entity_id===null));
  assert.ok(r.clubDetails.every(d=>!d.official_name.includes('CC')));
});

test('participant ordinals follow provider team ID, never league position', () => {
  const [review,snapshot,provider]=inputs();
  const result=planEditionFoundation(review,snapshot,provider);
  const ordered=review.clubDecisions.toSorted((a,b)=>a.tournamentTeamId-b.tournamentTeamId);
  assert.deepEqual(result.insertRows.participants.map(p=>[p.club_id,p.ordinal]),ordered.map((c,i)=>[c.canonicalClubId,i+1]));
});

test('exact complete replay is a no-op rather than another 66 rows', () => {
  const args=inputs(), first=planEditionFoundation(...args);
  for(const [key,rows] of Object.entries(first.insertRows)) args[1].observation[key].push(...structuredClone(rows));
  const replay=planEditionFoundation(...args);
  assert.deepEqual(replay.conflicts,[]);
  assert.equal(total(replay.insertRows),0);
  assert.equal(total(replay.noopRows),66);
  assert.equal(replay.canImport,false);
});

test('partial prior application needs reconciliation, not automatic completion', () => rejected((...args)=>{
  const first=planEditionFoundation(...args);
  args[1].observation.sourceRecords.push(first.insertRows.sourceRecords[0]);
}));

const failures = [
  ['foreign project',(_r,s)=>{s.projectId='production-other';}],
  ['writable transaction',(_r,s)=>{s.observation.readOnly='off';}],
  ['missing complete-table declaration',(_r,s)=>{delete s.scope.completeTables.clubAliases;}],
  ['missing actual aliases',(_r,s)=>{delete s.observation.clubAliases;}],
  ['truncated alias inventory',(_r,s)=>{s.observation.clubAliases=[];}],
  ['missing baseline completeness counts',(r)=>{delete r.baselineCounts;}],
  ['future canonical observation',(_r,s)=>{s.observation.observedAt='2099-10-09T22:24:03Z';s.observedOn='2099-10-10';}],
  ['wrong Bangkok observation date',(_r,s)=>{s.observedOn='2026-10-09';}],
  ['wrong observation timezone',(_r,s)=>{s.observedTimezone='UTC';}],
  ['wrong edition',(_r,_s,p)=>{p.tournament.id=226;}],
  ['wrong season',(_r,_s,p)=>{p.seasonLabel='2026/27';}],
  ['wrong provider source scope',(_r,_s,p)=>{p.participantSource.url=p.participantSource.url.replace('208','226');}],
  ['untrusted provider host',(_r,_s,p)=>{p.participantSource.url=p.participantSource.url.replace('competition.tl.prod.c0d1um.io','example.org');}],
  ['missing participant',(_r,_s,p)=>{p.participants.pop();}],
  ['duplicate provider club',(_r,_s,p)=>{p.participants[1].club_id=p.participants[0].club_id;}],
  ['duplicate team ID',(_r,_s,p)=>{p.participants[1].id=p.participants[0].id;}],
  ['missing reviewed decision',(r)=>{r.clubDecisions.pop();}],
  ['duplicate canonical target',(r)=>{r.clubDecisions[1].canonicalClubId=r.clubDecisions[0].canonicalClubId;}],
  ['wrong Bangkok club',(r)=>{r.clubDecisions.find(d=>d.providerClubId===27).canonicalClubId='CLB_ENG013_005';}],
  ['CC continuity approval',(r)=>{r.crossSeasonRenameApproved=true;}],
  ['global provider alias approval',(r)=>{r.globalProviderAliasesApproved=true;}],
  ['SBT source changed to CC',(_r,_s,p)=>{p.participants.find(p=>p.club_id===63).name_en='MAHASARAKHAM CC FC';}],
  ['duplicate semantic season label',(_r,s)=>{s.observation.footballSeasons.push({id:'FSE_OTHER',label:'2025/26',start_year:2025,end_year:2026,evidence_id:'EVD_ENG013_T2'});}],
  ['duplicate semantic season years',(_r,s)=>{s.observation.footballSeasons.push({id:'FSE_OTHER',label:'2025/2026',start_year:2025,end_year:2026,evidence_id:'EVD_ENG013_T2'});}],
  ['existing Trat identity by alias',(_r,s)=>{s.observation.clubAliases.push({id:'ALS_OTHER_TRAT',club_id:'CLB_ENG013_064',name:'ตราด เอฟซี',locale:'th',provider_namespace:null,source_entity_id:null,evidence_id:'EVD_ENG013_T2'});}],
  ['reviewed club name drift',(_r,s)=>{s.observation.clubs.find(c=>c.id==='CLB_ENG008_015').name='Chiangmai FC';}],
  ['retained Thai identity drift',(_r,s)=>{s.observation.clubDetails.find(c=>c.club_id==='CLB_ENG008_015').official_name='เชียงใหม่ เอฟซี';}],
];
for (const [name,change] of failures) test('rejects '+name,()=>rejected(change));

test('changed same-key proposed row is a conflict', () => rejected((...args)=>{
  const first=planEditionFoundation(...args);
  args[1].observation.sourceRecords.push({...first.insertRows.sourceRecords[0],source_name:'Different source'});
}));

test('retained SQL is exactly the read-only query executed for the canonical snapshot', () => {
  const snapshot=inputs()[1];
  assert.equal(snapshot.executedQuery.trim(),readFileSync(snapshot.executedQueryFile,'utf8').trim());
  assert.match(snapshot.executedQuery,/BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;/);
  assert.match(snapshot.executedQuery,/ROLLBACK;\s*$/);
  assert.doesNotMatch(snapshot.executedQuery,/\b(INSERT|UPDATE|DELETE|GRANT|CREATE|ALTER|DROP)\b/);
});

// Disposable JSON fixtures only. Cleanup is restricted to this test-created temp directory.
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'project-gm-foundation-plan-'));
  assert.equal(resolve(join(root,'..')),resolve(tmpdir()));
  assert.ok(basename(root).startsWith('project-gm-foundation-plan-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const review=inputs()[0];
  for(const ref of Object.values(review.inputs)) {
    const bytes=readFileSync(ref.path);ref.path=basename(ref.path);writeFileSync(join(root,ref.path),bytes);
  }
  const save=()=>writeFileSync(join(root,'review.json'),JSON.stringify(review));
  const edit=(key,change,resign=false)=>{
    const ref=review.inputs[key],path=join(root,ref.path),value=JSON.parse(readFileSync(path));change(value);
    const bytes=JSON.stringify(value);writeFileSync(path,bytes);
    if(resign)ref.sha256=createHash('sha256').update(bytes).digest('hex');
    save();
  };
  save();return {root,review,edit,save};
}

test('loader rejects a changed provider artifact even if valid JSON', t=>{
  const f=fixture(t);f.edit('provider',p=>{p.participants[0].name_en='Different';});
  assert.throws(()=>loadEditionFoundationPlan('review.json',f.root),/INPUT_CHECKSUM_MISMATCH_provider/);
});
test('loader rejects a rehashed retained-identity misbinding', t=>{
  const f=fixture(t);f.edit('retainedParticipants',p=>{p.participants.find(p=>p.id==='OBS_ENG013_022').clubId='CLB_ENG013_005';},true);
  assert.throws(()=>loadEditionFoundationPlan('review.json',f.root),/RETAINED_IDENTITY_MISMATCH/);
});
test('loader rejects inventing a current CC continuity decision', t=>{
  const f=fixture(t);f.edit('mahasarakhamReview',p=>{p.canonicalMappingApplied=true;},true);
  assert.throws(()=>loadEditionFoundationPlan('review.json',f.root),/PRIOR_SBT_REVIEW_BOUNDARY_CHANGED/);
});
test('loader rejects provider participants diverging from the retained complete inventory', t=>{
  const f=fixture(t);f.edit('inventory',p=>{p.participants[0].club_id=999;},true);
  assert.throws(()=>loadEditionFoundationPlan('review.json',f.root),/INVENTORY_PARTICIPANT_DRIFT/);
});
