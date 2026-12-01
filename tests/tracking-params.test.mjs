import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// A link from a Facebook post arrives as /?fbclid=… (29 Nov 2026, launch walk-through): it must open like the bare
// address, i.e. Home for someone who has been here and the welcome for a first visit.
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const src=read('application/tracking-params.ts');
const listIn=s=>(/\^\((fbclid[^)]*)\)\$/.exec(s)||[])[1];

test('the first-visit script strips the same tracking parameters as the client',()=>{
 const list=listIn(src);
 assert.ok(list&&list.includes('fbclid')&&list.includes('utm_'),'list in application/tracking-params.ts');
 assert.equal(listIn(read('app/layout.tsx')),list,'app/layout.tsx welcomeScript uses the same list');
 assert.match(read('app/project-gm-client.tsx'),/window\.location\.pathname === "\/" && !withoutTracking\(window\.location\.search\)/);
});

test('withoutTracking keeps real parameters and drops tracking ones',async()=>{
 const {withoutTracking}=await import('../application/tracking-params.ts');
 assert.equal(withoutTracking('?fbclid=IwAR0abc'),'');
 assert.equal(withoutTracking('?utm_source=fb&utm_medium=post&fbclid=x'),'');
 assert.equal(withoutTracking('?f=4-3-3&p=1~2&fbclid=x'),'?f=4-3-3&p=1~2');
 assert.equal(withoutTracking('?mainClub=thaileague:club:18'),'?mainClub=thaileague:club:18');
 assert.equal(withoutTracking(''),'');
});

test('the phone bar says it is not an official site in a line that fits',()=>{
 assert.match(read('app/club-workspace.tsx'),/<small className="gm-demo-tag" title=\{t\('By WingZab · not an official site'\)\}>\{t\('Not an official site'\)\}<\/small>/);
 assert.match(read('app/i18n-th.ts'),/'Not an official site':'ไม่ใช่เว็บไซต์ทางการ'/);
 assert.match(read('app/phone-polish.css'),/button\.gm-mobile-identity>\.gm-mobile-identity-text\{width:100%;max-width:100%\}/);
});
