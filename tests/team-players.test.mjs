import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
const base=new URL('../',import.meta.url);
const kasetsart=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/kasetsart-players.json',base)));
const source=readFileSync(new URL('application/team-players.ts',base),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const json=path=>({default:JSON.parse(readFileSync(new URL(path.replace(/^(\.\.\/)+/,''),base)))});
const transpile=path=>ts.transpileModule(readFileSync(new URL(path,base),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const dataset={};new Function('require','exports',transpile('application/public-dataset.ts'))(json,dataset);
const mod={};
const store={};new Function('require','exports',transpile('application/football-store.ts'))(path=>path==='./public-dataset'?dataset:json(path),store);
new Function('require','exports',code)(path=>path==='./public-dataset'?dataset:path==='./football-store'?store:path==='./video-assists'?{videoAssists:()=>({complete:false})}:json(path),mod);
const {getTeamPlayers,filterTeamPlayers}=mod;
const players=getTeamPlayers('Khon Kaen United');

test('opening a player pins the displayed club and reference atomically, replacing stale URL scope',()=>{
 const {teamPlayerUrl,getTeamPlayer}=mod;
 for(const club of ['Phrae United','PATTAYA UNITED'])for(const player of getTeamPlayers(club)){
  const url=teamPlayerUrl('http://127.0.0.1:3000/?team=OTHER&opponentPlayer=stale&keep=value#competitions',club,player);
  assert.equal(url.searchParams.get('team'),club);
  assert.deepEqual(getTeamPlayer(url.searchParams.get('team'),url.searchParams.get('opponentPlayer')),player);
  assert.equal(url.searchParams.get('keep'),'value');assert.equal(url.hash,'#competitions');
 }
 assert.throws(()=>teamPlayerUrl('http://127.0.0.1:3000/#competitions','Phrae United',getTeamPlayers('PATTAYA UNITED')[0]),/PLAYER_NOT_IN_DISPLAYED_TEAM/);
});

test('Opposition player deep links pin opponent and Players panel without changing main club',()=>{
 const {teamPlayerUrl,getTeamPlayer}=mod;
 const club='Phrae United',player=getTeamPlayers(club)[0];
 const url=teamPlayerUrl('https://workspace.test/?mainClub=Police+Tero+FC&team=OTHER&opponent=OTHER&reportTab=matches&reportMatch=stale&opponentPlayer=stale&season=2026%2F27#opposition',club,player);
 assert.equal(url.searchParams.get('opponent'),club);
 assert.equal(url.searchParams.get('reportTab'),'players');
 assert.equal(url.searchParams.has('team'),false);assert.equal(url.searchParams.has('reportMatch'),false);
 assert.equal(url.searchParams.get('mainClub'),'Police Tero FC');assert.equal(url.searchParams.get('season'),'2026/27');
 assert.equal(url.hash,'#opposition');
 assert.deepEqual(getTeamPlayer(url.searchParams.get('opponent'),url.searchParams.get('opponentPlayer')),player);
});

test('parallel batch matches independently observed transcription checksums',()=>{
 const expected={nongbua:-1626939127,chiangmai:1512776889,nakhonpathom:1771444113,chanthaburi:608360693,pattaya:571220355,songkhla:421625674,satun:2120188556,kanchanaburi:-476381882,muangthong:532033365,nakhonratchasima:1028000636,mahasarakham:-497060641,'muang-loei':1071238350,uttaradit:-755295846};
 for(const [file,checksum] of Object.entries(expected)){
  const data=JSON.parse(readFileSync(new URL(`data-staging/thai-league-2/2026-27/${file}-players.json`,base)));
  assert.equal([...JSON.stringify(data.rows)].reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))|0,0),checksum,file);
 }
});

const published=JSON.parse(readFileSync(new URL('data/public/thaileague-226.json',base),'utf8'));
test('every T2 club squad comes from the official dataset with provider ids and season stats',()=>{
 assert.equal(published.teams.length,18);
 for(const team of published.teams){
  const squad=getTeamPlayers(team.name);
  assert.ok(squad?.length>0,team.name);
  assert.equal(new Set(squad.map(p=>p.rowKey)).size,squad.length,team.name);
  for(const p of squad){
   assert.ok(Number.isInteger(p.providerPersonId));
   assert.deepEqual(mod.getTeamPlayer(team.name,mod.teamPlayerReference(p)),p);
   assert.ok(['GK','DF','MF','FW','—'].includes(p.position));
   for(const v of Object.values(p.stats))assert.ok(v===null||Number.isInteger(v)&&v>=0);
  }
 }
 assert.equal(getTeamPlayers('unknown-qc'),null);
});
test('references are scoped to the displayed club',()=>{
 const tero=getTeamPlayers('Police Tero FC'),kasetsart=getTeamPlayers('Kasetsart FC');
 assert.equal(mod.getTeamPlayer('Kasetsart FC',mod.teamPlayerReference(tero[0])),null);
 assert.deepEqual(mod.getTeamPlayer('Kasetsart FC',mod.teamPlayerReference(kasetsart[0])),kasetsart[0]);
 assert.equal(mod.getTeamPlayer('Police Tero FC','invalid'),null);
});
test('search covers English and Thai names and exact shirt numbers; sorting never mutates input',()=>{
 const tero=getTeamPlayers('Police Tero FC'),before=JSON.stringify(tero);
 const someone=tero.find(p=>p.nameTh&&p.shirtNumber!==null);
 assert.ok(filterTeamPlayers(tero,someone.nameTh.split(' ')[0],'All','number').includes(someone));
 assert.ok(filterTeamPlayers(tero,someone.name.split(' ')[0].toUpperCase(),'All','number').includes(someone));
 assert.deepEqual(filterTeamPlayers(tero,String(someone.shirtNumber),'All','number'),[someone]);
 const byGoals=filterTeamPlayers(tero,'','All','goals');
 assert.ok(byGoals.every((p,i)=>i===0||(byGoals[i-1].stats.goals??-1)>=(p.stats.goals??-1)));
 const byNumber=filterTeamPlayers(tero,'','All','number');
 assert.ok(byNumber.every((p,i)=>i===0||(byNumber[i-1].shirtNumber??999)<=(p.shirtNumber??999)));
 assert.equal(JSON.stringify(tero),before);
});

test('squad glance counts only known facts: used players, minutes-weighted age, foreign players, top scorer ties',()=>{
 const {squadGlance,ageOn}=mod;
 assert.equal(ageOn('2000-10-16','2026-10-15'),25);assert.equal(ageOn('2000-10-15','2026-10-15'),26);assert.equal(ageOn(null,'2026-10-15'),null);
 const p=(name,country,dob,minutes,goals)=>({rowKey:name,name,nameTh:null,country,dateOfBirth:dob,stats:{minutes,goals},seasonTotals:null});
 const g=squadGlance([p('A','Thailand','2000-01-01',900,2),p('B','Brazil','1990-01-01',100,2),p('C','Thailand',null,0,0),p('D','—','1995-01-01',null,null)],'2026-10-15');
 assert.equal(g.registered,4);assert.equal(g.used,2);assert.equal(g.foreign,1);
 assert.equal(g.minutesAge,Math.round((26*900+36*100)/1000*10)/10);
 assert.equal(g.topGoals,2);assert.equal(g.topCount,2);
});
