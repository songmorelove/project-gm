import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareCombinedMatchPublication as prepare} from '../application/combined-match-publication.mjs';
import {committedMatch35Identities as bindings} from '../application/committed-match35-identities.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url)));
const ids=bindings.map(v=>v.canonicalPlayerId);
function input(){
  const event={id:'EVT_SYNTHETIC_COMBINED',editionId:'CPS_TEST',providerNamespace:'synthetic',providerEventKey:'test-35',homeClubId:'CLB_TEST_HOME',awayClubId:'CLB_TEST_AWAY',reviewReference:'SYNTHETIC ONLY',evidenceSha256:'a'.repeat(64)};
  return {eventPublication:{event,facts:{localDate:report.date,kickoffAt:report.date+'T11:30:00.000Z',venueName:report.venue,status:'FINISHED',homeScore:0,awayScore:3},expectedRevision:0,expectedHash:null,reviewReference:'TEST'},
    reportPublication:{report:structuredClone(report),bindings,readerClubId:'CLB_POLICE_TERO',reviewReference:'TEST',expectedRevision:0,expectedHash:null},
    mapping:{sourceReference:JSON.stringify(['thaileague',report.season,report.tournament,35]),eventId:event.id,editionId:event.editionId,homeClubId:event.homeClubId,awayClubId:event.awayClubId,reportHome:report.home,reportAway:report.away,reviewReference:'TEST CROSSWALK',evidenceSha256:'b'.repeat(64)}};
}
const first=()=>prepare(input(),undefined,ids).command;
function state(c=first()){
  return {event:{identity:c.event,published:true},revisions:[{revision:c.eventRevision,published:true,contentHash:c.eventHash,facts:c.facts}],
    report:{sourceReference:c.sourceReference,revision:c.reportRevision,readerClubId:c.readerClubId,reportHash:c.reportHash,report:c.report},performances:c.performances,
    links:[{sourceReference:c.sourceReference,reportRevision:c.reportRevision,eventId:c.event.id,eventRevision:c.eventRevision}]};
}
function correction(){const i=input(),c=first();i.reportPublication.report.events.find(e=>e.type==='goal').player=7;
  Object.assign(i.reportPublication,{expectedRevision:1,expectedHash:c.reportHash});Object.assign(i.eventPublication,{expectedRevision:1,expectedHash:c.eventHash});return i;}

test('new combined publication projects all 45 reviewed selections without identity allocation',()=>{
  const c=first();assert.ok(c);assert.equal(c.performances.length,45);assert.equal(c.writeReport,true);assert.equal(c.writeEvent,true);assert.equal(c.reportRevision,1);
});
test('attach existing report retains its exact enriched performance JSON',()=>{
  const c=first(),s=state(c),i=input();s.event=null;s.revisions=[];s.links=[];
  s.performances[0].identityReview.enrichmentReviewReference='RETAIN EXISTING EVIDENCE';
  Object.assign(i.reportPublication,{expectedRevision:1,expectedHash:c.reportHash});
  const result=prepare(i,s,ids);assert.equal(result.status,'READY');assert.equal(result.command.writeReport,false);
  assert.deepEqual(result.command.performances,s.performances);
});
test('fully linked identical retry ignores stale tokens but not missing/altered bindings',()=>{
  assert.equal(prepare(input(),state(),ids).status,'NO_CHANGE');
  const i=input();i.reportPublication.bindings=bindings.slice(1);assert.equal(prepare(i,state(),ids).status,'BLOCKED');
});
test('report-only goal correction advances both revisions and rebuilds histories',()=>{
  const v=prepare(correction(),state(),ids);assert.equal(v.status,'READY');assert.equal(v.command.eventRevision,2);assert.equal(v.command.reportRevision,2);
  assert.equal(v.command.eventHash,first().eventHash);assert.equal(v.command.performances.find(v=>v.canonicalPlayerId==='PLY_000035').goals,1);
});
test('one stale token conflicts without mutation',()=>{
  for(const part of ['eventPublication','reportPublication']){const i=correction();i[part].expectedRevision=0;i[part].expectedHash=null;assert.equal(prepare(i,state(),ids).status,'CONFLICT');}
});
test('date/time/venue/score and reviewed mapping must agree exactly',()=>{
  for(const field of ['eventId','editionId','homeClubId','awayClubId','reportHome','reportAway','sourceReference']){const i=input();i.mapping[field]='OTHER';assert.equal(prepare(i,undefined,ids).status,'BLOCKED');}
  for(const [field,value] of [['homeScore',1],['venueName','OTHER'],['kickoffAt',null],['localDate','2026-09-21']]){const i=input();i.eventPublication.facts[field]=value;assert.equal(prepare(i,undefined,ids).status,'BLOCKED');}
});
test('withdrawn, draft, mismatched link and corrupted performance fail closed',()=>{
  for(const mutate of [s=>s.event.published=false,s=>s.revisions.push({...s.revisions[0],revision:2,published:false}),s=>s.links[0].eventId='EVT_OTHER',s=>s.links[0].eventRevision=2,s=>s.performances[0].goals=99,s=>s.performances.push(s.performances[0])]){
    const s=state();mutate(s);assert.notEqual(prepare(input(),s,ids).status,'NO_CHANGE');assert.equal(prepare(input(),s,ids).command,null);
  }
});
test('audience changes, incomplete inventory and malformed reports never prepare writes',()=>{
  const i=input();i.reportPublication.readerClubId='CLB_OTHER';assert.equal(prepare(i,state(),ids).status,'BLOCKED');
  assert.equal(prepare(input(),undefined,[]).status,'BLOCKED');
  for(const v of [null,{}, {lineups:{home:[null]}}, {...report,events:[null]}]){const i=input();i.reportPublication.report=v;assert.equal(prepare(i,undefined,ids).status,'BLOCKED');}
});

test('a correction cannot conceal corrupt previous performances or an incomplete event',()=>{
  const s=state();s.performances[0].goals=999;
  assert.deepEqual(prepare(correction(),s,ids).issues,['STORED_PERFORMANCE_FACTS_MISMATCH']);
  const missing=state();missing.revisions=[];missing.links=[];
  assert.equal(prepare(input(),missing,ids).status,'BLOCKED');
});
test('venue correction must update both facts, and leaves input immutable',()=>{
  const i=correction();i.reportPublication.report.venue='SYNTHETIC CORRECTION';i.eventPublication.facts.venueName='SYNTHETIC CORRECTION';
  const copy=structuredClone(i),r=prepare(i,state(),ids);assert.equal(r.status,'READY');assert.equal(r.command.eventRevision,2);
  r.command.report.venue='MUTATED PLAN';assert.deepEqual(i,copy);
});
