import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreGoal,replayAt} from '../scripts/video-replay/score.mjs';

const P=(id,side,x,y)=>({id,side,x,y});
const goal={id:'g',frames:[
 {video:10,ball:[50,30],attack:[{id:'a9',x:50,y:30}],defend:[{id:'dgk',x:100,y:34}]},
 {video:11,ball:[60,30],attack:[{id:'a9',x:60,y:30}],defend:[{id:'dgk',x:100,y:34}]}]};

test('replayAt interpolates between stored frames and is null outside the replay', () => {
 const r=replayAt(goal,10.5);assert.equal(r.players.find(p=>p.id==='a9').x,55);assert.equal(replayAt(goal,12),null)});

test('a perfect replay scores 100 on every part', () => {
 const truth={frames:{10:{players:[P('n9','attack',50,30),P('k','defend',100,34)],ball:[50,30,0]},11:{players:[P('n9','attack',60,30),P('k','defend',100,34)],ball:[60,30,0]}}};
 const c=scoreGoal(goal,truth);assert.equal(c.overall,100);assert.equal(c.count,100);assert.equal(c.movement,100)});

test('a missing player, a late start and a wrong ball lower the matching parts', () => {
 const truth={frames:{9:{players:[P('n9','attack',40,30)],ball:[40,30,0]},10:{players:[P('n9','attack',50,30),P('k','defend',100,34),P('x','defend',70,20)],ball:[52,30,0]},11:{players:[P('n9','attack',61,30),P('k','defend',100,34)],ball:[60,30,0]}}};
 const c=scoreGoal(goal,truth);
 assert.ok(c.count<100);assert.ok(c.start<100);assert.ok(c.ball<100);assert.equal(c.overall,Math.min(c.count,c.position,c.movement,c.ball,c.start))});

test('replay players outside the frame view are not counted', () => {
 const view=[[40,20],[70,20],[70,40],[40,40]];
 const truth={frames:{10:{players:[P('n9','attack',50,30)],ball:[50,30,0],view},11:{players:[P('n9','attack',60,30)],ball:[60,30,0],view}}};
 const c=scoreGoal(goal,truth);assert.equal(c.count,100);
 const c2=scoreGoal(goal,{frames:Object.fromEntries(Object.entries(truth.frames).map(([t,f])=>[t,{...f,view:undefined}]))});assert.ok(c2.count<100)});
