import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../application/workspace-location.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {observeWorkspaceLocation}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

function fixture(path='/#squad') {
  const events=new Map(),reads=[],replacements=[];
  let url=new URL(path,'https://workspace.test'),canonical=url.pathname+url.search+url.hash;
  const browser={get location(){return url;},history:{replaceState(data,title,next){
    replacements.push({data,title,next});url=new URL(next,url);canonical=url.pathname+url.search+url.hash;
  }},addEventListener(type,fn){const handlers=events.get(type)??new Set();handlers.add(fn);events.set(type,handlers);},
  removeEventListener(type,fn){events.get(type)?.delete(fn);}};
  return {browser,reads,replacements,events,subscribe:()=>observeWorkspaceLocation(v=>reads.push(v),browser),
    navigate(path,type){url=new URL(path,url);for(const listener of events.get(type)??[])listener();},
    frameworkRefresh(){url=new URL(canonical,url);return url.pathname+url.search+url.hash;}};
}

test('initial read keeps deep links and does not mutate browser history',()=>{
  const f=fixture('/?team=Phrae+United#competitions');f.subscribe();
  assert.deepEqual(f.reads,['/?team=Phrae+United#competitions']);assert.equal(f.replacements.length,0);
});
test('native hash change synchronizes canonical URL before a later framework refresh',()=>{
  const f=fixture();f.subscribe();f.navigate('/#fixtures','hashchange');
  assert.deepEqual(f.replacements,[{data:null,title:'',next:'/#fixtures'}]);
  assert.equal(f.frameworkRefresh(),'/#fixtures');assert.equal(f.reads.at(-1),'/#fixtures');
  f.navigate('/?team=Phrae+United#competitions','hashchange');
  assert.equal(f.frameworkRefresh(),'/?team=Phrae+United#competitions');
});
test('player, planner and encoded query context survive without adding history entries',()=>{
  const f=fixture();f.subscribe();
  for(const path of ['/#squad/PLY_000002','/squad-planner#squad','/?team=PATTAYA+UNITED&opponentPlayer=%5B%22x%22%5D#competitions']) {
    f.navigate(path,'hashchange');assert.equal(f.replacements.at(-1).next,path);assert.equal(f.reads.at(-1),path);
  }
  // The fake exposes no pushState: every transition must replace, not append.
  assert.equal(f.replacements.length,3);
});
test('popstate and explicit navigation notification read current URL without rewriting it',()=>{
  const f=fixture();f.subscribe();
  f.navigate('/#calendar','popstate');f.navigate('/#fixtures','popstate');
  f.navigate('/scouting?view=Pipeline','gm-navigation');
  assert.deepEqual(f.reads,['/#squad','/#calendar','/#fixtures','/scouting?view=Pipeline']);
  assert.equal(f.replacements.length,0);
});
test('cleanup and strict-mode remount do not leave duplicate listeners; resize is not navigation',()=>{
  const f=fixture(),stop=f.subscribe();stop();f.subscribe();
  f.navigate('/#fixtures','hashchange');assert.equal(f.replacements.length,1);
  assert.equal(f.events.has('resize'),false);
  assert.ok([...f.events.values()].every(handlers=>handlers.size===1));
});
test('shared shell uses the location observer rather than an independent hash-only listener',()=>{
  const shell=readFileSync(new URL('../app/club-workspace.tsx',import.meta.url),'utf8');
  assert.match(shell,/useEffect\(\(\)=>observeWorkspaceLocation\(/);
});
test('team and opponent-player navigation use public History API state, not framework bypass markers',()=>{
  let calls=0;
  for(const file of ['team-overview.tsx','team-players.tsx']) {
    const code=readFileSync(new URL('../app/'+file,import.meta.url),'utf8');
    const tree=ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    function visit(node) {
      if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&
        node.expression.expression.getText(tree)==='history'&&['pushState','replaceState'].includes(node.expression.name.text)) {
        assert.equal(node.arguments[0]?.kind,ts.SyntaxKind.NullKeyword,file+': '+node.getText(tree));calls++;
      }
      ts.forEachChild(node,visit);
    }
    visit(tree);
  }
  assert.equal(calls,7); // + previous/next player on the profile (replaceState), + Back to the calendar/results and openTeamPage (26 Oct)
});
