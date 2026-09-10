import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
test('forward migration discovery excludes rollback scripts and duplicate versions',async()=>{
 const files=(await readdir(new URL('../supabase/migrations/',import.meta.url))).filter(f=>/^\d+_.*\.sql$/.test(f));
 assert.equal(files.length,17); // 16 applied versions + exactly one pending ENG015 conflict correction.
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
