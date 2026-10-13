import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
import * as observationHelpers from '../application/team-player-observation.mjs';
import {getPublishedRosterIdentity} from '../application/published-roster-identities.mjs';
const base=new URL('../',import.meta.url);
const kasetsart=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/kasetsart-players.json',base)));
const source=readFileSync(new URL('application/team-players.ts',base),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={};
new Function('require','exports',code)(path=>path==='./team-player-observation.mjs'?observationHelpers:({default:JSON.parse(readFileSync(new URL(path.replace('../',''),base)))}),mod);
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

test('another main club explores every Tero observation with only exact reviewed identity links',()=>{
 const club='Police Tero FC',observation=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/next-tero-roster-observation.json',base)));
 const team=getTeamPlayers(club);
 const reviewedIds=new Map([[2,'PLY_000011'],[6,'PLY_000017'],[8,'PLY_000018'],[10,'PLY_000023'],[11,'PLY_000024'],[14,'PLY_000030'],[16,'PLY_000019'],[17,'PLY_000010'],[18,'PLY_000001'],[19,'PLY_000025'],[21,'PLY_000012'],[23,'PLY_000004'],[27,'PLY_000014'],[47,'PLY_000022'],[99,'PLY_000003']]);
 let linked=0;
 assert.equal(team.length,33);
 assert.equal(team.find(player=>player.shirtNumber===9).country,'Timor-Leste');
 assert.deepEqual(team,observation.rows.map((row,index)=>observationHelpers.rosterRowToTeamPlayer(observation,row,index)));
 for(const player of team){
  const url=mod.teamPlayerUrl('https://workspace.test/?mainClub=thaileague%3Aclub%3A42&season=2026%2F27&opponent=OTHER&reportTab=matches&reportMatch=old#opposition',club,player);
  assert.equal(url.searchParams.get('mainClub'),'thaileague:club:42');
  assert.equal(url.searchParams.get('season'),'2026/27');
  assert.equal(url.searchParams.get('opponent'),club);assert.equal(url.searchParams.get('reportTab'),'players');
  assert.equal(url.searchParams.has('reportMatch'),false);
  const reference=url.searchParams.get('opponentPlayer');
  assert.equal(JSON.parse(reference)[0],'roster-2026-09-30-v1');
  assert.deepEqual(mod.getTeamPlayer(club,reference),player);
  assert.equal(mod.getTeamPlayer(club,reference.replace('roster-2026-09-30-v1','roster-2026-09-25-v1')),null);
  assert.equal(mod.getTeamPlayer('Phrae United',reference),null);
  const identity=getPublishedRosterIdentity(club,player);
  assert.equal(identity?.canonicalPlayerId??null,reviewedIds.get(player.shirtNumber)??null,'only an exact reviewed snapshot row can expose history');
  if(identity)linked++;
  assert.deepEqual(Object.keys(player).sort(),['rowKey','shirtNumber','name','position','country'].sort());
 }
 assert.equal(new Set(team.map(mod.teamPlayerReference)).size,team.length);
 assert.equal(linked,15);assert.equal(team.length-linked,18);
});
test('profile references are snapshot and club scoped, independent of row order',()=>{
 const {teamPlayerReference,getTeamPlayer}=mod;
 for(const club of ['Khon Kaen United','Phrae United','KANCHANABURI POWER FC'])for(const player of getTeamPlayers(club)){
  const reference=teamPlayerReference(player);
  assert.deepEqual(getTeamPlayer(club,reference),player);
  assert.equal(teamPlayerReference({...player,rowKey:player.rowKey.replace(/row-\d+$/,'row-999')}),reference);
  assert.equal(getTeamPlayer('unknown-qc',reference),null);
  assert.equal(getTeamPlayer(club,reference.replace('v1','v0')),null);
  assert.equal(getTeamPlayer(club,teamPlayerReference({...player,name:player.name+' changed'})),null);
 }
 assert.equal(getTeamPlayer('Phrae United',teamPlayerReference(players[0])),null);
 assert.equal(getTeamPlayer('Phrae United','invalid'),null);
});
test('parallel batch matches independently observed transcription checksums',()=>{
 const expected={nongbua:-1626939127,chiangmai:1512776889,nakhonpathom:1771444113,chanthaburi:608360693,pattaya:571220355,songkhla:421625674,satun:2120188556,kanchanaburi:-476381882,muangthong:532033365,nakhonratchasima:1028000636,mahasarakham:-497060641,'muang-loei':1071238350,uttaradit:-755295846};
 for(const [file,checksum] of Object.entries(expected)){
  const data=JSON.parse(readFileSync(new URL(`data-staging/thai-league-2/2026-27/${file}-players.json`,base)));
  assert.equal([...JSON.stringify(data.rows)].reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))|0,0),checksum,file);
 }
});
test('every collected roster observation is exposed and club-isolated in the read model',()=>{
 const directory=new URL('data-staging/thai-league-2/2026-27/',base);
 const datasets=[...readdirSync(directory).filter(name=>name.endsWith('-players.json')),'next-tero-roster-observation.json'].map(name=>JSON.parse(readFileSync(new URL(name,directory))));
 assert.equal(datasets.length,18);
 assert.equal(new Set(datasets.map(d=>d.clubName)).size,datasets.length);
 const keys=[];
 for(const dataset of datasets){
  const team=getTeamPlayers(dataset.clubName);
  assert.ok(team,`${dataset.clubName} is registered`);
  assert.equal(team.length,dataset.pageCounts.reduce((a,b)=>a+b,0),dataset.clubName);
  assert.equal(new Set(team.map(p=>p.shirtNumber)).size,team.length,`${dataset.clubName} duplicate shirt numbers need review`);
  assert.equal(new URL(dataset.sourceUrl).hostname,'thaileague.co.th');
  for(const [index,player] of team.entries()){
   assert.equal(player.name,dataset.rows[index][1]);
   assert.ok(Number.isInteger(player.shirtNumber)&&player.shirtNumber>0);
   assert.ok(['GK','DF','MF','FW'].includes(player.position));
   assert.ok(player.country.length>2,`${dataset.clubName} country mapping ${player.country}`);
   assert.deepEqual(Object.keys(player).sort(),['rowKey','shirtNumber','name','position','country'].sort());
   if(dataset.clubName!=='Police Tero FC')assert.equal(JSON.parse(mod.teamPlayerReference(player))[0],'roster-2026-09-25-v1','existing public snapshot references remain unchanged');
   keys.push(player.rowKey);
  }
  assert.deepEqual(filterTeamPlayers(team,'unlikely-qc-player','All','number'),[]);
 }
 assert.equal(new Set(keys).size,keys.length);
 assert.equal(getTeamPlayers('unknown-qc'),null);
});
test('Phrae transcription, positions and country labels match collected table',()=>{
 const data=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/phrae-players.json',base)));
 assert.deepEqual(data.pageCounts,[30]);
 assert.equal([...JSON.stringify(data.rows)].reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))|0,0),148727209);
 const team=getTeamPlayers('Phrae United');
 assert.equal(team.length,30);
 assert.equal(team.find(p=>p.shirtNumber===7).country,'Japan');
 assert.equal(filterTeamPlayers(team,'CAPINAN','All','number')[0].shirtNumber,95);
 for(const [position,count] of [['DF',12],['MF',9],['FW',5],['GK',4]])assert.equal(filterTeamPlayers(team,'',position,'number').length,count);
 const all=['Phrae United','Chainat Hornbill','Kasetsart FC','Khon Kaen United'].flatMap(getTeamPlayers);
 assert.equal(new Set(all.map(p=>p.rowKey)).size,186);
});
test('Chainat has both pages with exact transcription and isolated identities',()=>{
 const data=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/chainat-players.json',base)));
 assert.deepEqual(data.pageCounts,[40,15]);
 assert.equal([...JSON.stringify(data.rows)].reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))|0,0),-564819430);
 const team=getTeamPlayers('Chainat Hornbill');
 assert.equal(team.length,55);
 assert.equal(new Set([...team,...players,...getTeamPlayers('Kasetsart FC')].map(p=>p.rowKey)).size,156);
 assert.equal(team.find(p=>p.shirtNumber===89).country,'India');
 assert.equal(team.find(p=>p.shirtNumber===10).country,'United States');
 assert.equal(filterTeamPlayers(team,'BADJI','All','number')[0].shirtNumber,99);
 assert.equal(filterTeamPlayers(team,'rosalvo','All','number').length,0);
});
test('Kasetsart transcription and separate club identities remain intact',()=>{
 assert.deepEqual(kasetsart.pageCounts,[40,11]);
 assert.equal([...JSON.stringify(kasetsart.rows)].reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))|0,0),1266432944);
 const team=getTeamPlayers('Kasetsart FC');
 assert.equal(team.length,51);
 assert.equal(new Set([...players,...team].map(p=>p.rowKey)).size,101);
 assert.equal(team.find(p=>p.shirtNumber===4).country,'Australia');
 assert.equal(team.find(p=>p.shirtNumber===25).country,'Nigeria');
 assert.equal(filterTeamPlayers(team,'ศิวัช','All','number')[0].shirtNumber,99);
 for(const [position,count] of [['GK',6],['DF',17],['MF',13],['FW',15]])assert.equal(filterTeamPlayers(team,'',position,'number').length,count);
 assert.equal(filterTeamPlayers(team,'rosalvo','All','number').length,0);
});
test('read model exposes only pilot display fields, not disputed statistics or identities',()=>{
 assert.equal(players.length,50);assert.equal(new Set(players.map(p=>p.rowKey)).size,50);
 assert.deepEqual(Object.keys(players[0]).sort(),['rowKey','shirtNumber','name','position','country'].sort());
});
test('Thai, Latin and exact shirt-number searches work without modifying source order',()=>{
 assert.equal(filterTeamPlayers(players,' rosalvo ','All','number')[0].shirtNumber,10);
 assert.equal(filterTeamPlayers(players,'จักรพงษ์','All','number').length,1);
 assert.equal(filterTeamPlayers(players,'2','All','number').length,1);
 for(const [position,count] of [['GK',5],['DF',16],['MF',19],['FW',10]])assert.equal(filterTeamPlayers(players,'',position,'number').length,count);
 assert.equal(filterTeamPlayers(players,'not present','All','number').length,0);
 const before=JSON.stringify(players);
 const sorted=filterTeamPlayers(players,'','All','name');
 assert.ok(sorted.every((p,i)=>i===0||sorted[i-1].name.localeCompare(p.name,'th')<=0));
 assert.equal(JSON.stringify(players),before);
});
