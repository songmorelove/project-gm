#!/usr/bin/env node
/**
 * Runs every test and fails only on failures that are not already known (12 Nov 2026, developer review: "a permanently
 * red suite trains everyone to ignore failures"). Known failures, each with its reason, are listed in
 * tests/known-failures.json; one that passes again is reported so it can be removed from the list.
 *
 * Usage: node scripts/run-tests.mjs            (needs `npm run build` first for the tests that read dist/)
 */
import {spawnSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';

const files=readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).sort().map(f=>'tests/'+f);
const known=JSON.parse(readFileSync('tests/known-failures.json','utf8')).known;
const run=spawnSync(process.execPath,['--test','--test-reporter=tap',...files],{encoding:'utf8',maxBuffer:256*1024*1024});
const out=(run.stdout??'')+(run.stderr??'');
const failed=[...out.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1].trim());
const summary=(k)=>out.match(new RegExp(`^# ${k} (\\d+)$`,'m'))?.[1]??'?';
const knownNames=new Set(known.map(k=>k.test));
const unexpected=failed.filter(f=>!knownNames.has(f));
const fixed=known.filter(k=>!failed.includes(k.test));

console.log(`tests ${summary('tests')} · pass ${summary('pass')} · fail ${summary('fail')} (known ${failed.length-unexpected.length})`);
for(const k of fixed)console.log(`now passing — remove from tests/known-failures.json: ${k.test}`);
if(unexpected.length){
 console.error(`\n${unexpected.length} new failure(s):`);
 for(const f of unexpected)console.error('  not ok - '+f);
 const lines=out.split('\n');
 for(const f of unexpected.slice(0,5)){const i=lines.findIndex(l=>l.startsWith('not ok ')&&l.endsWith(' - '+f));if(i>=0)console.error('\n'+lines.slice(i,i+25).join('\n'));}
 process.exit(1);
}
if(run.status!==0&&!failed.length){console.error(out.slice(-4000));process.exit(run.status??1);}
console.log('No new failures.');
