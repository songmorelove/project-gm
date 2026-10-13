import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyReportRevision,projectPostMatch,reportScope} from '../application/post-match-revisions.mjs';
const real=()=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/round4-card-1/report.json',import.meta.url),'utf8'));
const review={reviewReference:'local-reviewed-report-35'};
test('real report produces team and match-local player views without allocating identities',()=>{
 const r=real(),result=applyReportRevision({},r,review);
 assert.equal(result.status,'APPLIED');const view=projectPostMatch(result.state);
 assert.equal(view.teams.length,2);assert.equal(view.teams.find(t=>t.club===r.away).goalsFor,3);
 assert.equal(view.appearances.length,r.lineups.home.length+r.lineups.away.length);
 assert.ok(view.appearances.every(p=>p.canonicalPlayerId===null&&p.minutes===null));assert.deepEqual(view.canonicalPlayerUpdates,[]);
});
test('retry is no-change and rebuild does not double totals',()=>{
 const r=real(),a=applyReportRevision({},r,review),b=applyReportRevision(a.state,r,review);
 assert.equal(b.status,'NO_CHANGE');assert.strictEqual(b.state,a.state);assert.deepEqual(projectPostMatch(b.state),projectPostMatch(a.state));
});
test('synthetic correction replaces scorer and keeps history, not a published fact',()=>{
 const r=real(),a=applyReportRevision({},r,review),changed=structuredClone(r);
 const e=changed.events.find(e=>e.type==='goal');e.player=changed.lineups[e.side].find(p=>p.number!==e.player&&p.starter).number;
 const b=applyReportRevision(a.state,changed,{...review,expectedRevision:1});
 assert.equal(b.status,'APPLIED');assert.equal(b.state[reportScope(r)].history.length,1);
 assert.equal(projectPostMatch(b.state).appearances.reduce((n,p)=>n+p.goals,0),3);
 assert.equal(a.state[reportScope(r)].revision,1);
});
test('stale correction and team identity changes are rejected without mutation',()=>{
 const r=real(),a=applyReportRevision({},r,review),changed={...r,venue:'SYNTHETIC TEST'};
 assert.equal(applyReportRevision(a.state,changed,review).status,'CONFLICT');
 assert.equal(applyReportRevision(a.state,{...r,home:'SYNTHETIC CLUB'},{...review,expectedRevision:1}).status,'CONFLICT');
});
test('bad score, missing selections and absent review keep prior accepted state',()=>{
 const r=real(),a=applyReportRevision({},r,review);
 for(const changed of [{...r,homeScore:9},{...r,lineups:{home:[],away:[]}}]){
  const b=applyReportRevision(a.state,changed,{...review,expectedRevision:1});assert.equal(b.status,'REVIEW_REQUIRED');assert.strictEqual(b.state,a.state);
 }
 assert.equal(applyReportRevision({},r).status,'REVIEW_REQUIRED');
});
test('date correction preserves fixture scope and does not add a match',()=>{
 const r=real(),a=applyReportRevision({},r,review);
 const b=applyReportRevision(a.state,{...r,date:'2026-09-21'},{...review,expectedRevision:1});
 assert.equal(b.status,'APPLIED');assert.equal(Object.keys(b.state).length,1);assert.ok(projectPostMatch(b.state).teams.every(t=>t.played===1));
});
test('synthetic own goal credits opponent but remains with original player',()=>{
 const r=real(),event=r.events.find(e=>e.type==='goal');
 event.type='own_goal';event.side='home';event.player=r.lineups.home.find(p=>p.starter).number;
 const result=applyReportRevision({},r,review);assert.equal(result.status,'APPLIED');
 const v=projectPostMatch(result.state);assert.equal(v.teams.find(t=>t.club===r.away).goalsFor,3);
 assert.equal(v.appearances.find(p=>p.club===r.home&&p.shirtNumber===event.player).ownGoals,1);
 assert.equal(v.appearances.reduce((n,p)=>n+p.goals,0),2);
});
test('invalid calendar date is rejected',()=>{
 assert.equal(applyReportRevision({},{...real(),date:'2026-02-30'},review).status,'REVIEW_REQUIRED');
});
