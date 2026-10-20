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
 player:{name:o.name,nameTh:null,position:o.pos??'FW',country:o.country??'Thailand',countryCode:o.cc??'TH',shirtNumber:o.no??9},
 age:o.age??null,height:o.h??null,apps:o.apps??0,starts:0,minutes:o.min??null,goals:o.g??0,yellows:o.yc??0,reds:0,cleanSheets:null,
 goalsPer90:o.min>=90?(o.g??0)/o.min*90:null,share:o.share??null});
const rows=[row({name:'Young Thai FW',age:20,min:400,g:3,share:0.6,h:181}),row({name:'Old Foreign DF',pos:'DF',country:'Brazil',cc:'BR',age:31,min:900,g:0,yc:2,share:1,h:190,league:'T1'}),
 row({name:'Unknown Age MF',pos:'MF',min:30,share:0.1,league:'T3',group:'NORTH'}),row({name:'Bench GK',pos:'GK',age:25,min:0,share:0})];
test('defaults keep every player',()=>assert.equal(filterRows(rows,defaultFilters).length,4));
test('age bands never guess an unknown age',()=>{
 assert.deepEqual(filterRows(rows,{...defaultFilters,age:'u23'}).map(r=>r.key),['Young Thai FW']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,age:'30+'}).map(r=>r.key),['Old Foreign DF']);
});
test('nationality, league, region and height filters',()=>{
 assert.deepEqual(filterRows(rows,{...defaultFilters,nationality:'foreign'}).map(r=>r.key),['Old Foreign DF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,leagues:['T3'],group:'NORTH'}).map(r=>r.key),['Unknown Age MF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,height:'185'}).map(r=>r.key),['Old Foreign DF']);
 assert.equal(isThai(rows[0].player),true);
});
test('minutes, regular and rarely-used filters use the club share of league minutes',()=>{
 assert.deepEqual(filterRows(rows,{...defaultFilters,minutes:'450'}).map(r=>r.key),['Old Foreign DF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,minutes:'regular'}).map(r=>r.key),['Old Foreign DF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,fringe:true}).map(r=>r.key),['Unknown Age MF']);
 assert.deepEqual(filterRows(rows,{...defaultFilters,noYellow:true}).map(r=>r.key),['Young Thai FW','Unknown Age MF']);
});
test('search matches name, team label and shirt number',()=>{
 assert.equal(filterRows(rows,{...defaultFilters,query:'bench'}).length,1);
 assert.equal(filterRows(rows,{...defaultFilters,query:'สโมสร'},()=>'สโมสรเอ').length,4);
});
test('sorting puts unknown values last; age sorts youngest first',()=>{
 assert.deepEqual(sortRows(rows,'age').map(r=>r.key),['Young Thai FW','Bench GK','Old Foreign DF','Unknown Age MF']);
 assert.equal(sortRows(rows,'goalsPer90')[0].key,'Young Thai FW');
 assert.equal(sortRows(rows,'goalsPer90').at(-1).goalsPer90,null);
});
test('active filters become removable chips',()=>assert.deepEqual(activeChips({...defaultFilters,position:'FW',minutes:'180'}).map(c=>c.id),['position','minutes']));
