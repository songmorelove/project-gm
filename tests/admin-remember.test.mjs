import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('5 Dec 2026: back-office sign-in lasts 12 hours, or 90 days when "remember this device" is ticked',()=>{
 const gate=read('application/admin-gate.ts');
 assert.match(gate,/ADMIN_SESSION_SHORT = 60 \* 60 \* 12;/);
 assert.match(gate,/ADMIN_SESSION_REMEMBER = 60 \* 60 \* 24 \* 90;/);
 assert.match(gate,/return remember === "1" \? ADMIN_SESSION_REMEMBER : ADMIN_SESSION_SHORT;/);
 const route=read('app/api/admin-access/route.ts');
 assert.match(route,/maxAge: adminSessionSeconds\(String\(form\.get\("remember"\) \?\? ""\)\)/);
 assert.doesNotMatch(route,/maxAge: 60 \* 60 \* 12/);
 const page=read('app/admin-access/page.tsx');
 assert.match(page,/name="remember" type="checkbox" value="1"/);
 assert.doesNotMatch(page,/name="remember"[^>]*defaultChecked/,'remember stays off unless ticked');
});
