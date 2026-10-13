import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const r=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/match-29/report.json',import.meta.url)));
test('match 36 transcription agrees with score, valid player transitions and stoppage time',()=>{
 const next=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/match-36/report.json',import.meta.url)));
 for(const [side,benchCount,goals] of [['home',12,4],['away',11,3]]){
  const players=next.lineups[side];
  const active=new Set(players.filter(p=>p.starter).map(p=>p.number));
  const bench=new Set(players.filter(p=>!p.starter).map(p=>p.number));
  assert.equal(active.size,11);assert.equal(bench.size,benchCount);
  assert.equal(new Set(players.map(p=>p.number)).size,players.length);
  for(const e of next.events.filter(e=>e.side===side)){
   if(e.type==='substitution'){assert.ok(active.delete(e.out));assert.ok(bench.delete(e.player));active.add(e.player);}
   else assert.ok(active.has(e.player));
  }
  assert.equal(next.events.filter(e=>e.side===side&&e.type==='goal').length,goals);
 }
 assert.equal(next.events.length,23);
 assert.equal(next.events.at(-1).minute,'90+5');
 assert.deepEqual(next.lineups.home.filter(p=>p.captain).map(p=>p.number),[37]);
 assert.deepEqual(next.lineups.away.filter(p=>p.captain).map(p=>p.number),[6]);
 const schedule=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/matches-normalized.json',import.meta.url)));
 const fixture=schedule.matches.find(m=>m.date===next.date&&m.home===next.home&&m.away===next.away);
 assert.equal(fixture.homeScore,next.homeScore);assert.equal(fixture.awayScore,next.awayScore);
});
test('actual lineups retain variable bench counts and unique match-local shirts',()=>{
 for(const [side,bench] of [['home',12],['away',10]]){
  assert.equal(r.lineups[side].filter(p=>p.starter).length,11);
  assert.equal(r.lineups[side].filter(p=>!p.starter).length,bench);
  assert.equal(new Set(r.lineups[side].map(p=>p.number)).size,11+bench);
 }
});
test('events reference active players and valid substitutes; goals agree with fixture',()=>{
 for(const side of ['home','away']){
  const active=new Set(r.lineups[side].filter(p=>p.starter).map(p=>p.number));
  const bench=new Set(r.lineups[side].filter(p=>!p.starter).map(p=>p.number));
  for(const e of r.events.filter(e=>e.side===side)){
   if(e.type==='substitution'){assert.ok(active.delete(e.out));assert.ok(bench.delete(e.player));active.add(e.player);}
   else assert.ok(active.has(e.player));
  }
  assert.equal(active.size,11);
  assert.equal(r.events.filter(e=>e.side===side&&e.type==='goal').length,r[side+'Score']);
 }
 const schedule=JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/matches-normalized.json',import.meta.url)));
 const match=schedule.matches.find(m=>m.date===r.date&&m.home===r.home&&m.away===r.away);
 assert.equal(match.homeScore,r.homeScore);assert.equal(match.awayScore,r.awayScore);
 assert.equal(r.statistics,null);assert.equal(r.formation,null);
});
