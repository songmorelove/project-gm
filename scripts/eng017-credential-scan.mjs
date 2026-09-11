// Local pattern scan only. Reports counts/paths, never matching values.
import {execFileSync} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const paths=new Set();
for(const args of [['diff','--name-only','HEAD'],['ls-files','--others','--exclude-standard']]){
 for(const p of execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim().split('\n'))if(p)paths.add(p.trim());
}
async function walk(dir){try{for(const d of await readdir(root+'/'+dir,{withFileTypes:true})){const p=dir+'/'+d.name;if(d.isDirectory())await walk(p);else if(/\.(js|json|html|css)$/.test(p))paths.add(p);}}catch(e){if(e.code!=='ENOENT')throw e;}}
await walk('dist/client');await walk('.next/static');
const patterns=[/eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}/,/sb_secret_[A-Za-z0-9_-]{16,}/,/sbp_[a-f0-9]{30,}/,/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/,/postgres(?:ql)?:\/\/[^\s:]+:[^\s@]+@/];
const matched=[];let count=0;
for(const p of paths){let s;try{s=await readFile(root+'/'+p,'utf8');}catch(e){if(e.code==='ENOENT')continue;throw e;}count++;if(patterns.some(r=>r.test(s)))matched.push(p);}
console.log(JSON.stringify({filesScanned:count,matchingFiles:matched.length,paths:matched}));
if(matched.length)process.exitCode=1;
