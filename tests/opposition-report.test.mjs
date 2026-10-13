import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const code=ts.transpileModule(readFileSync(new URL('../application/opposition-report.ts',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022},
}).outputText;
const linkedCode=code.replace("'./matchday-fixture-state.mjs'",JSON.stringify(new URL('../application/matchday-fixture-state.mjs',import.meta.url).href));
const {buildOppositionReport}=await import('data:text/javascript;base64,'+Buffer.from(linkedCode).toString('base64'));
const mainClub='Main club',opponent='Next opponent',other='Another club',asOf='2026-10-07';
const emptyForm={played:0,won:0,drawn:0,lost:0,scored:0,conceded:0};
const fixture=(changes={})=>({round:1,date:'2026-10-10',kickoffAsDisplayed:'—',home:mainClub,away:opponent,
  homeScore:null,awayScore:null,venue:null,eventStatus:'SCHEDULED',...changes});
const result=(changes={})=>fixture({date:'2026-10-01',home:opponent,away:other,homeScore:2,awayScore:1,eventStatus:'FINISHED',...changes});
const report=(matches,changes={})=>buildOppositionReport({mainClub,matches,asOf,...changes});

test('next opponent comes from the nearest valid scheduled main-club fixture across competitions',()=>{
  const league=fixture({date:'2026-10-15',competition:'Thai League 2'});
  const cup=fixture({date:'2026-10-09',home:other,away:mainClub,competition:'FA Cup'});
  const model=report([league,fixture({date:'2026-10-08',home:other,away:opponent}),cup]);
  assert.equal(model.mode,'next');
  assert.equal(model.mainClub,mainClub);
  assert.equal(model.nextFixture,cup);
  assert.equal(model.nextOpponent,other);
  assert.equal(model.opponentName,other);
  assert.equal(model.selectionError,null);
});

test('finished, cancelled, postponed, abandoned, past, undated and invalid fixtures cannot be next',()=>{
  const excluded=['FINISHED','CANCELLED','POSTPONED','ABANDONED'].map(eventStatus=>fixture({date:asOf,eventStatus,homeScore:0,awayScore:0}));
  excluded.push(fixture({date:'2026-10-06'}),fixture({date:null}),fixture({date:'2026-02-30'}),
    fixture({date:'2026-99-01'}),fixture({date:'2026-10-7'}),fixture({away:mainClub}),fixture({away:''}));
  const next=fixture({date:'2026-10-08'});
  const model=report([...excluded,next]);
  assert.equal(model.nextFixture,next);
  const empty=report(excluded);
  assert.equal(empty.nextFixture,null);
  assert.equal(empty.nextOpponent,null);
  assert.equal(empty.opponentName,null);
  assert.deepEqual(empty.recentResults,[]);
  assert.deepEqual(empty.form,emptyForm);
});

test('same-day scheduled fixture is eligible and zero score placeholders remain upcoming',()=>{
  const next=fixture({date:asOf,homeScore:0,awayScore:0});
  const model=report([next,result()]);
  assert.equal(model.nextFixture,next);
  assert.equal(model.form.played,1);
  assert.equal(model.latestResult.date,'2026-10-01');
  assert.ok(!model.recentResults.includes(next));
});

test('legacy fixture status semantics are reused without treating scheduled 0–0 as a result',()=>{
  const upcoming=fixture({eventStatus:undefined});
  const actual=result({eventStatus:undefined,homeScore:0,awayScore:0});
  const model=report([upcoming,actual]);
  assert.equal(model.nextFixture,upcoming);
  assert.deepEqual(model.form,{played:1,won:0,drawn:1,lost:0,scored:0,conceded:0});
});

test('explicit explore choice preserves main club and the separate real next-fixture shortcut',()=>{
  const next=fixture();
  const studied=result({home:other,away:opponent,homeScore:1,awayScore:4});
  const model=report([next,studied],{selectedOpponent:other});
  assert.equal(model.mode,'explore');
  assert.equal(model.mainClub,mainClub);
  assert.equal(model.opponentName,other);
  assert.equal(model.nextFixture,next);
  assert.equal(model.nextOpponent,opponent);
  assert.deepEqual(model.form,{played:1,won:0,drawn:0,lost:1,scored:1,conceded:4});
  assert.equal(report([next],{selectedOpponent:opponent}).mode,'explore','manual selection remains explicit even for the real next opponent');
  assert.equal(report([next],{selectedOpponent:null}).mode,'next');
});

test('exact-name manual validation rejects self, unknown, whitespace and case changes without fallback',()=>{
  const next=fixture();
  for(const selectedOpponent of [mainClub,'Unknown','',` ${opponent}`,opponent.toLowerCase()]){
    const model=report([next,result()],{selectedOpponent});
    assert.equal(model.mode,'explore');
    assert.equal(model.selectionError,selectedOpponent===mainClub?'own-club':'unknown-opponent');
    assert.equal(model.opponentName,null);
    assert.equal(model.nextFixture,next);
    assert.equal(model.latestResult,null);
    assert.deepEqual(model.recentResults,[]);
    assert.deepEqual(model.form,emptyForm);
  }
});

test('opponent options combine catalog and known clubs without self or duplicates; no upcoming is not a fallback',()=>{
  const model=report([result()],{clubNames:[other,'Known club',mainClub,other,'']});
  assert.deepEqual(model.opponentOptions,[other,'Known club',opponent]);
  assert.equal(model.opponentName,null);
  const manual=report([],{selectedOpponent:'Known club',clubNames:['Known club']});
  assert.equal(manual.opponentName,'Known club');
  assert.equal(manual.nextFixture,null);
  assert.equal(manual.selectionError,null);
  assert.deepEqual(manual.form,emptyForm);
});

test('recent form uses only dated completed opponent matches through asOf from the opponent perspective',()=>{
  const win=result({date:'2026-10-07',home:other,away:opponent,homeScore:1,awayScore:3,fixtureKey:'win',sourceReference:'official:win'});
  const draw=result({date:'2026-10-06',homeScore:2,awayScore:2,fixtureKey:'draw'});
  const loss=result({date:'2026-10-05',homeScore:0,awayScore:1,fixtureKey:'loss'});
  const older=result({date:'2026-10-04',homeScore:8,awayScore:0});
  const ignored=[result({date:'2026-10-08'}),result({date:null}),result({date:'2026-02-30'}),
    result({home:mainClub,away:other}),result({homeScore:null}),result({awayScore:undefined}),result({homeScore:-1}),
    ...['SCHEDULED','POSTPONED','CANCELLED','ABANDONED'].map(eventStatus=>result({date:asOf,eventStatus}))];
  const matches=[fixture(),older,loss,win,...ignored,draw];
  const model=report(matches,{recentLimit:3});
  assert.deepEqual(model.recentResults,[win,draw,loss]);
  assert.equal(model.latestResult,win);
  assert.equal(model.latestResult.sourceReference,'official:win');
  assert.deepEqual(model.form,{played:3,won:1,drawn:1,lost:1,scored:5,conceded:4});
});

test('same-date matches keep catalog order without inferring kickoff order or mutating inputs',()=>{
  const first=Object.freeze(fixture({fixtureKey:'first',kickoffAsDisplayed:'—'}));
  const second=Object.freeze(fixture({fixtureKey:'second',kickoffAsDisplayed:'15:00',away:other}));
  const older=Object.freeze(result({fixtureKey:'result-first',kickoffAsDisplayed:'—'}));
  const sameDay=Object.freeze(result({fixtureKey:'result-second',kickoffAsDisplayed:'20:00'}));
  const matches=Object.freeze([first,second,older,sameDay]);
  const model=report(matches);
  assert.equal(model.nextFixture,first);
  assert.deepEqual(model.recentResults,[older,sameDay]);
  assert.deepEqual(matches,[first,second,older,sameDay]);
  assert.deepEqual(report(matches),model);
});

test('default form window is five; explicit zero window does not invent results or suppress latest evidence',()=>{
  const matches=[fixture(),...Array.from({length:7},(_,i)=>result({date:`2026-10-0${i+1}`}))];
  assert.equal(report(matches).form.played,5);
  const empty=report(matches,{recentLimit:0});
  assert.deepEqual(empty.form,emptyForm);
  assert.deepEqual(empty.recentResults,[]);
  assert.equal(empty.latestResult.date,asOf);
});

test('changing main club or asOf resolves a new next opponent from the supplied current catalog',()=>{
  const first=fixture({date:'2026-10-08'}),later=fixture({date:'2026-10-12',away:other});
  assert.equal(report([first,later]).nextOpponent,opponent);
  assert.equal(report([first,later],{mainClub:other}).nextOpponent,mainClub);
  assert.equal(report([first,later],{asOf:'2026-10-09'}).nextOpponent,other);
  assert.equal(report([first,later],{asOf:'2027-01-01'}).nextFixture,null);
  assert.throws(()=>report([],{asOf:'not-a-date'}),RangeError);
});
