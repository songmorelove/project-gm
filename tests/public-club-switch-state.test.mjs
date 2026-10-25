import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const root=new URL('../',import.meta.url);
const compile=path=>ts.transpileModule(readFileSync(new URL(path,root),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,jsxFactory:'h'},
}).outputText;
function load(path,imports){const exports={};new Function('require','exports',compile(path))(imports,exports);return exports;}
const legacyCrests=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/club-crests.json',root),'utf8'));
const publicModel=load('application/public-football-context.ts',name=>name==='./club-crests'?{crestSrc:n=>legacyCrests.clubs.find(c=>c.name===n)?.src}:({default:JSON.parse(readFileSync(new URL(name.replace('../',''),root),'utf8'))}));
const {observeWorkspaceLocation}=load('application/workspace-location.ts',()=>{throw Error('Unexpected import');});
const club='thaileague:club:94',other='thaileague:club:42',third='thaileague:club:77';
const initialPath='/tactics?mainClub=thaileague%3Aclub%3A94&season=2026%2F27&lineUp=old-plan&board=old-board';
const h=(tag,props,...children)=>({tag,props:props??{},children});
const flatten=node=>node&&typeof node==='object'?[node,...(node.children??[]).flat(Infinity).flatMap(flatten)]:[];
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function hookRuntime(){
  const hooks=[];let cursor=0,effects=[];
  const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((value,index)=>Object.is(value,b[index]));
  const react={
    Fragment:'fragment',createContext:()=>({Provider:'PublicFootballContextProvider'}),useContext:()=>null,
    useState(initial){const index=cursor++;if(!hooks[index])hooks[index]={value:typeof initial==='function'?initial():initial};return [hooks[index].value,next=>{hooks[index].value=typeof next==='function'?next(hooks[index].value):next;}];},
    useRef(initial){const index=cursor++;if(!hooks[index])hooks[index]={value:{current:initial}};return hooks[index].value;},
    useMemo(fn,deps){const index=cursor++;if(!hooks[index]||!same(hooks[index].deps,deps))hooks[index]={value:fn(),deps};return hooks[index].value;},
    useCallback(fn,deps){return react.useMemo(()=>fn,deps);},
    useEffect(fn,deps){const index=cursor++,prior=hooks[index];if(!prior||!same(prior.deps,deps))effects.push(()=>{prior?.cleanup?.();hooks[index]={deps,cleanup:fn()};});},
    useLayoutEffect(fn,deps){react.useEffect(fn,deps);},
  };
  return {react,render(fn){cursor=0;effects=[];const value=fn();for(const effect of effects)effect();return value;},unmount(){for(const hook of hooks)hook?.cleanup?.();}};
}

// Real public URL model + real navigation observer, with a pending styled-dialog
// hook instead of browser UI. No server, credentials, private workspace or APIs.
function fixture(path=initialPath){
  const runtime=hookRuntime(),listeners=new Map(),pushes=[],replacements=[],events=[],requests=[];
  let url=new URL(path,'https://workspace.test'),options=null,pending=null;
  const forbidden=()=>{throw Error('Public club switching must not use native confirmation, cookies, storage or requests');};
  const document={};Object.defineProperty(document,'cookie',{get:forbidden,set:forbidden});
  const history={
    pushState(data,title,next){pushes.push({data,title,next:String(next)});url=new URL(next,url);},
    replaceState(data,title,next){replacements.push({data,title,next:String(next)});url=new URL(next,url);},
  };
  const browser={
    get location(){return url;},history,confirm:forbidden,localStorage:{getItem:forbidden,setItem:forbidden},sessionStorage:{getItem:forbidden,setItem:forbidden},
    addEventListener(type,fn){const set=listeners.get(type)??new Set();set.add(fn);listeners.set(type,set);},
    removeEventListener(type,fn){listeners.get(type)?.delete(fn);},
    dispatchEvent(event){events.push(event.type);for(const fn of listeners.get(event.type)??[])fn(event);return true;},
  };
  const cancel=()=>{pending?.(false);pending=null;};
  const confirm=message=>new Promise(resolve=>{cancel();pending=resolve;requests.push({message,resolve});});
  const imports=name=>{
    if(name==='react')return runtime.react;
    if(name.endsWith('/workspace-location'))return {observeWorkspaceLocation:listener=>observeWorkspaceLocation(listener,browser)};
    if(name.endsWith('/public-football-context'))return publicModel;
    if(name==='./coaching-confirm')return {useCoachingConfirm:value=>{options=value;return {confirm,cancel,dialog:h('StyledConfirmation',{options:value})};}};
    if(name.endsWith('.css'))return {};
    if(name==='./i18n')return {tr:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamTr:n=>n,personTr:n=>n,displayLocale:()=>'en-GB',useI18n:()=>({locale:'en',t:(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t,teamName:n=>n,personName:n=>n})};
    throw Error('Unexpected import: '+name);
  };
  const exports={};new Function('require','exports','h','React','window','history','document','fetch','localStorage','sessionStorage',compile('app/public-football-context.tsx'))(
    imports,exports,h,{Fragment:'fragment'},browser,history,document,forbidden,browser.localStorage,browser.sessionStorage);
  const render=()=>runtime.render(()=>exports.PublicFootballProvider({children:h('ChildWorkspace',{marker:'preserved-child'})}));
  const value=()=>{const tree=render();return flatten(tree).find(node=>node.tag==='PublicFootballContextProvider').props.value;};
  return {browser,pushes,replacements,events,requests,render,value,get options(){return options;},
    mount(){render();return value();},
    navigate(path,type='popstate'){url=new URL(path,url);browser.dispatchEvent(new Event(type));},
    unmount:()=>runtime.unmount(),
  };
}

test('provider starts unresolved, observes the real public URL and renders its styled confirmation alongside children',()=>{
  const f=fixture(),tree=f.render(),before=flatten(tree).find(node=>node.tag==='PublicFootballContextProvider').props.value;
  assert.equal(before.ready,false);assert.equal(f.value().ready,true);assert.equal(f.value().selection.mainClubId,club);
  assert.ok(flatten(f.render()).some(node=>node.tag==='StyledConfirmation'));
  assert.ok(flatten(f.render()).some(node=>node.tag==='ChildWorkspace'));
  assert.deepEqual(f.options,{temporary:true,title:'Switch team or season?',confirmLabel:'Switch and start again',cancelLabel:'Keep this practice'});
  assert.equal(f.pushes.length,0);assert.equal(f.replacements.length,0);
});

test('Tactics main-club switch keeps old URL and context until consent, and cancellation preserves the practice reference',async()=>{
  const f=fixture(),before=f.browser.location.href;f.mount().change({clubId:other});
  assert.equal(f.requests.length,1);assert.equal(f.browser.location.href,before);assert.equal(f.value().selection.mainClubId,club);
  assert.match(f.requests[0].message,/Phrae United.*2026\/27/);assert.match(f.requests[0].message,/ends your current practice/);
  assert.equal(f.pushes.length,0);f.requests[0].resolve(false);await tick();
  assert.equal(f.browser.location.href,before);assert.equal(f.value().selection.mainClubId,club);assert.equal(f.pushes.length,0);
  assert.equal(f.browser.location.searchParams.get('lineUp'),'old-plan');assert.equal(f.browser.location.searchParams.get('board'),'old-board');
});

test('confirmed switch updates only public URL context once and clears previous-club nested selections',async()=>{
  const f=fixture();f.mount().change({clubId:other});f.requests[0].resolve(true);await tick();
  assert.equal(f.pushes.length,1);assert.equal(f.pushes[0].data,null);assert.equal(f.pushes[0].title,'');
  assert.equal(f.browser.location.pathname,'/tactics');assert.equal(f.browser.location.searchParams.get('mainClub'),other);
  assert.equal(f.browser.location.searchParams.get('season'),'2026/27');assert.equal(f.browser.location.searchParams.has('lineUp'),false);assert.equal(f.browser.location.searchParams.has('board'),false);
  assert.equal(f.value().selection.club.name,'Phrae United');assert.deepEqual(f.events,['gm-navigation']);
  assert.equal(new URL(f.value().href('/#opposition'),f.browser.location).searchParams.get('mainClub'),other);
});

test('legacy hash Tactics and season changes use the same asynchronous guard',async()=>{
  const f=fixture('/?mainClub=thaileague%3Aclub%3A94&season=2026%2F27#tactics'),before=f.browser.location.href;
  f.mount().change({season:'2025/26'});assert.equal(f.requests.length,1);assert.equal(f.browser.location.href,before);
  f.requests[0].resolve(false);await tick();assert.equal(f.browser.location.href,before);
  f.value().change({season:'2025/26'});f.requests[1].resolve(true);await tick();
  assert.equal(f.value().selection.season,'2025/26');assert.equal(f.value().selection.error,null);assert.equal(f.browser.location.hash,'#tactics');
});

test('read-only pages switch immediately without a confirmation and keep the appropriate page',async()=>{
  const f=fixture('/?mainClub=thaileague%3Aclub%3A94&season=2026%2F27&team=Phrae+United&opponentPlayer=old#squad/old-player');
  f.mount().change({clubId:third});await tick();assert.equal(f.requests.length,0);assert.equal(f.pushes.length,1);
  assert.equal(f.value().selection.mainClubId,third);assert.equal(f.browser.location.hash,'#squad');
  assert.equal(f.browser.location.searchParams.has('team'),false);assert.equal(f.browser.location.searchParams.has('opponentPlayer'),false);
});

test('requesting the already active explicit context does not prompt or add history',async()=>{
  const f=fixture();f.mount().change({clubId:club,season:'2026/27'});await tick();
  assert.equal(f.requests.length,0);assert.equal(f.pushes.length,0);
});

test('a no-op context request cancels the prior switch even when its approval callback is already queued',async()=>{
  const f=fixture(),before=f.browser.location.href;f.mount().change({clubId:other});
  f.requests[0].resolve(true);f.value().change({clubId:club,season:'2026/27'});await tick();
  assert.equal(f.requests.length,1);assert.equal(f.browser.location.href,before);assert.equal(f.pushes.length,0);
});

test('a navigation while confirmation is pending invalidates it instead of redirecting the newly opened page',async()=>{
  for(const event of ['hashchange','popstate','gm-navigation']){
    const f=fixture();f.mount().change({clubId:other});f.navigate('/?mainClub=thaileague%3Aclub%3A94#opposition',event);
    const navigated=f.browser.location.href;f.value();f.requests[0].resolve(true);await tick();
    assert.equal(f.browser.location.href,navigated,event);assert.equal(f.pushes.length,0,event);
  }
});

test('away-and-back to the identical URL still invalidates a pending switch',async()=>{
  const f=fixture(),original=f.browser.location.href;f.mount().change({clubId:other});
  f.requests[0].resolve(true);f.navigate('/#squad');f.value();f.navigate(original);f.value();await tick();
  assert.equal(f.browser.location.href,original);assert.equal(f.pushes.length,0,'URL equality alone is not enough to revive consent');
});

test('multiple pending requests are latest-wins even when an earlier confirmation resolves later',async()=>{
  const f=fixture();f.mount().change({clubId:other});f.requests[0].resolve(true);f.value().change({clubId:third});assert.equal(f.requests.length,2);
  await tick();assert.equal(f.pushes.length,0,'superseded request cannot switch first');
  f.requests[1].resolve(true);await tick();assert.equal(f.pushes.length,1);assert.equal(f.value().selection.mainClubId,third);
  const g=fixture();g.mount().change({clubId:other});g.value().change({clubId:third});
  g.requests[1].resolve(true);await tick();g.requests[0].resolve(true);await tick();
  assert.equal(g.pushes.length,1);assert.equal(g.value().selection.mainClubId,third);
});

test('cancelling the newest request cannot revive an earlier pending switch',async()=>{
  const f=fixture(),before=f.browser.location.href;f.mount().change({clubId:other});f.value().change({clubId:third});
  f.requests[1].resolve(false);await tick();f.requests[0].resolve(true);await tick();
  assert.equal(f.browser.location.href,before);assert.equal(f.pushes.length,0);
});

test('late confirmation after provider unmount cannot write history or dispatch navigation',async()=>{
  const f=fixture(),before=f.browser.location.href;f.mount().change({clubId:other});f.requests[0].resolve(true);f.unmount();
  await tick();assert.equal(f.browser.location.href,before);assert.equal(f.pushes.length,0);assert.equal(f.events.length,0);
});

function confirmationFixture(options){
  const runtime=hookRuntime(),exports={},focus={count:0,focus(){this.count++;}};
  const ui=Object.fromEntries(['AlertDialog','AlertDialogContent','AlertDialogTitle','AlertDialogDescription','AlertDialogFooter','AlertDialogCancel','AlertDialogAction'].map(name=>[name,name]));
  const imports=name=>name==='react'?runtime.react:name.endsWith('/alert-dialog')?ui:name==='./i18n'?{tr:t=>t}:{};
  new Function('require','exports','h','document',compile('app/coaching-confirm.tsx'))(imports,exports,h,{activeElement:focus,fullscreenElement:null});
  return {render:()=>runtime.render(()=>exports.useCoachingConfirm(options)),unmount:()=>runtime.unmount(),focus};
}
const dialogNode=(value,tag)=>flatten(value.dialog).find(node=>node.tag===tag);

test('styled confirmation keeps persistent and temporary default labels unchanged',()=>{
  for(const [options,title] of [[undefined,'Replace unsaved changes?'],[{temporary:true},'Replace this practice?']]){
    const f=confirmationFixture(options),value=f.render();
    assert.deepEqual(dialogNode(value,'AlertDialogTitle').children,[title]);
    assert.deepEqual(dialogNode(value,'AlertDialogCancel').children,['Keep editing']);
    assert.deepEqual(dialogNode(value,'AlertDialogAction').children,['Continue']);f.unmount();
  }
});

test('styled confirmation custom labels preserve cancel/confirm behavior and temporary wording',async()=>{
  const f=confirmationFixture({temporary:true,title:'Switch club?',confirmLabel:'Switch club',cancelLabel:'Stay here'});
  let value=f.render();const answer=value.confirm('Your trial will be cleared.');value=f.render();
  assert.equal(value.dialog.props.open,true);assert.deepEqual(dialogNode(value,'AlertDialogTitle').children,['Switch club?']);
  assert.deepEqual(dialogNode(value,'AlertDialogCancel').children,['Stay here']);assert.deepEqual(dialogNode(value,'AlertDialogAction').children,['Switch club']);
  assert.doesNotMatch(JSON.stringify(dialogNode(value,'AlertDialogDescription')),/saved club plan/);
  dialogNode(value,'AlertDialogCancel').props.onClick();assert.equal(await answer,false);assert.equal(f.render().dialog.props.open,false);
  const accepted=f.render().confirm('Switch now?');dialogNode(f.render(),'AlertDialogAction').props.onClick();assert.equal(await accepted,true);f.unmount();
});

test('styled confirmation resolves superseded and unmounted requests as cancellation',async()=>{
  const f=confirmationFixture({temporary:true}),first=f.render().confirm('First'),second=f.render().confirm('Second');
  assert.equal(await first,false);f.unmount();assert.equal(await second,false);
});

test('styled confirmation exposes stable callbacks and programmatic cancellation closes the dialog',async()=>{
  const f=confirmationFixture({temporary:true}),before=f.render(),answer=before.confirm('Pending switch');
  const opened=f.render();assert.equal(opened.confirm,before.confirm);assert.equal(opened.cancel,before.cancel);
  opened.cancel();assert.equal(await answer,false);const closed=f.render();assert.equal(closed.dialog.props.open,false);
  assert.equal(closed.cancel,before.cancel);f.unmount();
});
