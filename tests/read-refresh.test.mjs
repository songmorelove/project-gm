import test from 'node:test';
import assert from 'node:assert/strict';
import {subscribeReadRefresh} from '../application/read-refresh.mjs';

function fixture(){
 const windowTarget=new EventTarget(),documentTarget=new EventTarget();
 documentTarget.visibilityState='visible';let time=0,count=0;
 const stop=subscribeReadRefresh(()=>count++,{windowTarget,documentTarget,now:()=>time});
 return {stop,count:()=>count,time:n=>time=n,visibility:value=>{documentTarget.visibilityState=value;documentTarget.dispatchEvent(new Event('visibilitychange'))},fire:name=>windowTarget.dispatchEvent(new Event(name))};
}
test('return events refresh after 30 seconds and coalesce focus, visibility and online bursts',()=>{
 const q=fixture();q.fire('focus');assert.equal(q.count(),0);q.time(29999);q.fire('online');assert.equal(q.count(),0);
 q.time(30000);q.visibility('visible');q.fire('focus');q.fire('online');assert.equal(q.count(),1);
 q.time(60000);q.fire('online');assert.equal(q.count(),2);q.stop();
});
test('hidden pages do not read; returning later reads once and cleanup removes every listener',()=>{
 const q=fixture();q.visibility('hidden');q.time(90000);q.fire('online');q.fire('focus');assert.equal(q.count(),0);
 q.visibility('visible');assert.equal(q.count(),1);q.stop();q.time(180000);q.fire('focus');q.fire('online');q.visibility('visible');assert.equal(q.count(),1);
});
test('time passing alone never polls; mounting a new reader gets its own cooldown',()=>{
 const q=fixture();q.time(300000);assert.equal(q.count(),0);q.stop();
 const next=fixture();next.fire('focus');assert.equal(next.count(),0);next.stop();
});
