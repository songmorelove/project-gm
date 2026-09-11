import {readFile,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'});
const forward=(await readdir('supabase/migrations')).filter(n=>/^\d+_.*\.sql$/.test(n)).sort();
assert.equal(forward.length,18);
assert.equal(new Set(forward.map(n=>n.split('_')[0])).size,18);
assert.ok(forward.every(n=>!n.includes('rollback')));
for(const n of forward){
 const path='supabase/migrations/'+n,sql=await readFile(path);
 assert.ok(!sql.includes(13),'SQL must retain LF: '+path);
 if(!n.includes('eng016'))assert.deepEqual(sql,execFileSync('git',['show','HEAD:'+path]),'Historical SQL changed');
}
const changed=[...new Set([...git('diff','--name-only','HEAD').trim().split('\n'),...git('ls-files','--others','--exclude-standard').trim().split('\n')].filter(Boolean))];
async function files(dir){try{return (await Promise.all((await readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?files(dir+'/'+e.name):[dir+'/'+e.name]))).flat();}catch(e){if(e.code==='ENOENT')return [];throw e;}}
const bundleFiles=[...await files('.next/static'),...await files('dist/client')];
const patterns=[/sb_secret_[A-Za-z0-9_-]{20,}/,/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/,/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,/postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@/];
const flagged=[];
for(const path of [...changed,...bundleFiles]){if(!/\.(?:ts|tsx|js|mjs|json|sql|md|css|map)$/.test(path))continue;const s=await readFile(path,'utf8');if(patterns.some(p=>p.test(s)))flagged.push(path);}
assert.deepEqual(flagged,[],'Credential-pattern matches: paths only; never print matched values');
const migration='supabase/migrations/20260910151204_eng016_scouting_recruitment.sql';
console.log(JSON.stringify({forward:18,historicalUnchanged:17,rollbackDiscovered:0,duplicateVersions:0,credentialMatches:0,changedFiles:changed.length,clientFiles:bundleFiles.length,migrationSha256:createHash('sha256').update(await readFile(migration)).digest('hex')}));
