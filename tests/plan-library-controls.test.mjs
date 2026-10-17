import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const require=createRequire(import.meta.url);
function compile(file,resolve){
 const source=readFileSync(new URL(file,import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',code)(resolve,mod,mod.exports);
 return mod.exports;
}
const menu=compile('../app/plan-library-menu.tsx',p=>p.endsWith('.css')?{}:require(p));
// Pure control rendering only. Persistence hooks are not executed or claimed as tested here.
const {CoachingLibraryControls}=compile('../app/coaching-library.tsx',p=>{
 if(p==='./plan-library-menu')return menu;
 if(p==='./i18n')return {tr:s=>s};
 if(p.endsWith('.css')||p.startsWith('@/application/')||p==='./club-workspace'||p==='./coaching-confirm')return {};
 return require(p);
});
const noop=()=>{};
const library={records:[],selected:null,loading:false,busy:false,writable:true,error:'',dirty:false,dialog:null,blocked:false,save:noop,open:noop,refresh:noop,status:'New · not saved'};
function render(changes={},compact=true){return renderToStaticMarkup(React.createElement(CoachingLibraryControls,{library:{...library,...changes},label:compact?'board':'planner',onNew:noop,compact}));}

test('Board controls put status, Plans and Save in the agreed order',()=>{
 const html=render();
 assert.ok(html.indexOf('role="status"')<html.indexOf('>Plans<'));
 assert.ok(html.indexOf('>Plans<')<html.indexOf('>Save</button>'));
 assert.match(html,/New · not saved/);
 assert.doesNotMatch(html,/Save board|<select/);
});
for(const [status,changes] of [
 ['Loading club plans…',{loading:true,blocked:true}],
 ['Saving…',{busy:true,saving:true,blocked:true}],
 ['Read only',{writable:false,blocked:true}],
])test(`${status}: Save is blocked but Plans remains reachable`,()=>{
 const html=render({...changes,status});
 assert.match(html,/<button(?=[^>]*class="plan-primary")(?=[^>]*disabled="")[^>]*>Save/);
 const trigger=html.match(/<button[^>]*class="plan-menu-trigger"[^>]*>/)?.[0];
 assert.ok(trigger);assert.doesNotMatch(trigger,/disabled/);
 assert.ok(html.includes(status));
});
test('saved revision is displayed without pretending to be latest',()=>{
 const html=render({selected:{id:'qc',revision:3},status:'Saved · r3'});
 assert.match(html,/Saved · r3/);assert.doesNotMatch(html,/Latest|Synced/);
});
test('Planner keeps its existing controls outside the P1 redesign',()=>{
 const html=render({},false);
 assert.match(html,/Save planner/);assert.match(html,/Open saved planner/);
 assert.match(html,/Save a copy/);assert.doesNotMatch(html,/coaching-library-compact/);
});
