// Assists read from the goal videos (application/video-assists.ts) count every goal of a match that was read, against the
// competition's finished matches with goals: so every goal-video match must be one of those, with all its goals read.
// (How far each league is read is not a test: new matches lower it until their highlights are read, and the page says so.)
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const files=readdirSync(new URL('../data/goal-videos/',import.meta.url)).filter(f=>/^thaileague-\d+-\d+\.json$/.test(f)).map(f=>read('data/goal-videos/'+f));

test('goal-video matches are finished matches with goals of their competition',()=>{
 for(const f of files){
  const d=read(`data/public/thaileague-${f.tournament}.json`),m=d.matches.find(x=>x.providerMatchId===f.providerMatchId);
  assert.ok(m&&m.eventStatus==='FINISHED'&&m.homeScore+m.awayScore>0,`${f.tournament}/${f.providerMatchId}`);
  assert.equal(f.goals.length,m.homeScore+m.awayScore,`${f.providerMatchId} every goal read`);
 }
});

