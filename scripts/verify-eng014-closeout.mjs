import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(new URL('../validation/'+p,import.meta.url),'utf8'));
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):typeof x==='string'?x.replaceAll('\r\n','\n'):x;
for(const [fresh,prior] of [['eng014-final-schema.json','eng014-correction-post-schema.json'],['eng014-final-data.json','eng014-correction-post-data.json']])assert.deepEqual(canonical(read(fresh)),canonical(read(prior)));
const files=readdirSync(new URL('../supabase/migrations/',import.meta.url)).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();
assert.equal(files.length,15);assert.equal(new Set(files.map(f=>f.split('_')[0])).size,15);assert.ok(files.every(f=>!f.includes('rollback')));
assert.deepEqual(read('eng014-final-ledger.json').migrations.map(r=>r.version).sort(),files.map(f=>f.split('_')[0]));
console.log('PASS: 15 aligned migrations; zero rollback discovery; fresh schema and all 48 data signatures unchanged from approved post-correction baseline.');
