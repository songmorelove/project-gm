import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {personShard} from '../application/person-shard.mjs';

const base=new URL('../',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(`data/public/${f}`,base),'utf8'));
const code=ts.transpileModule(readFileSync(new URL('application/player-career.ts',base),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={};new Function('require','exports',code)(p=>p==='./person-shard.mjs'?{personShard}:{},mod);
const {careerSections,matchLog,sumStats}=mod;

const index=read('index.json');
const season=index.datasets.filter(d=>d.seasonLabel==='2026/27');
const lineups=season.filter(d=>d.lineupsFile).map(d=>read(d.lineupsFile));
const squad=Object.values(read('thaileague-226.json').squads).flat().filter(p=>p.team==='Police Tero FC');
const personOf=row=>read(personShard(row.personKey))[row.personKey];

test('every squad row belongs to a published person and its season totals add up its competitions',()=>{
 for(const row of squad){
  const person=personOf(row);assert.ok(person,row.name);
  const {now,total}=careerSections(person,'2026/27','Police Tero FC');
  assert.deepEqual(now.map(e=>e.tournament).sort(),[...row.seasonCompetitions].sort(),row.name);
  assert.deepEqual(total,row.seasonTotals,row.name);
 }
});

test('the match log agrees with the official season totals where every match report was read',()=>{
 let checked=0;
 for(const row of squad){
  const person=personOf(row),log=matchLog(person,'2026/27','Police Tero FC',lineups);
  if(log.some(r=>r.minutes===null))continue;
  const league=log.filter(r=>r.tournament===226);
  assert.equal(league.filter(r=>r.role==='started').length,row.stats.starts,`${row.name} starts`);
  assert.equal(league.filter(r=>r.role==='started'||r.role==='sub').length,row.stats.appearances,`${row.name} apps`);
  assert.equal(league.reduce((n,r)=>n+r.goals,0),row.stats.goals,`${row.name} goals`);
  checked++;
 }
 assert.ok(checked>=20,`${checked} players checked`);
});

test('unknown stays unknown when totals are summed',()=>{
 const s=n=>({appearances:n,starts:n,minutes:n*90,goals:0,assists:null,yellowCards:0,redCards:0});
 const total=sumStats([{stats:s(1)},{stats:s(2)}]);
 assert.equal(total.appearances,3);assert.equal(total.assists,null);
});
