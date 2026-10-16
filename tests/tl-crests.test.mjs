import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {run,crestSources} from '../scripts/tl-sync/crests.mjs';

function fixture(){
 const root=mkdtempSync(join(tmpdir(),'crests-'));mkdirSync(join(root,'data','public'),{recursive:true});
 const ds=(season,file,teams)=>{writeFileSync(join(root,'data','public',file),JSON.stringify({teams}));return {season,file};};
 writeFileSync(join(root,'data','public','index.json'),JSON.stringify({datasets:[
  ds(32,'old.json',[{name:'Police Tero FC',clubId:9,logo:'https://x.test/old.png'}]),
  ds(33,'new.json',[{name:'POLICE TERO FC',clubId:9,logo:'https://x.test/new.jpg'},{name:'No Logo FC',clubId:1,logo:null},{name:'Broken FC',clubId:2,logo:'https://x.test/404.jpg'}]),
 ]}));
 return root;
}
const fakeFetch=calls=>async url=>{calls.push(url);return url.includes('404')?{ok:false,status:404}:{ok:true,status:200,arrayBuffer:async()=>new TextEncoder().encode('img:'+url).buffer};};

test('latest season logo wins per club name; clubs without a logo are left out',()=>{
 const s=crestSources([{teams:[{name:'A FC',logo:'u2',clubId:1}]},{teams:[{name:'a fc',logo:'u1',clubId:1},{name:'B',logo:null}]}]);
 assert.deepEqual(s.map(c=>c.sourceUrl),['u2']);
});

test('downloads each crest once with source URL and hash; a failed download is skipped, not invented',async()=>{
 const root=fixture(),calls=[],log=[];
 const r=await run(m=>log.push(m),root,fakeFetch(calls));
 assert.deepEqual(r,{clubs:1,downloaded:1,failed:1});
 const m=JSON.parse(readFileSync(join(root,'data','public','club-crests.json'),'utf8'));
 assert.equal(m.clubs[0].sourceUrl,'https://x.test/new.jpg');
 assert.equal(m.clubs[0].src,'/assets/clubs/tl/club-9.jpg');
 assert.match(m.clubs[0].sha256,/^[0-9a-f]{64}$/);
 assert.ok(existsSync(join(root,'public','assets','clubs','tl','club-9.jpg')));
 // Second run: same URL and file already present → no new request for it.
 calls.length=0;await run(()=>{},root,fakeFetch(calls));
 assert.deepEqual(calls,['https://x.test/404.jpg']);
});
