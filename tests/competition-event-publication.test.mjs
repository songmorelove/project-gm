import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCompetitionEventPublication as prepare} from '../application/competition-event-publication.mjs';
import {fingerprint} from '../application/ingestion.mjs';

const input=()=>({event:{id:'EVT_TEST_1',editionId:'CPS_TEST_1',providerNamespace:'synthetic',providerEventKey:'event-1',homeClubId:'CLB_TEST_A',awayClubId:'CLB_TEST_B',reviewReference:'SYNTHETIC TEST',evidenceSha256:'a'.repeat(64)},facts:{localDate:'2026-09-20',kickoffAt:null,venueName:null,status:'SCHEDULED',homeScore:null,awayScore:null},reviewReference:'SYNTHETIC TEST',expectedRevision:0,expectedHash:null});
const state=i=>({event:{identity:i.event,published:true},revisions:[{revision:1,published:true,facts:i.facts,contentHash:fingerprint(i.facts)}],linkedReports:false});

test('event preparation preserves unknowns, allocates no identity and does not mutate input',()=>{
  const i=input(),copy=structuredClone(i),result=prepare(i);
  assert.equal(result.status,'READY');assert.equal(result.command.revision,1);
  assert.deepEqual(result.command.facts,i.facts);assert.deepEqual(i,copy);
  assert.equal(result.command.event.id,'EVT_TEST_1');
});
test('repeated publication is no-change; correction needs exact revision/hash',()=>{
  const i=input(),s=state(i);assert.equal(prepare(i,s).status,'NO_CHANGE');
  const correction={...i,facts:{...i.facts,status:'FINISHED',homeScore:0,awayScore:3}};
  assert.equal(prepare(correction,s).status,'CONFLICT');
  const accepted=prepare({...correction,expectedRevision:1,expectedHash:s.revisions[0].contentHash},s);
  assert.equal(accepted.status,'READY');assert.equal(accepted.command.revision,2);
  assert.equal(accepted.command.insertEvent,false);
});
test('a correction can restore older facts as a new revision, not resurrect stale row',()=>{
  const i=input(),s=state(i),oldHash=s.revisions[0].contentHash;
  s.revisions[0].published=false;
  const postponed={...i.facts,status:'POSTPONED',localDate:null};
  s.revisions.push({revision:2,published:true,facts:postponed,contentHash:fingerprint(postponed)});
  const p=prepare({...i,expectedRevision:2,expectedHash:fingerprint(postponed)},s);
  assert.equal(p.status,'READY');assert.equal(p.command.revision,3);assert.equal(p.command.contentHash,oldHash);
});
test('unknown score, malformed calendar, planned lineup and mismatched kickoff fail closed',()=>{
  for(const patch of [{status:'FINISHED'},{homeScore:0},{localDate:'2026-02-30'},{kickoffAt:'2026-09-20T20:00:00Z'}, {plannedXI:[]},{homeScore:-1,awayScore:0,status:'FINISHED'}]){
    const i=input();i.facts={...i.facts,...patch};assert.equal(prepare(i).status,'BLOCKED');
  }
  const i=input();i.facts.kickoffAt='2026-09-20T19:00:00+07:00';
  assert.equal(prepare(i).command.facts.kickoffAt,'2026-09-20T12:00:00.000Z');
});
test('same name, date or corrected result cannot reassign event/provider/team identity',()=>{
  for(const patch of [{id:'EVT_OTHER'},{providerEventKey:'event-2'},{homeClubId:'CLB_OTHER'},{editionId:'CPS_OTHER'}]){
    const i=input();assert.equal(prepare({...i,event:{...i.event,...patch}},state(i)).status,'CONFLICT');
  }
  const i=input();i.event.homeClubId=i.event.awayClubId;assert.equal(prepare(i).status,'BLOCKED');
});
test('withdrawn, ambiguous, corrupt and pending draft histories need review',()=>{
  const i=input();
  for(const change of [s=>s.event.published=false,s=>s.revisions[0].published=false,s=>s.revisions.push({...s.revisions[0],revision:2}),s=>s.revisions[0].contentHash='b'.repeat(64)]){
    const s=state(i);change(s);assert.equal(prepare(i,s).status,'BLOCKED');
  }
  const s=state(i);s.revisions.push({...s.revisions[0],revision:2,published:false});
  assert.equal(prepare({...i,facts:{...i.facts,status:'POSTPONED'},expectedRevision:1,expectedHash:s.revisions[0].contentHash},s).status,'BLOCKED');
});
test('linked report blocks isolated event changes until atomic report workflow is used',()=>{
  const i=input(),s=state(i);s.linkedReports=true;
  assert.equal(prepare(i,s).status,'NO_CHANGE');
  const p=prepare({...i,facts:{...i.facts,status:'POSTPONED'},expectedRevision:1,expectedHash:s.revisions[0].contentHash},s);
  assert.deepEqual(p.issues,['LINKED_REPORT_REQUIRES_ATOMIC_REPORT_WORKFLOW']);
});
test('missing review evidence and invalid expected tokens cannot become a publication command',()=>{
  for(const patch of [{reviewReference:''},{expectedRevision:1},{expectedHash:'x'},{expectedRevision:-1},{extra:true}])assert.equal(prepare({...input(),...patch}).status,'BLOCKED');
  const i=input();delete i.event.providerEventKey;assert.equal(prepare(i).status,'BLOCKED');
});

test('invalid provider timestamp returns BLOCKED instead of throwing inside refinement',()=>{
  for(const kickoffAt of ['not-a-date','2026-13-01T12:00:00Z','2026-09-20T99:99:99Z','2026-09-20T12:00:00+99:99','']){
    const i=input();i.facts.kickoffAt=kickoffAt;
    assert.equal(prepare(i).status,'BLOCKED');
  }
});

test('malformed stored containers and revision rows fail closed without throwing',()=>{
  const i=input();
  for(const stored of [null,false,[],{}, {...state(i),event:false},{...state(i),event:[]},{...state(i),revisions:[null]},{...state(i),revisions:[false]},{...state(i),revisions:[[]]}]){
    assert.equal(prepare(i,stored).status,'BLOCKED');
  }
});
