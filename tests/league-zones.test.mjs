import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// Thai League 3 by zone (owner, 4 Nov 2026: "ลีค 3 ต้องแยกโซนออกจากกัน"): each zone is a league of its own, read from
// the official data (standings groups, match stages); the national stage keeps its groups and two-legged ties.
const code=ts.transpileModule(readFileSync(new URL('../application/league-zones.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const Z=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const load=id=>JSON.parse(readFileSync(new URL(`../data/public/thaileague-${id}.json`,import.meta.url),'utf8'));

test('2026/27 Thai League 3 has six zones in the announced order, 69 clubs in all', ()=>{
 const d=load(228);
 const zones=Z.zonesOf(d);
 assert.deepEqual(zones.map(z=>z.id),['NORTH','CENTRAL','NORTHEAST','EAST','WEST','SOUTH']);
 assert.equal(zones.reduce((s,z)=>s+z.teams.length,0),d.teams.length);
 assert.ok(Z.hasZones(d));
 assert.equal(Z.zoneOfClub(d,'udon united'),'NORTHEAST');
});

test('a zone works as a competition of its own: only its clubs, matches and table', ()=>{
 const d=load(228);
 const z=Z.zoneDataset(d,'SOUTH');
 const clubs=new Set(z.teams.map(t=>t.name));
 assert.equal(clubs.size,10);
 assert.ok(z.matches.length>0&&z.matches.every(m=>clubs.has(m.home)&&clubs.has(m.away)));
 assert.ok(z.standings.every(s=>s.group==='SOUTH'));
 assert.equal(Object.keys(z.squads).length,10);
 assert.equal(Z.zoneDataset(d,'SOUTH'),z,'cached');
});

test('single-table leagues have no zones', ()=>{
 assert.deepEqual(Z.zonesOf(load(226)),[]);
 assert.equal(Z.zoneOfClub(load(226),'Police Tero FC'),null);
});

test('2025/26 national stage: three groups, then two-legged semi-finals, third place and final on aggregate', ()=>{
 const n=Z.nationalStage(load(209));
 assert.deepEqual(n.groups.map(g=>g.group),['CHAMPIONS LEAGUE GROUP A','CHAMPIONS LEAGUE GROUP B','CHAMPIONS LEAGUE GROUP C']);
 assert.deepEqual(n.rounds.map(r=>[r.round,r.ties.length]),[['SEMI FINAL ROUND',2],['THIRD PLACE ROUND',1],['FINAL ROUND',1]]);
 const final=n.rounds[2].ties[0];
 assert.equal(final.winner,'NARA UNITED');
 assert.deepEqual([final.a,final.aggA,final.b,final.aggB],['UTTARADIT FC',3,'NARA UNITED',4]);
 assert.equal(n.rounds[1].ties[0].winner,'PT SATUN FC');
 // The zones of that season leave the national-stage groups out.
 assert.equal(Z.zonesOf(load(209)).length,6);
});

test('zone race: top two of each zone and the gap to third', ()=>{
 const race=Z.zoneRace(load(228));
 assert.equal(race.length,6);
 for(const r of race){assert.equal(r.rows.length,3);assert.ok(r.gap===null||r.gap>=0);}
});
