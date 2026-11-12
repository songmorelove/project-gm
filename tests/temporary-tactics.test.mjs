import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as reportRead from '../application/match-report-read.mjs';

const root=new URL('../',import.meta.url);
const json=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
function load(path,require=()=>{throw Error('Unexpected import');}){
  const code=ts.transpileModule(readFileSync(new URL(path,root),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};new Function('require','exports',code)(require,exports);return exports;
}
const shapes=load('application/tactic-shapes.ts');
const formationSlots=load('application/formation-slots.ts');
const {buildTemporaryTacticsSeed}=load('application/temporary-tactics.ts',name=>{
  if(name==='./tactic-shapes')return shapes;
  if(name==='./formation-slots')return formationSlots;
  if(name==='./match-report-read.mjs')return reportRead;
  throw Error('Unexpected import: '+name);
});
const {archivedMatchReports}=load('application/match-report.ts',name=>({default:json(name.replace('../',''))}));
const report=()=>json('data-staging/thai-league-2/2026-27/match-29/report.json');
const build=(r=report(),club='Police Tero FC',season='2026/27')=>buildTemporaryTacticsSeed({club,season,report:r});
function available(result){assert.equal(result.status,'available',result.reason);return result;}
const failure=(r,reason)=>assert.deepEqual(r,{status:'unavailable',reason});

test('evidenced away XI and full bench seed a temporary selection with exact match provenance',()=>{
  const r=report(),seed=available(build(r)),rows=r.lineups.away;
  assert.equal(seed.club,r.away);assert.equal(seed.side,'away');assert.equal(seed.season,r.season);
  assert.equal(seed.matchReference,JSON.stringify(['thaileague','2026/27',226,29]));
  assert.equal(seed.matchLabel,'2026-09-19 · Khon Kaen United 2–0 Police Tero FC');
  assert.deepEqual(seed.source,{dataCategory:'PublicFact',kind:'match-lineup',reference:seed.matchReference,side:'away',date:r.date,home:r.home,away:r.away});
  assert.equal(seed.squad.length,rows.length);assert.equal(seed.tactic.xiPlayerIds.length,11);
  assert.equal(seed.tactic.benchPlayerIds.length,10);assert.equal(seed.benchLimit,10);
  assert.deepEqual(seed.squad.map(p=>[p.name,p.shirtNumber,p.sourcePosition]),rows.map(p=>[p.name,p.number,p.position]));
  assert.deepEqual(seed.tactic.benchPlayerIds,seed.squad.filter((_,index)=>!rows[index].starter).map(p=>p.id));
  assert.ok(seed.tactic.benchPlayerIds.every(id=>!seed.tactic.xiPlayerIds.includes(id)));
});

test('all approved archived sides retain their actual eleven and every substitute without truncation',()=>{
  let aboveDefault=0;
  for(const r of archivedMatchReports)for(const side of ['home','away']){
    const seed=available(build(r,r[side],r.season)),rows=r.lineups[side],benches=rows.filter(p=>!p.starter).length;
    assert.equal(seed.squad.length,rows.length);assert.equal(seed.tactic.xiPlayerIds.length,11);
    assert.equal(seed.tactic.benchPlayerIds.length,benches);assert.equal(seed.benchLimit,Math.max(9,benches));
    if(benches>9)aboveDefault++;
  }
  // 35 human-reviewed reports plus newer matches read automatically from official PDFs; a match whose
  // report does not reconcile with the official score keeps its line-up without events.
  assert.ok(archivedMatchReports.filter(r=>r.eventsAvailable!==false).length>=35);
  assert.ok(archivedMatchReports.filter(r=>r.eventsAvailable===false).every(r=>r.events.length===0));assert.ok(aboveDefault>0);
});

test('trial 4-3-3 reuses every existing phase and slot without declaring an official formation',()=>{
  const r=report(),seed=available(build(r));
  assert.equal(r.formation,null);assert.equal(seed.formationBasis,'experimental');assert.equal(seed.tactic.baseFormation,'4-3-3');
  assert.equal(seed.tactic.name,'Temporary practice');assert.equal(seed.tactic.lastEdited,'');
  assert.deepEqual(seed.tactic.phaseFormations,shapes.defaultPhaseFormations);
  for(const phase of shapes.tacticalPhases){
    const places=seed.tactic.placements[phase.id];
    assert.deepEqual(Object.keys(places),shapes.formations['4-3-3'].map(slot=>slot.id));
    assert.deepEqual(Object.values(places).sort(),[...seed.tactic.xiPlayerIds].sort());
  }
  assert.equal(seed.squad.find(p=>p.id===seed.tactic.placements.formation.gk).positionCode,'GK');
  assert.ok(seed.squad.every(p=>['GK','DF','MF','FW'].includes(p.positionCode)),'trial slots never overwrite factual positions');
  seed.tactic.placements.formation.gk=null;
  assert.ok(seed.tactic.placements['in-possession'].gk,'phase placement maps must be independent');
});

test('unknown biography, contracts, season statistics and substitute participation stay unknown',()=>{
  const seed=available(build());
  for(const player of seed.squad){
    for(const field of ['secondNationality','dateOfBirth','photoUrl','heightCm','parentClub','joinDate','contractEnd','salary','appearances','substituteAppearances','goals','assists','averageRating','squadSourceUrl','contractSourceUrl'])assert.equal(player[field],null,field);
    for(const field of ['nationality','preferredFoot','loanStatus','registrationStatus','contractStatus'])assert.equal(player[field],'Unknown',field);
    assert.equal(player.contractDataStatus,'Unknown');assert.equal(player.lastUpdatedAt,'');assert.deepEqual(player.recentForm,[]);
  }
  assert.ok(seed.tactic.benchPlayerIds.length>0);assert.ok(seed.squad.every(p=>p.appearances===null));
});

test('observation identities are deterministic and isolated from canonical players, other matches and sides',()=>{
  const original=report(),a=available(build(original)),again=available(build(original));
  assert.deepEqual(a,again);assert.equal(new Set(a.squad.map(p=>p.id)).size,a.squad.length);
  assert.ok(a.squad.every(p=>p.id.startsWith('temporary-match-player:')&&!p.id.startsWith('PLY_')));
  const other=structuredClone(original);other.sourceMatchNumber++;
  const b=available(build(other));assert.ok(a.squad.every(p=>!b.squad.some(q=>q.id===p.id)));
  const home=available(build(original,original.home));assert.ok(a.squad.every(p=>!home.squad.some(q=>q.id===p.id)));
  const corrected=structuredClone(original);corrected.lineups.away[0].name+=' CORRECTED';
  assert.notEqual(available(build(corrected)).squad[0].id,a.squad[0].id,'a corrected name is not silently merged into the prior observation');
});

test('wrong club, aliases, case changes and wrong season fail closed without borrowing a lineup',()=>{
  failure(build(report(),'Phrae United'),'wrong-club');failure(build(report(),'police tero fc'),'wrong-club');
  failure(build(report(),''),'wrong-club');failure(build(report(),'Police Tero FC','2025/26'),'wrong-season');
  failure(build(report(),'Police Tero FC','2026/2027'),'wrong-season');
});

test('incomplete or extra starting players never become an invented eleven',()=>{
  for(const starters of [0,10,12]){
    const r=report();r.lineups.away.forEach((p,index)=>{p.starter=index<starters;});
    failure(build(r),'incomplete-starting-xi');
  }
  const r=report();r.lineups.away=[];failure(build(r),'incomplete-starting-xi');
});

test('duplicate starter, bench overlap, or indistinguishable names are rejected instead of merged',()=>{
  for(const mutate of [
    rows=>{rows[1]={...rows[0]};},
    rows=>{rows[11]={...rows[0],starter:false};},
    rows=>{rows[1].name='  '+rows[0].name.toLowerCase()+'  ';},
    rows=>{rows.push({...rows.at(-1)});},
  ]){const r=report();mutate(r.lineups.away);failure(build(r),'duplicate-player');}
});

test('malformed participant records are neutral unavailable, not coerced into a valid squad',()=>{
  for(const mutate of [
    r=>{r.lineups.away=null;},r=>{r.lineups.away[0]=null;},
    r=>{r.lineups.away[0].starter='true';},r=>{r.lineups.away[0].captain=null;},
    r=>{r.lineups.away[0].name=' ';},r=>{r.lineups.away[0].number=0;},
    r=>{r.lineups.away[0].number=2.5;},r=>{r.lineups.away[0].position=undefined;},
    r=>{delete r.lineups.away[12];},
  ]){const r=report();mutate(r);failure(build(r),'invalid-lineup');}
});

test('malformed report identity, date, result or opposing lineup is rejected by the shared report contract',()=>{
  failure(build(null),'invalid-report');
  for(const mutate of [
    r=>{r.tournament=0;},r=>{r.sourceMatchNumber=NaN;},r=>{r.date='2026-02-30';},
    r=>{r.homeScore=null;},r=>{r.awayScore=-1;},r=>{r.home=r.away;},
    r=>{r.events=[];},r=>{r.lineups.home=[];},r=>{delete r.lineups.home[12];},
  ]){const r=report();mutate(r);failure(build(r),'invalid-report');}
});

test('null positions and a recorded zero-zero report are accepted without inventing player roles or stats',()=>{
  const r=report();r.lineups.away.forEach(p=>{p.position=null;});r.homeScore=0;r.awayScore=0;r.events=[];
  const seed=available(build(r));assert.equal(seed.tactic.xiPlayerIds.length,11);
  assert.ok(seed.squad.every(p=>p.positionCode===null&&p.positionStatus==='Unknown'&&p.sourcePosition==='Unknown'));
  assert.ok(seed.squad.every(p=>p.goals===null&&p.appearances===null));assert.match(seed.matchLabel,/0–0/);
});

test('a report with no listed substitutes remains an empty bench, not an inferred selection pool',()=>{
  const r=report();r.lineups.away=r.lineups.away.filter(p=>p.starter);r.homeScore=0;r.awayScore=0;r.events=[];
  const seed=available(build(r));assert.equal(seed.squad.length,11);assert.deepEqual(seed.tactic.benchPlayerIds,[]);
  assert.equal(seed.benchLimit,9);assert.ok(seed.squad.every(p=>p.appearances===null));
});

test('building and editing a temporary seed never mutates report facts, shared shapes or another seed',()=>{
  const r=report(),before=structuredClone(r),phaseBefore=structuredClone(shapes.defaultPhaseFormations),seed=available(build(r));
  seed.squad[0].name='Temporary edit';seed.tactic.xiPlayerIds.pop();seed.tactic.benchPlayerIds.length=0;
  seed.tactic.placements.formation.gk=null;seed.tactic.phaseFormations.formation='4-4-2';
  assert.deepEqual(r,before);assert.deepEqual(shapes.defaultPhaseFormations,phaseBefore);
  const fresh=available(build(r));assert.equal(fresh.tactic.xiPlayerIds.length,11);assert.equal(fresh.tactic.benchPlayerIds.length,10);
  assert.notEqual(fresh.squad[0].name,'Temporary edit');assert.ok(fresh.tactic.placements.formation.gk);
});

// 12 Nov 2026 (tester: Line Up put the latest XI in a default 4-3-3 while match day mode showed 4-3-1-2).
test('the match line-up graphic sets the shape and places every starter as match day mode does',()=>{
  const r=report(),starters=r.lineups.away.filter(p=>p.starter);
  const gk=starters.find(p=>p.position==='GK'),out=starters.filter(p=>p!==gk).map(p=>p.number);
  // Keeper, four at the back, three in midfield, one behind two strikers — as the graphic draws them.
  const lines=[[gk.number],out.slice(0,4),out.slice(4,7),[out[7]],out.slice(8,10)];
  const seed=available(buildTemporaryTacticsSeed({club:'Police Tero FC',season:'2026/27',report:r,formation:{formation:'4-3-3',drawn:'4-3-1-2',lines}}));
  assert.equal(seed.tactic.baseFormation,'4-3-1-2','the shape as drawn wins over its label');
  assert.equal(seed.formationSource,'graphic');
  assert.deepEqual(new Set(Object.values(seed.tactic.phaseFormations)),new Set(['4-3-1-2']),'the formation menu and the pitch use the drawn shape in every phase');
  const at=slot=>seed.squad.find(p=>p.id===seed.tactic.placements.formation[slot]).shirtNumber;
  assert.equal(at('gk'),gk.number);
  assert.deepEqual(['lb','lcb','rcb','rb'].map(at),out.slice(0,4),'back line left to right');
  assert.deepEqual(['lcm','dm','rcm'].map(at),out.slice(4,7));
  assert.equal(at('am'),out[7],'the player drawn behind the strikers plays there');
  assert.deepEqual(['lst','rst'].map(at),out.slice(8,10));
  assert.ok(Object.values(seed.tactic.placements).every(p=>JSON.stringify(p)===JSON.stringify(seed.tactic.placements.formation)));
});

test('a graphic that does not fit its shape, or misses a starter, keeps the default placement',()=>{
  const r=report(),starters=r.lineups.away.filter(p=>p.starter),nums=starters.map(p=>p.number);
  const wrongSizes=buildTemporaryTacticsSeed({club:'Police Tero FC',season:'2026/27',report:r,formation:{formation:'4-4-2',lines:[[nums[0]],nums.slice(1,4),nums.slice(4,8),nums.slice(8,11)]}});
  assert.equal(available(wrongSizes).tactic.baseFormation,'4-3-3');assert.equal(wrongSizes.formationSource,'default');
  const unknownShape=buildTemporaryTacticsSeed({club:'Police Tero FC',season:'2026/27',report:r,formation:{formation:'4-6-0',lines:[]}});
  assert.equal(available(unknownShape).formationSource,'default');
  assert.equal(available(build(r)).formationSource,'default','no graphic read');
});
