import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyReportRevision,projectPostMatch} from '../application/post-match-revisions.mjs';
import {match35Identities,linkReviewedAppearances} from '../application/reviewed-match-identities.mjs';
const report=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url),'utf8'));
const review={reviewReference:'reviewed-match35'};
const accepted=applyReportRevision({},report,review);
const project=bindings=>projectPostMatch(accepted.state,bindings);
test('only eight reviewed identities link; 37 selections remain unresolved',()=>{
 const view=project(match35Identities);
 assert.equal(view.appearances.filter(p=>p.canonicalPlayerId).length,8);
 assert.equal(view.appearances.filter(p=>!p.canonicalPlayerId).length,37);
 assert.ok(view.appearances.every(p=>p.minutes===null&&p.assists===null));
 assert.deepEqual(view.canonicalPlayerUpdates,[]);
 assert.equal(view.scope,'ACCEPTED_MATCHES_ONLY_NOT_FULL_SEASON');
});
test('no implicit linking without explicit reviewed bindings',()=>{
 assert.ok(project().appearances.every(p=>p.canonicalPlayerId===null));
});
test('duplicate, conflicting and incomplete evidence fail closed',()=>{
 const b=match35Identities[0];
 for(const bindings of [[b,b],[{...b,reportedName:'CHANGED'}],[{...b,club:'OTHER'}],[{...b,evidenceSha256:null}],[{...b,reviewReference:''}],[{...b,canonicalPlayerId:'invalid'}],[{...b,fixtureReference:'OTHER'}]]){
  assert.ok(project(bindings).appearances.every(p=>p.canonicalPlayerId===null));
 }
 const duplicateId=[b,{...match35Identities[1],canonicalPlayerId:b.canonicalPlayerId}];
 assert.ok(project(duplicateId).appearances.every(p=>p.canonicalPlayerId===null));
});
test('retry does not multiply performances and event correction keeps reviewed identity',()=>{
 const retry=applyReportRevision(accepted.state,report,review);
 assert.deepEqual(projectPostMatch(retry.state,match35Identities),project(match35Identities));
 const changed=structuredClone(report);
 const event=changed.events.find(e=>e.type==='goal');event.side='away';event.player=7;
 const correction=applyReportRevision(accepted.state,changed,{...review,expectedRevision:1});
 assert.equal(correction.status,'APPLIED');
 const view=projectPostMatch(correction.state,match35Identities);
 assert.equal(view.appearances.length,45);
 assert.equal(view.appearances.find(p=>p.canonicalPlayerId==='PLY_000035').goals,changed.events.filter(e=>e.side==='away'&&e.player===7&&['goal','penalty_goal'].includes(e.type)).length);
});
test('linking copies projections and never trusts preexisting identity fields',()=>{
 const original=project().appearances;
 const linked=linkReviewedAppearances(original,match35Identities);
 assert.ok(original.every(p=>p.canonicalPlayerId===null));
 assert.ok(linkReviewedAppearances(linked,[]).every(p=>p.canonicalPlayerId===null));
});
