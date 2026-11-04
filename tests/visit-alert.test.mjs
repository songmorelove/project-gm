import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// A push to the owner's phone when someone opens the demo (owner, 4 Nov 2026): only with NTFY_TOPIC set on the host;
// the text names the visitor's label (or new / returning), the first page in Thai, device, city and Bangkok time.
const tr=f=>ts.transpileModule(readFileSync(new URL(f,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const usage=await import('data:text/javascript;base64,'+Buffer.from(tr('../application/usage.ts')).toString('base64'));
const store='data:text/javascript;base64,'+Buffer.from(tr('../application/usage-store.server.ts').replace(/from '\.\/usage'/,`from '${'data:text/javascript;base64,'+Buffer.from(tr('../application/usage.ts')).toString('base64')}'`)).toString('base64');
const code=tr('../application/visit-alert.server.ts').replace(/from '\.\/usage'/,`from 'data:text/javascript;base64,${Buffer.from(tr('../application/usage.ts')).toString('base64')}'`).replace(/from '\.\/usage-store\.server'/,`from '${store}'`);
const A=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

test('no topic, no push; a topic must look like a topic', ()=>{
 assert.equal(A.alertTopic({}),null);
 assert.equal(A.alertTopic({NTFY_TOPIC:'bad topic!'}),null);
 assert.deepEqual(A.alertTopic({NTFY_TOPIC:'projectgm-abc123'}),{topic:'projectgm-abc123',server:'https://ntfy.sh'});
});

test('the push names the visitor, the first page in Thai, device, city and time, and opens today in Usage', ()=>{
 const e={t:Date.UTC(2026,10,4,3,5),at:Date.UTC(2026,10,4,3,5),type:'view',v:'v1',s:'s1',path:'/?opponent=UDON+UNITED#opposition',dev:{mobile:true,width:390,browser:'Safari',os:'iOS',lang:'th'},city:'Bangkok'};
 const a=A.alertText(e,'คุณกัน',true,'https://example.test');
 assert.equal(a.title,'มีคนเปิด Project GM: คุณกัน');
 assert.match(a.message,/^เปิดหน้า รายงานคู่แข่ง · UDON UNITED\n/);
 assert.match(a.message,/มือถือ · Safari · Bangkok · /);
 assert.match(a.message,/10:05/);
 assert.equal(a.click,'https://example.test/admin/usage?days=1');
 assert.equal(A.alertText({...e,dev:undefined,city:null},null,false,'https://x.test').title,'มีคนเปิด Project GM: ผู้เข้าชมใหม่');
 assert.equal(A.alertText(e,null,true,'https://x.test').title,'มีคนเปิด Project GM: ผู้เข้าชมที่เคยมาแล้ว');
 assert.match(A.alertText({...e,path:'/coaches?view=find'},null,true,'https://x.test').message,/^เปิดหน้า โค้ช/);
});
