// The nightly sync's publish gate (12 Nov 2026): broken official data must stop the run instead of being committed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const gate=path.resolve('scripts/tl-sync/publish-gate.mjs');
const match=(id,home,away,hs,as)=>({providerMatchId:id,date:'2026-11-0'+(id%9+1),home,away,homeScore:hs,awayScore:as});
const dataset=(over={})=>({season:{id:33},tournament:226,teams:[{name:'A'},{name:'B'}],standings:[{team:'A'},{team:'B'}],squads:{1:[],2:[]},
 matches:[match(1,'A','B',2,1),match(2,'B','A',0,0),match(3,'A','B',null,null)],
 checks:[{name:'Every finished match has a score',ok:true},{name:'Player goals never exceed team goals',ok:true}],...over});
const lineups=()=>({1:{eventsAvailable:true,events:[{type:'goal'}]},2:{eventsAvailable:true,events:[{type:'yellow'}]}});
const ID={T1:224,T2:226,T3:228};
const index=(kinds=['T1','T2','T3'])=>({season:33,datasets:kinds.map(kind=>({id:ID[kind],season:33,kind,seasonLabel:'2026/27'}))});

function repo(){
 const dir=mkdtempSync(path.join(tmpdir(),'publish-gate-'));
 mkdirSync(path.join(dir,'data','public'),{recursive:true});mkdirSync(path.join(dir,'data','thaileague'),{recursive:true});
 const put=(f,x)=>writeFileSync(path.join(dir,'data','public',f),JSON.stringify(x));
 put('thaileague-226.json',dataset());put('thaileague-226-lineups.json',lineups());put('index.json',index());
 put('coaches.json',{matches:Array.from({length:40},(_,i)=>({i}))});
 const git=(...a)=>execFileSync('git',a,{cwd:dir,stdio:'ignore'});
 git('init','-q');git('-c','user.email=t@t','-c','user.name=t','add','.');git('-c','user.email=t@t','-c','user.name=t','commit','-qm','base');
 return {dir,put,done:()=>rmSync(dir,{recursive:true,force:true})};
}
const run=(dir)=>spawnSync(process.execPath,[gate],{env:{...process.env,PUBLISH_GATE_ROOT:dir},encoding:'utf8'});

test('unchanged data passes', ()=>{
 const r=repo();try{const out=run(r.dir);assert.equal(out.status,0,out.stderr);assert.match(out.stdout,/passed/);}finally{r.done();}
});

test('a new result passes', ()=>{
 const r=repo();try{const d=dataset();d.matches[2]={...d.matches[2],homeScore:1,awayScore:1};r.put('thaileague-226.json',d);
  assert.equal(run(r.dir).status,0);}finally{r.done();}
});

test('results that disappear stop the publish (provider status or shape change)', ()=>{
 const r=repo();try{const d=dataset();d.matches=d.matches.map(m=>({...m,homeScore:null,awayScore:null}));r.put('thaileague-226.json',d);
  const out=run(r.dir);assert.equal(out.status,1);assert.match(out.stderr,/finished matches went down 2 → 0/);}finally{r.done();}
});

test('a match without teams or a half score stops the publish', ()=>{
 const r=repo();try{const d=dataset();d.matches[0]={...d.matches[0],home:''};d.matches[1]={...d.matches[1],awayScore:null};r.put('thaileague-226.json',d);
  const out=run(r.dir);assert.equal(out.status,1);assert.match(out.stderr,/without a date or a team/);assert.match(out.stderr,/only one score/);}finally{r.done();}
});

test('a good events read replaced by a failed one stops the publish', ()=>{
 const r=repo();try{r.put('thaileague-226-lineups.json',{...lineups(),1:{eventsAvailable:false,events:[]}});
  const out=run(r.dir);assert.equal(out.status,1);assert.match(out.stderr,/lost their read events \(e\.g\. 1\)/);}finally{r.done();}
});

test('a check that newly fails stops the publish unless accepted with a note', ()=>{
 const r=repo();try{
  const d=dataset({checks:[{name:'Every finished match has a score',ok:true},{name:'Player goals never exceed team goals',ok:false,detail:'X 6>5'}]});
  r.put('thaileague-226.json',d);
  let out=run(r.dir);assert.equal(out.status,1);assert.match(out.stderr,/check now fails: Player goals never exceed team goals — X 6>5/);
  writeFileSync(path.join(r.dir,'data','thaileague','publish-gate-allow.json'),JSON.stringify([{file:'thaileague-226.json',check:'Player goals never exceed team goals',note:''}]));
  assert.equal(run(r.dir).status,1,'an entry without a note is not enough');
  writeFileSync(path.join(r.dir,'data','thaileague','publish-gate-allow.json'),JSON.stringify([{file:'thaileague-226.json',check:'Player goals never exceed team goals',note:'Official player stats credit #11; the match report credits #10.'}]));
  out=run(r.dir);assert.equal(out.status,0,out.stderr);assert.match(out.stdout,/accepted in publish-gate-allow\.json/);
 }finally{r.done();}
});

test('a division missing from the current season stops the publish (sponsor rename)', ()=>{
 const r=repo();try{r.put('index.json',index(['T1','T3']));
  const out=run(r.dir);assert.equal(out.status,1);assert.match(out.stderr,/no T2 dataset/);assert.match(out.stderr,/dataset 226 .* dropped/);}finally{r.done();}
});

test('a published file that vanishes or shrinks sharply stops the publish', ()=>{
 const r=repo();try{r.put('coaches.json',{matches:[{i:1}]});rmSync(path.join(r.dir,'data','public','thaileague-226-lineups.json'));
  const out=run(r.dir);assert.equal(out.status,1);assert.match(out.stderr,/coaches\.json: shrank/);assert.match(out.stderr,/thaileague-226-lineups\.json: was published at HEAD and is missing now/);}finally{r.done();}
});
