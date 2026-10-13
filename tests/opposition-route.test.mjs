import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../application/opposition-route.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {readOppositionRoute,oppositionUrl}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const base='https://workspace.test/?mainClub=Police+Tero+FC&season=2026%2F27&workspace=club-7#opposition';

test('absent opponent means Next while an empty or unknown name remains explicit Explore',()=>{
  assert.deepEqual(readOppositionRoute(base),{selectedOpponent:null,mode:'next',panel:'briefing',matchKey:null});
  for(const name of ['', 'unknown', ' Phrae United', 'สโมสรทดสอบ']){
    const url=new URL(base);url.searchParams.set('opponent',name);
    assert.deepEqual(readOppositionRoute(url),{selectedOpponent:name,mode:'explore',panel:'briefing',matchKey:null});
  }
});

test('panel allowlist defaults to briefing and only Matches reads a reportMatch key',()=>{
  for(const panel of ['briefing','lineups','players','matches','unknown','Matches','']){
    const url=new URL(base);url.searchParams.set('reportTab',panel);url.searchParams.set('reportMatch','["snapshot","2026/27",226,1,"A","B"]');
    const route=readOppositionRoute(url);
    assert.equal(route.panel,['lineups','players','matches'].includes(panel)?panel:'briefing');
    assert.equal(route.matchKey,panel==='matches'?url.searchParams.get('reportMatch'):null);
  }
});

test('changing opponent preserves main club and workspace context while clearing stale nested context',()=>{
  const start=new URL(base);start.searchParams.set('opponent','Phrae United');start.searchParams.set('team','Legacy club');
  start.searchParams.set('reportTab','matches');start.searchParams.set('reportMatch','old-match');start.searchParams.set('opponentPlayer','old-player');
  const before=start.href,url=oppositionUrl(start,{selectedOpponent:'PATTAYA UNITED'});
  assert.equal(start.href,before,'the caller URL is immutable');
  assert.deepEqual(readOppositionRoute(url),{selectedOpponent:'PATTAYA UNITED',mode:'explore',panel:'briefing',matchKey:null});
  for(const [key,value] of [['mainClub','Police Tero FC'],['season','2026/27'],['workspace','club-7']]) assert.equal(url.searchParams.get(key),value);
  for(const key of ['team','opponentPlayer','reportMatch']) assert.equal(url.searchParams.has(key),false);
  assert.equal(url.hash,'#opposition');
});

test('returning to Next removes explicit opponent selection and stale profile or match details',()=>{
  const start=new URL(base);start.searchParams.set('opponent','');start.searchParams.set('opponentPlayer','stale');start.searchParams.set('team','Legacy');
  const url=oppositionUrl(start,{selectedOpponent:null});
  assert.deepEqual(readOppositionRoute(url),{selectedOpponent:null,mode:'next',panel:'briefing',matchKey:null});
  assert.equal(url.searchParams.has('opponent'),false);
  assert.equal(url.searchParams.has('opponentPlayer'),false);
  assert.equal(url.searchParams.has('team'),false);
  assert.equal(readOppositionRoute(oppositionUrl(url,{selectedOpponent:''})).mode,'explore');
});

test('panel and match updates retain opponent and clear details belonging to other panels',()=>{
  const selected=oppositionUrl(base,{selectedOpponent:'Phrae United',panel:'players'});
  selected.searchParams.set('opponentPlayer','known-player');
  assert.equal(oppositionUrl(selected,{panel:'players'}).searchParams.get('opponentPlayer'),'known-player');
  const match=oppositionUrl(selected,{panel:'matches',matchKey:'key with / and [brackets]'});
  assert.deepEqual(readOppositionRoute(match),{selectedOpponent:'Phrae United',mode:'explore',panel:'matches',matchKey:'key with / and [brackets]'});
  assert.equal(match.searchParams.has('opponentPlayer'),false);
  assert.equal(oppositionUrl(match,{}).searchParams.get('reportMatch'),'key with / and [brackets]');
  assert.equal(oppositionUrl(match,{matchKey:null}).searchParams.has('reportMatch'),false);
  const lineup=oppositionUrl(match,{panel:'lineups'});
  assert.equal(lineup.searchParams.has('reportMatch'),false);
  assert.equal(lineup.searchParams.get('opponent'),'Phrae United');
});

test('new selections may explicitly link to a chosen panel and match without borrowing the old fixture',()=>{
  const old=oppositionUrl(base,{selectedOpponent:'Phrae United',panel:'matches',matchKey:'old'});
  const selected=oppositionUrl(old,{selectedOpponent:'PATTAYA UNITED',panel:'matches',matchKey:'new'});
  assert.equal(readOppositionRoute(selected).matchKey,'new');
  const noMatch=oppositionUrl(old,{selectedOpponent:'PATTAYA UNITED',panel:'matches'});
  assert.equal(readOppositionRoute(noMatch).matchKey,null);
});

test('deep links and simulated Back/Forward restore exact selection, panel and match with no implicit state',()=>{
  const history=[new URL(base)];
  history.push(oppositionUrl(history.at(-1),{selectedOpponent:'Phrae United'}));
  history.push(oppositionUrl(history.at(-1),{panel:'matches',matchKey:'official-fixture'}));
  history.push(oppositionUrl(history.at(-1),{selectedOpponent:null}));
  const states=history.map(readOppositionRoute);
  for(const index of [3,2,1,0,1,2,3]){
    const freshUrl=new URL(history[index].href);
    assert.deepEqual(readOppositionRoute(freshUrl),states[index]);
    assert.equal(freshUrl.searchParams.get('mainClub'),'Police Tero FC');
  }
  assert.equal(states[2].matchKey,'official-fixture');
  assert.equal(states[3].mode,'next');
});

test('entering Opposition sets its hash and preserves unrelated query values and origin/path',()=>{
  const start='https://workspace.test/pilot?mainClub=Main&view=table&keep=a%2Bb&keep=c#competitions';
  const url=oppositionUrl(start,{selectedOpponent:'A & B',panel:'players'});
  assert.equal(url.origin,'https://workspace.test');assert.equal(url.pathname,'/pilot');
  assert.deepEqual(url.searchParams.getAll('keep'),['a+b','c']);
  assert.equal(url.searchParams.get('view'),'table');assert.equal(url.searchParams.get('mainClub'),'Main');
  assert.equal(url.hash,'#opposition');assert.equal(readOppositionRoute(url).selectedOpponent,'A & B');
});
