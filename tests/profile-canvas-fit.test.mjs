import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observeProfileCanvasFit} from '../application/profile-canvas-fit.mjs';
function fixture(width=1008,height=808){
 const box={clientWidth:width,clientHeight:height},writes=[],content={scrollHeight:1000,style:{width:'',get zoom(){return writes.at(-1)??''},set zoom(value){writes.push(value)}}};
 let notify,disconnected=false,frame=0;const queue=new Map(),observed=[];
 class Observer {constructor(fn){notify=fn} observe(value){observed.push(value)} disconnect(){disconnected=true}}
 const stop=observeProfileCanvasFit(box,content,{Observer,requestFrame:fn=>{queue.set(++frame,fn);return frame},cancelFrame:id=>queue.delete(id)});
 return {box,content,writes,observed,queue,stop,notify:()=>notify(),flush:()=>{const pending=[...queue.values()];queue.clear();pending.forEach(fn=>fn())},disconnected:()=>disconnected};
}
test('fit is bounded by both axes and never resets zoom to measure native height',()=>{
 const f=fixture();assert.deepEqual(f.writes,['0.8']);assert.equal(f.content.style.width,'1000px');assert.deepEqual(f.observed,[f.box,f.content]);
 f.notify();f.flush();assert.deepEqual(f.writes,['0.8']);
 f.box.clientWidth=508;f.notify();f.flush();assert.deepEqual(f.writes,['0.8','0.5']);
 f.box.clientHeight=3000;f.box.clientWidth=3000;f.notify();f.flush();assert.equal(f.writes.at(-1),'1');
});
test('resize notifications coalesce into one frame and content growth triggers refit',()=>{
 const f=fixture();f.content.scrollHeight=2000;f.notify();f.notify();f.notify();assert.equal(f.queue.size,1);assert.equal(f.writes.length,1);f.flush();assert.equal(f.writes.at(-1),'0.4');
});
test('cleanup cancels pending layout work and hidden viewports do not write an invalid scale',()=>{
 const f=fixture(0,0);assert.equal(f.writes.length,0);f.notify();f.stop();assert.equal(f.queue.size,0);assert.equal(f.disconnected(),true);f.notify();assert.equal(f.queue.size,0);
});
