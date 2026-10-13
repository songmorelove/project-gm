import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('CLI migration and rollback working files are LF-stable under Git checkout policy',async()=>{
 const cwd=fileURLToPath(new URL('../',import.meta.url));
 for(const directory of ['migrations','rollback']){
  for(const name of (await readdir(new URL('../supabase/'+directory+'/',import.meta.url))).filter(f=>f.endsWith('.sql'))){
   const path='supabase/'+directory+'/'+name;
   const sql=await readFile(new URL('../'+path,import.meta.url),'utf8');
   assert.ok(!sql.includes('\r'),path+' must be LF before CLI/replay; refresh checkout under .gitattributes');
   const attrs=execFileSync('git',['check-attr','text','eol','--',path],{cwd,encoding:'utf8'});
   assert.ok(attrs.includes(': text: set'));assert.ok(attrs.includes(': eol: lf'));
  }
 }
 for(const name of ['20260909152338_eng015_opponent_intelligence.sql','20260910011421_eng015_opponent_conflict_pt409.sql']){
  const path='supabase/migrations/'+name;
  const approved=execFileSync('git',['show','e16431e413d1146504d192bb7e7f9635b9bf42c0:'+path],{cwd});
  assert.deepEqual(await readFile(new URL('../'+path,import.meta.url)),approved,'approved migration blob must remain byte-identical');
  for(const autocrlf of ['true','false']){
   const checkout=execFileSync('git',['-c','core.autocrlf='+autocrlf,'cat-file','--filters','HEAD:'+path],{cwd});
   assert.deepEqual(checkout,approved,'real Git checkout filters must preserve LF with core.autocrlf='+autocrlf);
  }
 }
});
test('forward migration discovery excludes rollback scripts and duplicate versions',async()=>{
 const files=(await readdir(new URL('../supabase/migrations/',import.meta.url))).filter(f=>/^\d+_.*\.sql$/.test(f));
 assert.equal(files.length,24); // Prior 23 + deployed empty PIPE03 event boundary.
 assert.ok(files.includes('20260929160721_pipe03_competition_event_boundary.sql'));
 assert.ok(files.includes('20260924033307_coaching_plan_library.sql'));
 assert.ok(files.includes('20260927074922_pipe03_reviewed_public_match_read_slice.sql'));
 assert.ok(files.every(f=>!f.includes('rollback')));
 assert.equal(new Set(files.map(f=>f.split('_')[0])).size,files.length);
});
test('relocated rollback content matches audit SHA256 across LF/CRLF checkouts',async()=>{
 const expected={
 '20260907150519_eng013_competition_foundation.rollback.sql':'f1ea0f847db6ae11e5b5e78342cb040df529a8082db601fde35be78bfbb13cf7',
 '20260907174233_eng013_partial_verified_seed.rollback.sql':'30342911642bc13b2fd45c386de9a6e2b667d04dd6f98e3423b4b83d0b8d609a',
 '20260908184148_eng014_player_foundation.rollback.sql':'89d8d1c8a8b30bd131edac466dc13ee4b7582dde6a3e889fcc97e1ce75ee12e7'};
 for(const [name,hash] of Object.entries(expected))assert.equal(createHash('sha256').update((await readFile(new URL('../supabase/rollback/'+name,import.meta.url),'utf8')).replaceAll('\r\n','\n')).digest('hex'),hash);
});
