import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {personShard} from '../application/person-shard.mjs';

// The U-21 Youngster League (owner, 7 Nov 2026: "จัดเลยครับผม U-21"): its own view and data, never mixed into the
// senior pages (its clubs carry the senior clubs' names).
const base=new URL('../',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(`data/public/${f}`,base),'utf8'));
const src=readFileSync(new URL('application/youth-league.ts',base),'utf8').replace(/^import .*$/gm,'');
const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const Y=await import('data:text/javascript;base64,'+Buffer.from('const withHonestAssists=d=>d;'+code).toString('base64'));
const careerCode=ts.transpileModule(readFileSync(new URL('application/player-career.ts',base),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const C={};new Function('require','exports',careerCode)(p=>p==='./person-shard.mjs'?{personShard}:{},C);

const index=read('index.json');
const u21=index.datasets.find(d=>d.kind==='U21'&&d.seasonLabel==='2026/27');
const league=read(u21.file);

test('2026/27: two official groups of eight and the cross-group table', ()=>{
 const groups=Y.youthGroups(league);
 assert.deepEqual(groups.map(g=>[g.group,g.rows.length]),[['GROUP A',8],['GROUP B',8]]);
 assert.equal(Y.youthCrossTable(league).length,16);
 assert.equal(new Set(groups.flatMap(g=>g.rows.map(r=>r[1]))).size,16);
 assert.ok(Y.isYouthLeague(league));
});

test('matches: 56 in each group, 64 across the groups (22 for each club)', ()=>{
 const m=Y.youthMatches(league);
 const count=g=>m.filter(x=>x.group===g).length;
 assert.equal(count('GROUP A'),56);assert.equal(count('GROUP B'),56);assert.equal(count(null),64);
 for(const t of league.teams)assert.equal(m.filter(x=>x.home===t.name||x.away===t.name).length,22,t.name);
});

test('a draw goes to penalties: 2 points and 1; no shoot-out recorded means unknown', ()=>{
 assert.deepEqual(Y.youthPoints({homeScore:2,awayScore:1,homePenalties:null,awayPenalties:null}),[3,0]);
 assert.deepEqual(Y.youthPoints({homeScore:1,awayScore:1,homePenalties:3,awayPenalties:4}),[1,2]);
 assert.equal(Y.youthPoints({homeScore:1,awayScore:1,homePenalties:null,awayPenalties:null}),null);
 const drawn=league.matches.filter(x=>x.homeScore!==null&&x.homeScore===x.awayScore);
 assert.ok(drawn.length>0&&drawn.every(x=>Y.youthPoints(x)!==null),'every drawn U-21 match has its shoot-out');
});

test('young players are matched to their senior registrations by official person id', ()=>{
 const senior=index.datasets.filter(d=>d.seasonLabel==='2026/27'&&d.kind!=='U21').map(d=>read(d.file));
 const rows=Y.youngsters(league,senior,d=>d.competition.kind);
 assert.equal(rows.length,Object.values(league.squads).flat().length);
 const played=rows.filter(r=>r.senior.some(s=>(s.apps??0)>0));
 assert.ok(played.length>100,`${played.length} have played senior football`);
 for(const r of played.slice(0,50))for(const s of r.senior){
  const d=senior.find(x=>x.competition.kind===s.competition);
  const team=d.teams.find(t=>t.name===s.team);
  assert.ok(d.squads[String(team.id)].some(p=>p.providerPersonId===r.player.providerPersonId),r.player.name);
 }
});

test('senior data never counts U-21 games', ()=>{
 for(const d of index.datasets.filter(x=>x.kind!=='U21')){
  const ds=read(d.file);
  for(const p of Object.values(ds.squads).flat())
   assert.ok(!(p.seasonCompetitions??[]).includes(u21.id),`${d.id} ${p.name}`);
 }
 // The season loader leaves the U-21 league out of the senior pages' data.
 assert.match(readFileSync(new URL('app/football-data.tsx',base),'utf8'),/d\.kind!=='U21'/);
});

test('a profile lists this season\'s U-21 games apart from the senior total', ()=>{
 const youth=Object.values(league.squads).flat().find(p=>p.personKey&&(p.stats.appearances??0)>0&&read('thaileague-224.json').squads&&true);
 let checked=0;
 for(const p of Object.values(league.squads).flat()){
  if(!p.personKey)continue;
  const person=read(personShard(p.personKey))[p.personKey];if(!person)continue;
  const seniorEntry=person.entries.find(e=>e.seasonLabel==='2026/27'&&e.kind!=='U21'&&e.team===p.team);
  if(!seniorEntry)continue;
  const {now,youth,total}=C.careerSections(person,'2026/27',p.team);
  assert.ok(now.every(e=>e.kind!=='U21'),p.name);
  assert.ok(youth.some(e=>e.tournament===u21.id),p.name);
  assert.deepEqual(total,C.sumStats(now),p.name);
  if(++checked>=30)break;
 }
 assert.ok(youth&&checked>=10,`${checked} checked`);
});

test('a U-21 match\'s scorers come from its official report and add up to the score', ()=>{
 const reports=read(u21.lineupsFile);
 let checked=0,linked=0,goals=0;
 for(const m of league.matches.filter(x=>x.homeScore!==null)){
  const r=reports[String(m.providerMatchId)];if(!r||r.eventsAvailable===false)continue;
  const list=Y.youthGoals(league,r);
  assert.equal(list.filter(g=>g.side==='home').length,m.homeScore,`${m.home} v ${m.away}`);
  assert.equal(list.filter(g=>g.side==='away').length,m.awayScore,`${m.home} v ${m.away}`);
  for(const g of list){goals++;if(g.player){linked++;const team=league.teams.find(t=>t.id===g.player.teamId);assert.ok(team,'scorer is in a U-21 squad');}}
  checked++;
 }
 assert.ok(checked>=30,`${checked} matches checked`);
 assert.ok(linked/goals>0.8,`${linked} of ${goals} scorers matched to a squad player`);
});

test('youth minutes: each senior club\'s league minutes to players aged 21 or under, from the official season stats', ()=>{
 const day='2026-11-08';
 for(const d of index.datasets.filter(x=>x.seasonLabel==='2026/27'&&['T1','T2','T3'].includes(x.kind)).map(x=>read(x.file))){
  const rows=Y.youthMinutesShare(d,day);
  assert.equal(rows.length,d.teams.length);
  for(const r of rows){
   const team=d.teams.find(t=>t.name===r.team),squad=d.squads[String(team.id)];
   const played=squad.filter(p=>(p.stats.minutes??0)>0);
   const total=played.reduce((a,p)=>a+p.stats.minutes,0);
   const young=played.filter(p=>{const a=Y.ageAt(p.dateOfBirth,day);return a!==null&&a<=21});
   assert.equal(r.minutes,total||null,r.team);
   assert.equal(r.youthMinutes,young.reduce((a,p)=>a+p.stats.minutes,0),r.team);
   assert.equal(r.players,young.length,r.team);
   assert.ok(r.share===null||(r.share>=0&&r.share<=1),r.team);
  }
  for(let i=1;i<rows.length;i++)assert.ok((rows[i-1].share??-1)>=(rows[i].share??-1),'ordered by share');
 }
 assert.equal(Y.ageAt('2005-11-09','2026-11-08'),20);
 assert.equal(Y.ageAt('2005-11-08','2026-11-08'),21);
 assert.equal(Y.ageAt(null,'2026-11-08'),null);
});

test('a U-21 club page reads its two official records', ()=>{
 for(const t of league.teams){
  const {group,cross}=Y.youthRecords(league,t.name);
  assert.ok(group&&/GROUP [AB]/.test(group.group),t.name);
  assert.ok(cross,t.name);
  const played=league.matches.filter(m=>(m.home===t.name||m.away===t.name)&&m.homeScore!==null).length;
  assert.ok((group.played??0)+(cross.played??0)<=played,`${t.name}: records within the results`);
 }
});
