import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../application/tactic-selection.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {initialTactic,tacticSelectionUrl} = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const plans=[{id:'default',isDefault:true},{id:'fresh',isDefault:false}];
test('restores explicit authorized selection without changing default',()=>{
  assert.equal(initialTactic(plans,'http://localhost/tactics?lineUp=fresh'),plans[1]);
  assert.equal(plans[0].isDefault,true);
});
test('unknown, deleted or another-workspace ID falls back only within supplied library',()=>{
  for(const id of ['missing','other-club','']) assert.equal(initialTactic(plans,'http://localhost/tactics?lineUp='+id),plans[0]);
  assert.equal(initialTactic([],'http://localhost/tactics?lineUp=fresh'),null);
  assert.equal(initialTactic([plans[1]],'http://localhost/tactics'),plans[1]);
});
test('selection URL preserves other scope parameters and hash and encodes IDs',()=>{
  assert.equal(tacticSelectionUrl('http://localhost/tactics?club=c&season=s#board','a&b'),'/tactics?club=c&season=s&lineUp=a%26b#board');
});
test('new unsaved plan clears only saved selection',()=>{
  assert.equal(tacticSelectionUrl('http://localhost/tactics?club=c&lineUp=fresh#board',null),'/tactics?club=c#board');
});
