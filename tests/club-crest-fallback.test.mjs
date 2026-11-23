import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const base=new URL('../',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('data-staging/thai-league-2/2026-27/club-crests.json',base)));
const source=readFileSync(new URL('app/club-crest.tsx',base),'utf8');
// Exercise the component's error handler with deterministic hook state; no real asset is changed.
// Hooks by call order, like React (23 Nov 2026: the crest also measures its size and waits for the crest pack).
function fixture(packState='idle'){
 const states=[];let i=0;
 const exports={};
 const require=(name)=>{
  if(name==='react')return {useState:init=>{const k=i++;if(!(k in states))states[k]=init;return [states[k],value=>{states[k]=value}]},
   useRef:()=>({current:null}),useLayoutEffect:()=>{},useEffect:()=>{},useSyncExternalStore:(_s,get)=>get()};
  if(name.endsWith('club-crests'))return {crestSrc:n=>manifest.clubs.find(c=>c.name===n)?.src,crestThumb:n=>manifest.clubs.find(c=>c.name===n)?.src,
   crestPackState:()=>packState,subscribeCrestPack:()=>()=>{}};
  throw Error('Unexpected import '+name);
 };
 const h=(tag,props,...children)=>({tag,props,children});
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'h',target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','exports','h',code)(require,exports,h);
 return props=>{i=0;return exports.ClubCrest(props)};
}
test('failed crest becomes initials and restores image when team changes',()=>{
 const render=fixture();
 const before=render({name:'Khon Kaen United'});
 assert.equal(before.children[0].tag,'img');
 before.children[0].props.onError();
 const failed=render({name:'Khon Kaen United'});
 assert.equal(failed.children[0],'KK');
 assert.equal(failed.tag,before.tag);
 assert.equal(failed.props.className,'md-crest');
 assert.equal(render({name:'Kasetsart FC'}).children[0].tag,'img');
});
test('unknown club gets initials without issuing an image request',()=>{
 const output=fixture()({name:'Unknown Club'});
 assert.equal(output.children[0],'UC');
 assert.equal(output.props['aria-hidden'],'true');
});
test('while the crest pack is on its way, a small crest waits (no image request, no initials)',()=>{
 const out=fixture('pending')({name:'Khon Kaen United'});
 assert.deepEqual(out.children,[]);assert.equal(out.props.className,'md-crest has-image');
 assert.equal(fixture('ready')({name:'Khon Kaen United'}).children[0].tag,'img');
});
