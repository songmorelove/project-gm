// Goal replays: every reconstruction stays tied to its official match facts and source.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gateFailures} from '../scripts/video-replay/gates.mjs';
const dir=new URL('../data/video-reconstructions/',import.meta.url);
for(const f of readdirSync(dir).filter(f=>f.endsWith('.json'))){
 const r=JSON.parse(readFileSync(new URL(f,dir)));
 test(`${f}: goals match the official report and carry their source`,()=>{
  assert.match(r.source.url,/^https:\/\//);assert.ok(r.source.viewedAt);assert.equal(r.kind,'approximate-video-reconstruction');
  const d=JSON.parse(readFileSync(new URL(`../data/public/thaileague-${r.tournament}.json`,import.meta.url)));
  const m=d.matches.find(x=>x.providerMatchId===r.providerMatchId);assert.ok(m,'match exists');
  assert.equal(`${m.homeScore}-${m.awayScore}`,r.score);assert.equal(m.home,r.home);assert.equal(m.away,r.away);
  const L=JSON.parse(readFileSync(new URL(`../data/public/thaileague-${r.tournament}-lineups.json`,import.meta.url)));
  const official=(L[r.providerMatchId]?.events??[]).filter(e=>e.type==='goal').map(e=>`${e.minute}|${e.side}|${e.player}`).sort();
  assert.deepEqual(r.goals.map(g=>`${g.minute}|${g.team}|${g.scorer}`).sort(),official);
  for(const g of r.goals){assert.ok(g.frames.length>=2);
   for(const fr of g.frames)for(const p of [...fr.attack,...fr.defend,{x:fr.ball[0],y:fr.ball[1]}]){assert.ok(p.x>=0&&p.x<=105&&p.y>=0&&p.y<=68,`${g.id} position on the pitch`)}
   const ids=JSON.stringify(g.frames[0].attack.map(p=>p.id));for(const fr of g.frames)assert.equal(JSON.stringify(fr.attack.map(p=>p.id)),ids,'same players in every frame');
   assert.ok(g.frames[0].attack.some(p=>p.no===g.scorer)||g.frames.at(-1).attack.some(p=>p.no===g.scorer),'scorer is placed');
   // a measured goal shown to coaches passes every quality gate; one that does not is a draft with its reason
   if(g.method==='measured'&&g.status!=='draft')assert.deepEqual(gateFailures(g,g.keys??{}),[],`${g.id} quality gates`);
   if(g.status==='draft')assert.ok(g.draftReason&&g.draftReasonTh,`${g.id} draft needs a reason`);}
 });
}
