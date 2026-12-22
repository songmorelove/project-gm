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

test('public launch: named visitors always push, others only for the first 20 new visits of the day; one summary a day', ()=>{
 assert.equal(A.DAILY_PUSHES,20);
 assert.equal(A.shouldPush(true,999),true);
 assert.equal(A.shouldPush(false,1),true);assert.equal(A.shouldPush(false,20),true);assert.equal(A.shouldPush(false,21),false);
 const s=A.summaryText('2026-12-01',{visitors:340,sessions:410,views:2100,top:[{section:'Dream team',views:900},{section:'Schools 7-a-side',views:700},{section:'Home',views:300},{section:'About',views:5}],newMembers:12,members:40},'https://example.test');
 assert.equal(s.title,'สรุป Project GM 1 ธ.ค.: 340 คน');
 assert.match(s.message,/^ผู้เข้าชม 340 คน · 410 ครั้ง · เปิด 2100 หน้า\nหน้ายอดนิยม: ทีมในฝัน 900 · บอล 7 สี 700 · หน้าหลัก 300\nสมาชิกใหม่ 12 คน \(รวม 40\)$/);
 assert.equal(s.click,'https://example.test/admin/usage?days=1');
});

test('the morning summary tells the players network only when it is given, and what waits only when something does', ()=>{
 const day={visitors:3,sessions:4,views:9,top:[{section:'Players feed',views:5}],newMembers:1,members:2};
 const with2=A.summaryText('2026-12-22',day,'https://x.test',null,{visitors:3,players:1,teams:0,listings:0,waiting:2}).message;
 assert.match(with2,/ฟีดเว็บหาทีม 5/);
 assert.match(with2,/\nเว็บหาทีม: คนเข้า 3 · โปรไฟล์ใหม่ 1 · ทีมใหม่ 0 · ประกาศใหม่ 0\nรอจัดการ 2 รายการในหลังบ้าน/);
 assert.doesNotMatch(A.summaryText('2026-12-22',day,'https://x.test',null,{visitors:3,players:1,teams:0,listings:0,waiting:0}).message,/รอจัดการ/);
 assert.doesNotMatch(A.summaryText('2026-12-22',day,'https://x.test').message,/โปรไฟล์ใหม่/);
});
