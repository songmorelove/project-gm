import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../app/player-match-history.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'h',target:ts.ScriptTarget.ES2022}}).outputText;
const TEST_PLAYER_A='TEST_ONLY_FOCUS_PLAYER_A',TEST_PLAYER_B='TEST_ONLY_FOCUS_PLAYER_B';
const flush=()=>new Promise(resolve=>setImmediate(resolve));

// A deterministic component harness, not a browser: stable hook/ref slots,
// dependency-aware effect cleanup, committed host refs before layout effects,
// keyed host replacement, and removal of focus when its host is disconnected.
// It intentionally leaves browser keyboard/scroll behavior to interaction QC.
function fixture(){
 const hooks=[],requests=[],focusCalls=[];
 const outside={label:'TEST_ONLY_EXTERNAL_FOCUS'};
 let cursor=0,layoutQueue=[],effectQueue=[],hosts=new Map(),playerId,mounted=false,dirty=false,activeElement=outside,updatesAfterUnmount=0;
 const changed=(before,after)=>!before||!after||before.length!==after.length||after.some((value,index)=>!Object.is(value,before[index]));
 const effect=(queue,fn,deps)=>{
  const index=cursor++,slot=hooks[index]??(hooks[index]={});
  if(changed(slot.deps,deps)){slot.deps=deps;queue.push(()=>{slot.cleanup?.();slot.cleanup=fn();});}
 };
 const react={
  useState(initial){
   const index=cursor++;
   if(!(index in hooks))hooks[index]={value:typeof initial==='function'?initial():initial};
   return [hooks[index].value,value=>{
    if(!mounted){updatesAfterUnmount++;return;}
    const next=typeof value==='function'?value(hooks[index].value):value;
    if(!Object.is(next,hooks[index].value)){hooks[index].value=next;dirty=true;}
   }];
  },
  useRef(initial){const index=cursor++;return hooks[index]??(hooks[index]={current:initial});},
  useLayoutEffect(fn,deps){effect(layoutQueue,fn,deps);},
  useEffect(fn,deps){effect(effectQueue,fn,deps);},
 };
 const require=name=>{
  if(name==='react')return react;
  if(name==='lucide-react')return {BarChart3:'icon'};
  throw Error('Unexpected import '+name);
 };
 const fetch=(url,options)=>new Promise((resolve,reject)=>requests.push({url,options,resolve,reject}));
 const h=(tag,props,...children)=>({tag,props:props??{},children});
 const exports={};
 new Function('require','exports','h','fetch','React',compiled)(require,exports,h,fetch,{Fragment:'fragment'});

 function commit(tree){
  const nextHosts=new Map();
  function visit(node,path){
   if(Array.isArray(node)){node.forEach((child,index)=>visit(child,path+'.'+index));return;}
   if(!node||typeof node!=='object')return;
   const key=path+':'+node.tag+':'+(node.props.key??'');
   const host=hosts.get(key)??{focus(options){
    assert.equal(host.connected,true,'focus must target a committed host');
    assert.equal(host.disabled,false,'focus must not target a disabled button');
    assert.ok(host.tag==='button'||Number.isInteger(host.props.tabIndex),'focus target must be keyboard focusable');
    activeElement=host;focusCalls.push({host,options});
   }};
   Object.assign(host,{tag:node.tag,props:node.props,children:node.children,disabled:!!node.props.disabled,connected:true});
   nextHosts.set(key,host);
   node.children.forEach((child,index)=>visit(child,key+'.'+index));
  }
  visit(tree,'root');
  for(const [key,host] of hosts){
   if(!nextHosts.has(key)){host.connected=false;if(activeElement===host)activeElement=outside;}
   if(host.props.ref)host.props.ref.current=null;
  }
  hosts=nextHosts;
  for(const host of hosts.values())if(host.props.ref)host.props.ref.current=host;
 }
 function render(nextPlayer=playerId){
  playerId=nextPlayer;mounted=true;dirty=false;cursor=0;layoutQueue=[];effectQueue=[];
  commit(exports.PlayerMatchHistory({playerId}));
  layoutQueue.forEach(run=>run());
  effectQueue.forEach(run=>run());
 }
 function find(predicate){return [...hosts.values()].find(predicate);}
 function button(label){return find(host=>host.tag==='button'&&host.children.includes(label));}
 return {
  render,requests,focusCalls,outside,button,
  rows:()=>find(host=>host.props['aria-label']==='Match history rows'),
  section:()=>find(host=>host.tag==='section'&&host.props['aria-label']==='Player match history'),
  get activeElement(){return activeElement;},
  get updatesAfterUnmount(){return updatesAfterUnmount;},
  focusOutside(){activeElement=outside;},
  press(label){const host=button(label);assert.ok(host,'button exists: '+label);assert.equal(host.disabled,false);activeElement=host;host.props.onClick();render();},
  async respond(index,response){assert.ok(requests[index],'request exists: '+index);requests[index].resolve(response);await flush();if(dirty)render();},
  async reject(index){requests[index].reject(Error('TEST_ONLY_LATE_NETWORK_FAILURE'));await flush();if(dirty)render();},
  unmount(){mounted=false;hooks.forEach(slot=>slot.cleanup?.());for(const host of hosts.values()){host.connected=false;if(host.props.ref)host.props.ref.current=null;}hosts.clear();activeElement=outside;},
 };
}

function pageResponse(playerId,page,total){
 const count=Math.min(5,Math.max(0,total-page*5));
 return {ok:true,json:async()=>({page,pageSize:5,total,hasPrevious:page>0,hasNext:page*5+count<total,matches:Array.from({length:count},(_,index)=>({
  canonicalPlayerId:playerId,sourceReference:'TEST_ONLY_MATCH_'+(page*5+index),revision:1,date:'2026-01-01',
  opponent:'TEST_ONLY_OPPONENT',home:'TEST_ONLY_HOME',away:'TEST_ONLY_AWAY',homeScore:0,awayScore:0,
  selection:'Started',goals:0,ownGoals:0,minutes:null,assists:null,
 }))})};
}
async function loaded(total=6){const f=fixture();f.render(TEST_PLAYER_A);await f.respond(0,pageResponse(TEST_PLAYER_A,0,total));return f;}
function assertFocused(f,host){assert.ok(host);assert.equal(f.activeElement,host);assert.deepEqual(f.focusCalls.at(-1),{host,options:{preventScroll:true}});}

test('initial history does not steal focus; Next to the last page focuses its rows',async()=>{
 const f=await loaded();
 assert.equal(f.activeElement,f.outside);assert.equal(f.focusCalls.length,0);
 f.press('Next');assert.equal(f.focusCalls.length,0);assert.equal(f.button('Next').disabled,true);
 await f.respond(1,pageResponse(TEST_PLAYER_A,1,6));
 assert.equal(f.button('Next').disabled,true);assert.equal(f.button('Previous').disabled,false);
 assertFocused(f,f.rows());assert.equal(f.rows().props.tabIndex,0);
 f.render();assert.equal(f.focusCalls.length,1,'unchanged renders must not refocus');
});

test('Previous to the first page focuses rows when Previous becomes disabled',async()=>{
 const f=await loaded();f.press('Next');await f.respond(1,pageResponse(TEST_PLAYER_A,1,6));
 const lastPageRows=f.rows();f.press('Previous');await f.respond(2,pageResponse(TEST_PLAYER_A,0,6));
 assert.equal(f.button('Previous').disabled,true);assert.equal(f.button('Next').disabled,false);
 assert.notEqual(f.rows(),lastPageRows);assert.equal(lastPageRows.connected,false);assertFocused(f,f.rows());
});

test('navigation retains its direction button while another page is available',async()=>{
 const f=await loaded(16);
 f.press('Next');await f.respond(1,pageResponse(TEST_PLAYER_A,1,16));assertFocused(f,f.button('Next'));
 f.press('Next');await f.respond(2,pageResponse(TEST_PLAYER_A,2,16));assertFocused(f,f.button('Next'));
 f.press('Previous');await f.respond(3,pageResponse(TEST_PLAYER_A,1,16));assertFocused(f,f.button('Previous'));
});

for(const status of [503,409]){
 test(`page ${status} response focuses Back to latest, and a successful retry focuses rows`,async()=>{
  const f=await loaded();f.press('Next');await f.respond(1,{ok:false,status});
  assertFocused(f,f.button('Back to latest'));assert.equal(f.button('Next').disabled,true);
  f.press('Back to latest');assert.match(f.requests[2].url,/page=0$/);
  await f.respond(2,pageResponse(TEST_PLAYER_A,0,6));assertFocused(f,f.rows());
 });
 test(`retry after ${status} focuses Try again if the request fails again`,async()=>{
  const f=await loaded();f.press('Next');await f.respond(1,{ok:false,status});f.press('Back to latest');
  await f.respond(2,{ok:false,status});assertFocused(f,f.button('Try again'));
  f.press('Try again');await f.respond(3,pageResponse(TEST_PLAYER_A,0,1));assertFocused(f,f.rows());
 });
}

test('retry resolving to empty history focuses the stable accessible history section',async()=>{
 const f=await loaded();f.press('Next');await f.respond(1,{ok:false,status:409});f.press('Back to latest');
 await f.respond(2,pageResponse(TEST_PLAYER_A,0,0));
 assert.equal(f.rows(),undefined);assert.equal(f.section().props.tabIndex,-1);assertFocused(f,f.section());
});

for(const action of ['navigation','retry']){
 test(`switching players during ${action} does not transfer focus or accept the aborted response`,async()=>{
  const f=await loaded();f.press('Next');let oldRequest=1;
  if(action==='retry'){await f.respond(1,{ok:false,status:503});f.press('Back to latest');oldRequest=2;}
  f.render(TEST_PLAYER_B);f.focusOutside();
  assert.equal(f.requests[oldRequest].options.signal.aborted,true);
  const calls=f.focusCalls.length;
  await f.respond(oldRequest+1,pageResponse(TEST_PLAYER_B,0,6));
  assert.equal(f.activeElement,f.outside);assert.equal(f.focusCalls.length,calls);
  const secondPlayerRows=f.rows();
  await f.respond(oldRequest,pageResponse(TEST_PLAYER_A,action==='retry'?0:1,6));
  assert.equal(f.rows(),secondPlayerRows);assert.equal(f.activeElement,f.outside);assert.equal(f.focusCalls.length,calls);
  f.press('Next');await f.respond(oldRequest+2,pageResponse(TEST_PLAYER_B,1,6));assertFocused(f,f.rows());
 });
}

test('an aborted navigation rejection cannot replace the newly selected player or move focus',async()=>{
 const f=await loaded();f.press('Next');f.render(TEST_PLAYER_B);f.focusOutside();
 await f.reject(1);assert.equal(f.button('Try again'),undefined);assert.equal(f.focusCalls.length,0);
 await f.respond(2,pageResponse(TEST_PLAYER_B,0,1));assert.equal(f.activeElement,f.outside);assert.equal(f.focusCalls.length,0);
});

for(const outcome of ['success','error']){
 test(`unmount aborts a pending navigation and its late ${outcome} cannot update state or focus`,async()=>{
  const f=await loaded();f.press('Next');f.unmount();assert.equal(f.requests[1].options.signal.aborted,true);
  if(outcome==='success')await f.respond(1,pageResponse(TEST_PLAYER_A,1,6));else await f.reject(1);
  assert.equal(f.updatesAfterUnmount,0);assert.equal(f.focusCalls.length,0);assert.equal(f.activeElement,f.outside);
 });
}
