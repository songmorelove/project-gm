// Card watch (application/discipline.ts), the numbers coaches use to pick a team: yellow-card thresholds, sending-offs,
// bans served by later league matches, and the edge cases a developer review found untested (12 Nov 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../application/discipline.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const RULES={leagues:{T2:{status:'reported',sources:[],cards:{yellowBans:[{at:4,matches:1},{at:8,matches:1}],redCardMinimumBan:1,status:'reported',sources:[]}}}};
const d={};
new Function('require','exports',js)(n=>{if(n.endsWith('competition-rules.json'))return {__esModule:true,default:RULES};throw Error(n);},d);

const CLUB='Police Tero FC',OPP=['A FC','B FC','C FC','D FC','E FC','F FC','G FC'];
const fixture=(date,i,score)=>({date,home:CLUB,away:OPP[i],homeScore:score?.[0]??null,awayScore:score?.[1]??null,eventStatus:score?'FINISHED':'FIXTURE'});
const league=(matches)=>({tournament:226,matches});
const sheet=(people)=>({home:people.map(([number,name])=>({number,name,nameTh:null})),away:[]});
const report=(date,i,events,people=[[9,'PEDRO HENRIQUE'],[23,'THANACHAI'],[2,'SPHON']])=>({tournament:226,season:'2026/27',date,home:CLUB,away:OPP[i],homeScore:1,awayScore:0,eventsAvailable:true,
 events:events.map(([type,player,minute])=>({type,player,minute,side:'home'})),lineups:sheet(people)});
const watch=(matches,reports,club=CLUB)=>d.clubDiscipline(club,league(matches),'T2',reports,'2026/27');

test('the fourth yellow bans the next league match; the next result serves it',()=>{
 const m=[fixture('2026-10-01',0,[1,0]),fixture('2026-10-08',1,[1,0]),fixture('2026-10-15',2,[1,0]),fixture('2026-10-22',3,[1,0]),fixture('2026-10-29',4)];
 const r=[0,1,2,3].map(i=>report(m[i].date,i,[['yellow',2,10]]));
 let w=watch(m,r);
 assert.deepEqual(w.suspended.map(p=>[p.number,p.reason,p.matchesLeft]),[[2,'yellow',1]]);
 assert.equal(w.nextMatch.date,'2026-10-29');
 const served=[...m.slice(0,4),fixture('2026-10-29',4,[0,0]),fixture('2026-11-05',5)];
 w=watch(served,[...r,report('2026-10-29',4,[])]);
 assert.equal(w.suspended.length,0);
 assert.equal(w.cards.find(p=>p.number===2).toBan,4,'four more to the next threshold (8)');
});

test('three yellows are one from a ban',()=>{
 const m=[0,1,2].map(i=>fixture(`2026-10-0${i+1}`,i,[1,0])).concat(fixture('2026-10-20',3));
 const w=watch(m,m.slice(0,3).map((x,i)=>report(x.date,i,[['yellow',2,30]])));
 assert.deepEqual(w.atRisk.map(p=>p.number),[2]);
});

test('a second yellow is a sending-off; its first yellow is not added to the running total',()=>{
 const m=[fixture('2026-11-01',0,[1,0]),fixture('2026-11-07',1)];
 const w=watch(m,[report('2026-11-01',0,[['yellow',23,54],['second_yellow',23,88]])]);
 const p=w.cards.find(x=>x.number===23);
 assert.equal(p.yellows,0);
 assert.deepEqual(p.secondYellowDates,['2026-11-01']);
 assert.deepEqual(w.suspended.map(x=>[x.number,x.reason]),[[23,'red']]);
});

test('a straight red stays on the recent list until the player is named on a league sheet again',()=>{
 const m=[fixture('2026-10-26',0,[1,4]),fixture('2026-11-01',1,[6,0]),fixture('2026-11-07',2,[0,4]),fixture('2026-11-20',3)];
 const r=[report('2026-10-26',0,[['yellow',9,20],['red_card',9,47]]),report('2026-11-01',1,[],[[23,'THANACHAI']]),report('2026-11-07',2,[],[[23,'THANACHAI']])];
 let w=watch(m,r);
 assert.equal(w.suspended.length,0,'the minimum ban was served on 1 Nov');
 assert.deepEqual(w.recentSendingsOff.map(p=>[p.number,p.date,p.second]),[[9,'2026-10-26',false]]);
 assert.deepEqual(w.cards.find(p=>p.number===9).sentOff.map(s=>s.date),['2026-10-26']);
 r[2]=report('2026-11-07',2,[],[[9,'PEDRO HENRIQUE']]);
 w=watch(m,r);
 assert.equal(w.recentSendingsOff.length,0,'named again on 7 Nov: the ban is over');
});

test('the club name matches reports and fixtures the same way, whatever its case',()=>{
 const m=[fixture('2026-10-01',0,[1,0]),fixture('2026-10-08',1,[1,0]),fixture('2026-10-15',2)];
 const r=[report('2026-10-01',0,[['red_card',9,50]]),report('2026-10-08',1,[])];
 const w=watch(m,r,'POLICE TERO FC');
 assert.equal(w.suspended.length,0,'the 8 Oct match served the ban');
 assert.equal(w.nextMatch?.date,'2026-10-15');
 assert.equal(w.nextMatch?.home,true);
});

test('a postponed fixture dated before the latest result is not the next match',()=>{
 const m=[fixture('2026-10-01',0,[1,0]),fixture('2026-10-05',1),fixture('2026-10-08',2,[2,2]),fixture('2026-10-15',3)];
 const w=watch(m,[report('2026-10-01',0,[]),report('2026-10-08',2,[])]);
 assert.equal(w.nextMatch.date,'2026-10-15');
});

test('a new player handed an old shirt number does not inherit its cards',()=>{
 const m=[0,1,2,3].map(i=>fixture(`2026-10-0${i+1}`,i,[1,0])).concat(fixture('2026-10-20',4));
 const r=[0,1,2].map(i=>report(m[i].date,i,[['yellow',8,30]],[[8,'OLD PLAYER']])).concat(report(m[3].date,3,[['yellow',8,30]],[[8,'NEW SIGNING']]));
 const w=watch(m,r);
 assert.equal(w.suspended.length,0,'neither reached four');
 assert.deepEqual(w.cards.filter(p=>p.number===8).map(p=>[p.name,p.yellows]).sort(),[['NEW SIGNING',1],['OLD PLAYER',3]]);
});

test('finished matches without a read report are counted so the page can warn',()=>{
 const m=[fixture('2026-10-01',0,[1,0]),fixture('2026-10-08',1,[0,1]),fixture('2026-10-15',2)];
 const w=watch(m,[report('2026-10-01',0,[])]);
 assert.equal(w.reportsRead,1);
 assert.equal(w.finishedMatches,2);
});
