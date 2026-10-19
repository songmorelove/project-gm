import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';

const root=new URL('../',import.meta.url),json=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
const source=readFileSync(new URL('application/public-football-context.ts',root),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};
// Crest lookup stub: the Thai League 2 reference set (official crests arrive with the next data update).
const crestStub={crestSrc:name=>json('data-staging/thai-league-2/2026-27/club-crests.json').clubs.find(c=>c.name===name)?.src};
new Function('require','exports',code)(path=>path==='./club-crests'?crestStub:({default:json(path.replace('../',''))}),exports);
const {publicClubs,publicSeasons,DEFAULT_PUBLIC_CLUB_ID,DEFAULT_PUBLIC_SEASON,readPublicFootballContext,publicFootballUrl,publicFootballHref}=exports;
const base='https://workspace.test/#squad';

test('all public viewing IDs and exact labels match the local provider observations and standings',()=>{
  const standings=json('data-staging/thai-league-2/2026-27/official-snapshot.json').standings;
  // The checked-in Thai League 2 reference set comes first; every other league club follows from data/public/clubs.json.
  const reference=publicClubs.filter(club=>club.sourceFile);
  assert.equal(reference.length,18);assert.equal(new Set(publicClubs.map(club=>club.id)).size,publicClubs.length);
  assert.deepEqual(reference.map(club=>club.name).sort(),standings.map(row=>row[1]).sort());
  const index=json('data/public/clubs.json').clubs;
  assert.equal(publicClubs.length,index.length+reference.filter(club=>!index.some(row=>row.clubId===club.providerClubId)).length);
  for(const row of index)assert.ok(publicClubs.some(club=>club.id===`thaileague:club:${row.clubId}`),row.name);
  const rosters=readdirSync(new URL('data-staging/thai-league-2/2026-27/',root)).filter(file=>file.endsWith('-players.json'));
  assert.equal(rosters.length,17);
  for(const club of reference){
    const observation=json(club.sourceFile);
    assert.equal(club.name,observation.clubName);assert.equal(club.providerClubId,Number(observation.sourceIdentifiers.club));
    assert.equal(club.id,`thaileague:club:${observation.sourceIdentifiers.club}`);
    assert.equal(observation.season,'2026/2027');assert.equal(observation.sourceIdentifiers.tournament,'226');
    assert.ok(Object.isFrozen(club));
    if(club.badgeUrl)assert.equal(club.badgeUrl,json('data-staging/thai-league-2/2026-27/club-crests.json').clubs.find(row=>row.name===club.name).src);
  }
});

test('absent parameters default to Tero/current season independent of workspace parameters',()=>{
  for(const url of [base,'https://workspace.test/?workspace=OTHER&clubId=CLB_OTHER&seasonId=SEA_2025_26#opposition']){
    const context=readPublicFootballContext(url);
    assert.equal(context.mainClubId,DEFAULT_PUBLIC_CLUB_ID);assert.equal(context.club.name,'Police Tero FC');
    assert.equal(context.season,DEFAULT_PUBLIC_SEASON);assert.equal(context.available,true);assert.equal(context.error,null);
  }
});

test('explicit empty, display-name, canonical and unknown IDs fail closed without alias guesses',()=>{
  for(const id of ['', 'Police Tero FC','CLB_POLICE_TERO','thaileague:club:999999','THAILEAGUE:CLUB:94']){
    const url=new URL(base);url.searchParams.set('mainClub',id);
    const context=readPublicFootballContext(url);
    assert.equal(context.mainClubId,id);assert.equal(context.club,null);assert.equal(context.error,'unknown-club');assert.equal(context.available,false);
  }
});

test('the previous season is available and malformed or unsynced seasons are distinct invalid context',()=>{
  assert.deepEqual(publicSeasons,[{label:'2026/27',available:true},{label:'2025/26',available:true}]);
  const prior=readPublicFootballContext('https://workspace.test/?mainClub=thaileague%3Aclub%3A42&season=2025%2F26');
  assert.equal(prior.club.name,'Phrae United');assert.equal(prior.error,null);assert.equal(prior.available,true);
  for(const season of ['', '2026/2027','2024/25','SEA_2026_27']){
    const url=new URL(base);url.searchParams.set('season',season);
    const context=readPublicFootballContext(url);assert.equal(context.season,season);assert.equal(context.error,'unknown-season');assert.equal(context.available,false);
  }
});

test('changing public club clears nested football state, preserves unrelated parameters, and does not mutate input',()=>{
  const start=new URL('https://workspace.test/?mainClub=thaileague%3Aclub%3A94&season=2026%2F27&opponent=Phrae&opponentPlayer=x&reportTab=matches&reportMatch=y&team=old&player=z&lineUp=a&board=b&match=c&matchday=reports&workspace=unchanged&keep=one&keep=two#opposition');
  const before=start.href,next=publicFootballUrl(start,{mainClubId:'thaileague:club:42'});
  assert.equal(start.href,before);assert.equal(next.hash,'#opposition');assert.equal(next.pathname,'/');
  assert.equal(readPublicFootballContext(next).club.name,'Phrae United');assert.equal(next.searchParams.get('season'),'2026/27');
  for(const key of ['opponent','opponentPlayer','reportTab','reportMatch','team','player','lineUp','board','match','matchday'])assert.equal(next.searchParams.has(key),false,key);
  assert.equal(next.searchParams.get('workspace'),'unchanged');assert.deepEqual(next.searchParams.getAll('keep'),['one','two']);
});

test('season changes clear player hashes and plan selections without changing the public club or pathname',()=>{
  const start='https://workspace.test/?mainClub=thaileague%3Aclub%3A42&lineUp=plan&opponentPlayer=person#squad/PLY_000001';
  const next=publicFootballUrl(start,{season:'2025/26'});
  assert.equal(next.hash,'#squad');assert.equal(next.searchParams.get('mainClub'),'thaileague:club:42');assert.equal(next.searchParams.has('lineUp'),false);
  assert.equal(readPublicFootballContext(next).error,null);assert.equal(readPublicFootballContext(next).season,'2025/26');
  const tactics=publicFootballUrl('https://workspace.test/tactics?lineUp=old&board=old',{mainClubId:'thaileague:club:42'});
  assert.equal(tactics.pathname,'/tactics');assert.equal(tactics.searchParams.has('lineUp'),false);assert.equal(tactics.searchParams.has('board'),false);
});

test('same semantic context keeps nested state; explicit reset or invalid selection preserves its meaning',()=>{
  const start='https://workspace.test/?opponent=Phrae+United&reportTab=players#opposition';
  const same=publicFootballUrl(start,{mainClubId:DEFAULT_PUBLIC_CLUB_ID,season:DEFAULT_PUBLIC_SEASON});
  assert.equal(same.searchParams.get('opponent'),'Phrae United');assert.equal(same.searchParams.get('reportTab'),'players');
  const invalid=publicFootballUrl(same,{mainClubId:''});assert.equal(readPublicFootballContext(invalid).error,'unknown-club');
  assert.equal(invalid.searchParams.has('opponent'),false);
  const reset=publicFootballUrl(invalid,{mainClubId:null,season:null});assert.equal(readPublicFootballContext(reset).club.name,'Police Tero FC');
  assert.equal(reset.searchParams.has('mainClub'),false);assert.equal(reset.searchParams.has('season'),false);
});

test('navigation carries only exact public context, keeping destination query/hash and discarding source nested state',()=>{
  const current='https://workspace.test/?mainClub=thaileague%3Aclub%3A42&season=2026%2F27&opponent=Other&opponentPlayer=old&reportMatch=old&keep=source#opposition';
  const href=publicFootballHref('/tactics?view=board&keep=target',current),url=new URL(href,base);
  assert.equal(url.pathname,'/tactics');assert.equal(url.searchParams.get('view'),'board');assert.equal(url.searchParams.get('keep'),'target');
  assert.equal(url.searchParams.get('mainClub'),'thaileague:club:42');assert.equal(url.searchParams.get('season'),'2026/27');
  for(const key of ['opponent','opponentPlayer','reportMatch'])assert.equal(url.searchParams.has(key),false);
  const opposition=new URL(publicFootballHref('/?reportTab=matches#opposition',current),base);
  assert.equal(opposition.hash,'#opposition');assert.equal(opposition.searchParams.get('reportTab'),'matches');
  const hashLink=new URL(publicFootballHref('#fixtures',current),base);
  assert.equal(hashLink.hash,'#fixtures');assert.deepEqual([...hashLink.searchParams.keys()].sort(),['mainClub','season']);
  assert.throws(()=>publicFootballHref('https://other.test/',current),/SAME_ORIGIN/);
});

test('invalid and missing context remain exact across navigation, full refresh and Back/Forward URL reads',()=>{
  const start='https://workspace.test/?mainClub=&season=bad&opponentPlayer=old#opposition';
  const destination=new URL(publicFootballHref('/#squad',start),base);
  assert.equal(destination.searchParams.get('mainClub'),'');assert.equal(destination.searchParams.get('season'),'bad');
  assert.equal(readPublicFootballContext(destination).error,'unknown-club');
  const defaults=new URL(publicFootballHref('/#opposition',base),base);
  assert.equal(defaults.searchParams.has('mainClub'),false);assert.equal(defaults.searchParams.has('season'),false);
  const selected=publicFootballUrl(base,{mainClubId:'thaileague:club:42'});
  const history=[base,selected.href,new URL(publicFootballHref('/#opposition',selected),base).href,
    publicFootballUrl(selected,{season:'2025/26'}).href];
  const states=history.map(readPublicFootballContext);
  for(const index of [3,2,1,0,1,2,3])assert.deepEqual(readPublicFootballContext(new URL(history[index])),states[index]);
  assert.equal(states[0].club.name,'Police Tero FC');assert.equal(states[1].club.name,'Phrae United');assert.equal(states[3].available,true);
});
