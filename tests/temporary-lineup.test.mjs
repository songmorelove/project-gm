import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as reportRead from '../application/match-report-read.mjs';

const root=new URL('../',import.meta.url);
function load(path,require=()=>{throw Error('Unexpected import');}){
  const code=ts.transpileModule(readFileSync(new URL(path,root),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};new Function('require','exports',code)(require,exports);return exports;
}
const shapes=load('application/tactic-shapes.ts');
const links=load('application/linked-shapes.ts',()=>shapes);
const {editPracticeLineup}=load('application/temporary-lineup.ts',name=>{
  if(name==='./tactic-shapes')return shapes;
  if(name==='./linked-shapes')return links;
  throw Error(name);
});
const {buildTemporaryTacticsSeed}=load('application/temporary-tactics.ts',name=>{
  if(name==='./tactic-shapes')return shapes;
  if(name==='./formation-slots')return load('application/formation-slots.ts');
  if(name==='./match-report-read.mjs')return reportRead;
  throw Error(name);
});
const phases=shapes.tacticalPhases.map(phase=>phase.id);
function fixture(club='Police Tero FC'){
  const report=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/match-29/report.json',root),'utf8'));
  const seed=buildTemporaryTacticsSeed({club,season:'2026/27',report});assert.equal(seed.status,'available');
  return {...seed,players:seed.squad.map(player=>player.id)};
}
function invariant(tactic,players,benchLimit){
  assert.ok(tactic.xiPlayerIds.length<=11);assert.ok(tactic.benchPlayerIds.length<=benchLimit);
  const selected=[...tactic.xiPlayerIds,...tactic.benchPlayerIds];
  assert.equal(new Set(selected).size,selected.length,'XI and bench are unique and disjoint');
  assert.ok(selected.every(id=>players.includes(id)),'selected players belong to the source selection pool');
  assert.equal(tactic.baseFormation,tactic.phaseFormations.formation);
  assert.deepEqual(Object.keys(tactic.placements).sort(),[...phases].sort());
  for(const phase of phases){
    const places=tactic.placements[phase],slots=shapes.formations[tactic.phaseFormations[phase]];
    assert.deepEqual(Object.keys(places).sort(),slots.map(slot=>slot.id).sort(),phase+' has the exact formation slots');
    const assigned=Object.values(places).filter(id=>id!==null);
    assert.deepEqual(assigned.sort(),[...tactic.xiPlayerIds].sort(),phase+' contains exactly the current XI once');
    assert.equal(Object.values(places).filter(id=>id===null).length,11-tactic.xiPlayerIds.length);
  }
}
function step(f,current,action){
  const before=structuredClone(current),pool=[...f.players];
  const next=editPracticeLineup(current,action,f.players,f.benchLimit);
  assert.deepEqual(current,before,'editing must not mutate the previous tactic');assert.deepEqual(f.players,pool);
  invariant(next,f.players,f.benchLimit);return next;
}
const slotFor=(tactic,phase,player)=>Object.keys(tactic.placements[phase]).find(slot=>tactic.placements[phase][slot]===player);
const sorted=values=>[...values].sort();

test('bringing a recorded substitute onto an occupied slot swaps XI/bench membership across every phase',()=>{
  const f=fixture(),current=f.tactic,phase='in-possession',slot='st';
  const incoming=current.benchPlayerIds[3],outgoing=current.placements[phase][slot];
  const next=step(f,current,{type:'place',player:incoming,slot,phase});
  assert.notEqual(next,current);assert.equal(next.benchPlayerIds[3],outgoing);assert.equal(next.benchPlayerIds.length,10);
  assert.ok(next.xiPlayerIds.includes(incoming));assert.ok(!next.xiPlayerIds.includes(outgoing));
  for(const id of phases)for(const oldSlot of Object.keys(current.placements[id])){
    assert.equal(next.placements[id][oldSlot],current.placements[id][oldSlot]===outgoing?incoming:current.placements[id][oldSlot]);
  }
  const restored=step(f,next,{type:'place',player:outgoing,slot,phase});assert.deepEqual(restored,current);
});

test('within-XI swaps change only the active phase and never substitute or duplicate a player',()=>{
  const f=fixture(),phase='out-of-possession',current=f.tactic,player=current.placements[phase].lb,occupant=current.placements[phase].rw;
  const next=step(f,current,{type:'place',player,slot:'rw',phase});
  assert.equal(next.placements[phase].rw,player);assert.equal(next.placements[phase].lb,occupant);
  assert.deepEqual(next.xiPlayerIds,current.xiPlayerIds);assert.deepEqual(next.benchPlayerIds,current.benchPlayerIds);
  for(const id of phases.filter(id=>id!==phase))assert.deepEqual(next.placements[id],current.placements[id]);
});

test('removing XI and bench players only unselects them and a refill restores one XI in all phases',()=>{
  const f=fixture(),starter=f.tactic.xiPlayerIds[2],bench=f.tactic.benchPlayerIds[1],slot=slotFor(f.tactic,'formation',starter);
  let current=step(f,f.tactic,{type:'remove',player:starter});
  assert.equal(current.xiPlayerIds.length,10);assert.equal(current.benchPlayerIds.length,10);
  for(const phase of phases)assert.ok(!Object.values(current.placements[phase]).includes(starter));
  current=step(f,current,{type:'remove',player:bench});assert.equal(current.benchPlayerIds.length,9);
  current=step(f,current,{type:'place',player:bench,slot,phase:'formation'});
  assert.equal(current.xiPlayerIds.length,11);assert.equal(current.benchPlayerIds.length,9);
  assert.ok(!current.xiPlayerIds.includes(starter));assert.ok(f.players.includes(starter),'removed players remain available');
});

test('moving XI to a free bench slot clears every phase, while a full actual bench blocks the move',()=>{
  const f=fixture(),player=f.tactic.xiPlayerIds[0];
  assert.equal(f.benchLimit,10);assert.equal(step(f,f.tactic,{type:'bench',player}),f.tactic);
  let current=step(f,f.tactic,{type:'remove',player:f.tactic.benchPlayerIds[0]});
  current=step(f,current,{type:'bench',player});assert.equal(current.benchPlayerIds.length,10);assert.equal(current.xiPlayerIds.length,10);
  assert.equal(current.benchPlayerIds.at(-1),player);for(const phase of phases)assert.ok(!Object.values(current.placements[phase]).includes(player));
  const rebench=step(f,current,{type:'bench',player});assert.deepEqual(rebench,current,'reselecting an existing substitute does not duplicate it');
});

test('recorded twelve-player benches survive substitutions and formation changes without a nine-player truncation',()=>{
  const f=fixture('Khon Kaen United');assert.equal(f.benchLimit,12);assert.equal(f.tactic.benchPlayerIds.length,12);
  let current=f.tactic;
  for(const formation of shapes.formationNames){
    current=step(f,current,{type:'formation',formation,phase:'formation'});
    const incoming=current.benchPlayerIds.at(-1),slot=shapes.formations[formation].at(-1).id;
    current=step(f,current,{type:'place',player:incoming,slot,phase:'formation'});
    assert.equal(current.benchPlayerIds.length,12);assert.equal(current.xiPlayerIds.length,11);
  }
  assert.deepEqual(sorted([...current.xiPlayerIds,...current.benchPlayerIds]),sorted(f.players));
});

test('every formation pair keeps the exact full or partial XI and leaves other phases unchanged',()=>{
  for(const partial of [false,true])for(const phase of phases)for(const from of shapes.formationNames)for(const to of shapes.formationNames){
    const f=fixture();let current=f.tactic;
    if(partial){current=step(f,current,{type:'remove',player:current.xiPlayerIds[1]});current=step(f,current,{type:'remove',player:current.xiPlayerIds[6]});}
    current=step(f,current,{type:'formation',formation:from,phase});
    const next=step(f,current,{type:'formation',formation:to,phase});
    assert.equal(next.phaseFormations[phase],to);assert.deepEqual(next.xiPlayerIds,current.xiPlayerIds);assert.deepEqual(next.benchPlayerIds,current.benchPlayerIds);
    for(const other of phases.filter(id=>id!==phase))assert.deepEqual(next.placements[other],current.placements[other]);
    const mapped=links.linkedSlots(from,to);for(const slot of shapes.formations[from])assert.equal(next.placements[phase][mapped[slot.id]],current.placements[phase][slot.id]);
    assert.equal(next.baseFormation,phase==='formation'?to:current.baseFormation);
  }
});

test('refilling different empty slots across different formations restores all phases, not only the active view',()=>{
  const f=fixture();let current=f.tactic;
  for(const [index,phase] of phases.entries())current=step(f,current,{type:'formation',formation:shapes.formationNames[index+1],phase});
  const removed=[current.xiPlayerIds[2],current.xiPlayerIds[7]];
  for(const player of removed)current=step(f,current,{type:'remove',player});
  for(const [index,player] of removed.entries()){
    const phase=phases[index+2],slot=Object.keys(current.placements[phase]).find(key=>current.placements[phase][key]===null);
    current=step(f,current,{type:'place',player,slot,phase});assert.equal(current.placements[phase][slot],player);
  }
  assert.equal(current.xiPlayerIds.length,11);assert.deepEqual(sorted(current.xiPlayerIds),sorted(f.tactic.xiPlayerIds));
});

test('a previously unselected player can replace an XI player without inventing a bench appearance or selection',()=>{
  const f=fixture(),incoming=f.tactic.benchPlayerIds[0];
  const current=step(f,f.tactic,{type:'remove',player:incoming}),outgoing=current.placements.formation.st;
  const next=step(f,current,{type:'place',player:incoming,slot:'st',phase:'formation'});
  assert.equal(next.benchPlayerIds.length,9);assert.ok(!next.benchPlayerIds.includes(outgoing));assert.ok(!next.xiPlayerIds.includes(outgoing));
  assert.ok(next.xiPlayerIds.includes(incoming));assert.deepEqual(f.squad.find(p=>p.id===incoming).appearances,null);
});

test('unknown players, invalid slots, unknown formations and placing onto the same slot are safe no-ops',()=>{
  const f=fixture(),current=f.tactic;
  for(const action of [
    {type:'remove',player:'PLY_000001'},{type:'bench',player:'unknown'},
    {type:'place',player:'another-match-player',slot:'gk',phase:'formation'},
    ...['','not-a-slot','__proto__'].map(slot=>({type:'place',player:current.benchPlayerIds[0],slot,phase:'formation'})),
    {type:'formation',formation:'9-9-9',phase:'formation'},
    {type:'place',player:current.placements.formation.gk,slot:'gk',phase:'formation'},
  ])assert.equal(step(f,current,action),current,JSON.stringify(action));
});

test('deterministic mixed action sequences preserve identity, capacity, every phase XI and input immutability',()=>{
  for(const sequenceSeed of [1,17,20261007]){
    const f=fixture(sequenceSeed===17?'Khon Kaen United':'Police Tero FC');let current=f.tactic,state=sequenceSeed;
    const random=max=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%max;};
    for(let i=0;i<300;i++){
      const kind=random(6),phase=phases[random(phases.length)],player=f.players[random(f.players.length)];
      const slot=shapes.formations[current.phaseFormations[phase]][random(11)].id;
      const action=kind===0?{type:'remove',player}:kind===1?{type:'bench',player}:kind===2?
        {type:'formation',formation:shapes.formationNames[random(shapes.formationNames.length)],phase}:kind===3?
        {type:'place',player:'unknown',slot,phase}:{type:'place',player,slot,phase};
      current=step(f,current,action);
    }
    assert.equal(f.tactic.xiPlayerIds.length,11);assert.equal(f.squad.length,f.players.length);
  }
});
