import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';

const source=readFileSync(new URL('../app/workspace-skip-link.tsx',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};
const nodeRequire=createRequire(import.meta.url);
new Function('require','module','exports',code)(name=>name==='./i18n'?{tr:t=>t}:nodeRequire(name),mod,mod.exports);
const link=mod.exports.WorkspaceSkipLink();

function activate({target=true,...modifiers}={}) {
  const calls=[];
  link.props.onClick({button:0,...modifiers,preventDefault(){calls.push('prevent');},currentTarget:{ownerDocument:{
    getElementById(id){calls.push(id);return target?{focus(){calls.push('focus');}}:null;},
  }}});
  return calls;
}

test('skip link retains native anchor fallback and accessible name',()=>{
  assert.equal(link.type,'a');
  assert.equal(link.props.href,'#gm-main-content');
  assert.equal(link.props.children,'Skip to workspace');
});
test('ordinary activation prevents hash navigation before focusing the workspace',()=>{
  assert.deepEqual(activate(),['gm-main-content','prevent','focus']);
});
test('missing target and modified clicks retain native link semantics',()=>{
  assert.deepEqual(activate({target:false}),['gm-main-content']);
  for(const modifier of [{button:1},{metaKey:true},{ctrlKey:true},{shiftKey:true},{altKey:true}]) assert.deepEqual(activate(modifier),[]);
});
test('shared shell mounts skip link beside a programmatically focusable workspace',()=>{
  const shell=readFileSync(new URL('../app/club-workspace.tsx',import.meta.url),'utf8');
  assert.match(shell,/<WorkspaceSkipLink\s*\/>/);
  assert.match(shell,/id="gm-main-content" tabIndex=\{-1\}/);
  assert.doesNotMatch(shell,/<a[^>]*href="#gm-main-content"/);
});
