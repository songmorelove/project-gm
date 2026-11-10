// Player search filters and sorting (pure functions over hand-made rows; no dataset needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const src=readFileSync(new URL('../application/player-search.ts',import.meta.url),'utf8')
 .replace(/^import .*$/gm,'')
 .replace('export function searchRows','function searchRows');
const ageOn=(d,day)=>{if(!d)return null;const [y,m,dd]=d.split('-').map(Number),[Y,M,D]=day.split('-').map(Number);return Y-y-((M<m||(M===m&&D<dd))?1:0)};
const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const mod=await import('data:text/javascript;base64,'+Buffer.from('const ageOn='+ageOn.toString()+';'+code).toString('base64'));
const {filterRows,sortRows,defaultFilters,activeChips,isThai}=mod;
const row=(o)=>({key:o.name,club:o.club??'A FC',league:o.league??'T2',tournament:226,group:o.group??null,
 player:{name:o.name,nameTh:null,position:o.pos??'FW',country:o.country??'Thailand',countryCode:o.cc??'TH',shirtNumber:o.no??9,loanFromClubId:o.loan??null},
 age:o.age??null,height:o.h??null,weight:o.w??null,apps:o.apps??0,starts:0,minutes:o.min??null,goals:o.g??0,yellows:o.yc??0,reds:0,cleanSheets:null,
 motm:0,ageGroup:o.ag??null,quota:o.q??'TH',loanFrom:o.loan?'Buriram United':null,
 goalsPer90:o.min>=90?(o.g??0)/o.min*90:null,share:o.share??null});
const rows=[row({name:'Young Thai FW',age:20,ag:'U21',min:400,g:3,h:181,club:'B FC'}),row({name:'Old Foreign DF',pos:'DF',country:'Brazil',cc:'BR',q:'F',age:31,min:900,g:0,yc:2,h:190,league:'T1'}),
 row({name:'Unknown Age MF',pos:'MF',min:30,league:'T3',group:'NORTH',q:'S',country:'Philippines',cc:'PH',loan:12}),row({name:'Bench GK',pos:'GK',age:25,min:0,h:null})];
test('defaults keep every player',()=>assert.equal(filterRows(rows,defaultFilters).length,4));
test('age range never guesses an unknown age; open ends mean no limit',()=>{
 assert.deepEqual(filterRows(rows,{...defaultFilters,ageMax:23}).map(r=>r.key),['Young Thai FW']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,ageMin:24}).map(r=>r.key),['Old Foreign DF','Bench GK']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,ageMin:24,ageMax:28}).map(r=>r.key),['Bench GK']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,ageGroups:['U21']}).map(r=>r.key),['Young Thai FW']);
 assert.ok(filterRows(rows,{...defaultFilters,ageGroups:['U23']}).some(r=>r.key==='Young Thai FW'),'U23 includes the U-21 players');
});
test('team, league, region, nationality and quota filters',()=>{
 assert.deepEqual(filterRows(rows,{...defaultFilters,team:'B FC'}).map(r=>r.key),['Young Thai FW']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,leagues:['T3'],group:'NORTH'}).map(r=>r.key),['Unknown Age MF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,nationality:'foreign'}).map(r=>r.key),['Old Foreign DF','Unknown Age MF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,nationality:'foreign',quota:['S']}).map(r=>r.key),['Unknown Age MF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,nationality:'thai'}).map(r=>r.key),['Young Thai FW','Bench GK']);
 assert.equal(isThai(rows[0].player),true);
});
test('height range needs a known height; loan and other toggles',()=>{
 assert.deepEqual(filterRows(rows,{...defaultFilters,heightMin:185}).map(r=>r.key),['Old Foreign DF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,heightMax:185}).map(r=>r.key),['Young Thai FW']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,loan:true}).map(r=>r.key),['Unknown Age MF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,noYellow:true}).map(r=>r.key),['Young Thai FW','Unknown Age MF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,scored:true}).map(r=>r.key),['Young Thai FW']);
});
test('search matches name, team label and shirt number',()=>{
 assert.equal(filterRows(rows,{...defaultFilters,query:'bench'}).length,1);
 assert.equal(filterRows(rows,{...defaultFilters,query:'สโมสร'},()=>'สโมสรเอ').length,4);
});
test('sorting puts unknown values last; age sorts youngest first',()=>{
 assert.deepEqual(sortRows(rows,'age').map(r=>r.key),['Young Thai FW','Bench GK','Old Foreign DF','Unknown Age MF']);
 assert.equal(sortRows(rows,'goalsPer90')[0].key,'Young Thai FW');
 assert.equal(sortRows(rows,'goalsPer90').at(-1).goalsPer90,null);
 assert.equal(sortRows(rows,'weight').length,4);
});
test('active filters become removable chips that reset only their own values',()=>{
 const chips=activeChips({...defaultFilters,position:'FW',ageMin:19,ageMax:23,quota:['A'],nationality:'foreign'});
 assert.deepEqual(chips.map(c=>c.id),['position','age','nationality','quota']);
 assert.deepEqual(chips[1].clear,{ageMin:15,ageMax:40});
 assert.equal(chips[1].label,'Age {a}–{b}');
});
