// Players who played for a club this season and left (application/departed-players.ts, 12 Nov 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const js=ts.transpileModule(readFileSync(new URL('../application/departed-players.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const m={};
new Function('require','exports',js)(n=>{if(n==='./match-report')return {archivedMatchReports:[]};if(n==='./football-store')return {competitions:()=>[],leagueOf:()=>null,seasonData:()=>({seasonLabel:'2026/27'})};throw Error(n);},m);

const CLUB='Buriram United';
const squad=[{rowKey:'tl-person-1',providerPersonId:1,shirtNumber:9,name:'Guilherme Bissoli'},{rowKey:'tl-person-2',providerPersonId:null,shirtNumber:5,name:'Nathan Raphael'}];
const sheet=(rows)=>rows.map(([number,name,starter,position='MF',providerPersonId])=>({number,name,starter,position,captain:false,...(providerPersonId?{providerPersonId}:{})}));
const report=(date,tournament,rows,events,eventsAvailable=true)=>({season:'2026/27',tournament,date,home:CLUB,away:'X FC',homeScore:2,awayScore:1,eventsAvailable,
 lineups:{home:sheet(rows),away:[]},events:events.map(([type,player,minute,out])=>({type,player,minute,side:'home',...(out!==undefined?{out}:{})}))});

const reports=[
 report('2026-09-06',224,[[9,'GUILHERME BISSOLI',true,'FW',1],[32,'ROBERT ZULJ',true],[22,'MARC NAVARRO',false,'DF'],[99,'ALEXANDRU TUDORIE',false,'FW'],[5,'NATHAN RAPHAEL',true]],
  [['goal',32,20],['yellow',32,50],['substitution',22,60,5],['substitution',17,86,32]]),
 report('2026-09-11',224,[[32,'ROBERT ZULJ',true],[99,'ALEXANDRU TUDORIE',false,'FW']],[['substitution',99,70,32],['second_yellow',99,88]]),
 report('2026-09-24',230,[[32,'ROBERT ZULJ',true]],[],false),
];
const where=m.squadIndex([{team:'Ratchaburi FC',players:[{name:'Robert Zulj',nameTh:'โรเบิร์ต ซูลจ์',providerPersonId:77,nationality:'Austria',dateOfBirth:'1992-02-05',nationalityCode:'AT'}]},
 {team:CLUB,players:[{name:'Marc Navarro',providerPersonId:55}]},{team:'Port FC',players:[{name:'Alexandru Tudorie',providerPersonId:61}]},{team:'Lamphun Warriors',players:[{name:'Alexandru Tudorie',providerPersonId:62}]}]);

test('players on the sheet who are not in the squad list are counted for this club, league only',()=>{
 const rows=m.departedPlayers(CLUB,squad,reports,'2026/27',[224],where(CLUB));
 const by=Object.fromEntries(rows.map(p=>[p.shirtNumber,p]));
 assert.deepEqual(Object.keys(by).map(Number).sort((a,b)=>a-b),[22,32,99],'Bissoli (person id) and Nathan (number and name) are in the squad');
 assert.deepEqual([by[32].stats.appearances,by[32].stats.starts,by[32].stats.minutes,by[32].stats.goals,by[32].stats.yellowCards],[2,2,156,1,0+1],'86′ + 70′');
 assert.deepEqual([by[22].stats.appearances,by[22].stats.subIn,by[22].stats.minutes],[1,1,30],'came on at 60′');
 assert.deepEqual([by[99].stats.appearances,by[99].stats.minutes,by[99].stats.yellowCards,by[99].stats.redCards],[1,18,1,1],'came on at 70′, second yellow at 88′');
 assert.equal(rows.every(p=>p.rowKey.startsWith('departed-')),true);
});

test('a named substitute who never came on is not a player who played',()=>{
 const rows=m.departedPlayers(CLUB,squad,[report('2026-09-06',224,[[44,'BENCH ONLY',false]],[])],'2026/27',[224]);
 assert.equal(rows.length,0);
});

test('every competition: a match whose events were not read counts the appearance, minutes become unknown',()=>{
 const zulj=m.departedPlayers(CLUB,squad,reports,'2026/27',null,where(CLUB)).find(p=>p.shirtNumber===32);
 assert.equal(zulj.stats.appearances,3);assert.equal(zulj.stats.minutes,null);assert.equal(zulj.stats.goals,null);
});

test('where the player is now: one other club with the same full name; his old club and two candidate clubs name nobody',()=>{
 const rows=m.departedPlayers(CLUB,squad,reports,'2026/27',[224],where(CLUB));
 const by=Object.fromEntries(rows.map(p=>[p.shirtNumber,p]));
 assert.deepEqual(by[32].departed,{to:'Ratchaburi FC',toRowKey:'tl-person-77'});
 assert.equal(by[32].nameTh,'โรเบิร์ต ซูลจ์');assert.equal(by[32].countryCode,'AT');
 assert.deepEqual(by[22].departed,{to:null,toRowKey:null},'only listed by the old club (a cup squad, say)');
 assert.deepEqual(by[99].departed,{to:null,toRowKey:null},'two clubs list the name');
});
