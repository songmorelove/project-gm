// Formations read from the official highlight's pre-match line-up graphic (data/formations) agree with the official
// starting list of the same match: eleven slots, the official goalkeeper first, every shirt number in the official XI
// and none repeated; empty slots only where the graphic itself is wrong, each explained in English and Thai.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const dir=new URL('../data/formations/',import.meta.url);
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const files=readdirSync(dir).filter(f=>/^thaileague-\d+\.json$/.test(f));

test('every competition of the season with official line-ups has a formation file',()=>{
 const seasons=new Set(files.map(f=>JSON.parse(readFileSync(new URL(f,dir),'utf8')).season));
 for(const f of readdirSync(new URL('../data/public/',import.meta.url)).filter(f=>/^thaileague-\d+-lineups\.json$/.test(f))){
  const t=f.match(/\d+/)[0];const d=json(`../data/public/thaileague-${t}.json`);if(!seasons.has(d.season.name))continue;
  // The U-21 league has no official highlight videos, so no formation graphic to read (7 Nov 2026).
  if(d.competition?.kind==='U21')continue;
  assert.ok(files.includes(`thaileague-${t}.json`),f);
 }
});

for(const file of files){
 test(`formations ${file} match the official starting lists`,()=>{
  const body=JSON.parse(readFileSync(new URL(file,dir),'utf8'));
  assert.equal(file,`thaileague-${body.tournament}.json`);assert.equal(body.kind,'highlight-formations');assert.ok(body.method&&body.season);
  const lineups=json(`../data/public/thaileague-${body.tournament}-lineups.json`),season=json(`../data/public/thaileague-${body.tournament}.json`);
  const seen=new Set();
  for(const m of body.matches){
   assert.ok(!seen.has(m.providerMatchId),`${m.providerMatchId} listed once`);seen.add(m.providerMatchId);
   const L=lineups[String(m.providerMatchId)];assert.ok(L,`${m.providerMatchId} has an official line-up`);
   assert.deepEqual([m.date,m.home,m.away],[L.date,L.home,L.away]);
   // The site finds a formation by competition, date and teams: the fixture list must name them the same way.
   assert.ok(season.matches.some(x=>x.providerMatchId===m.providerMatchId&&x.date===m.date&&x.home===m.home&&x.away===m.away),`${m.providerMatchId} in the fixture list`);
   assert.match(m.video.url,/^https:\/\/www\.youtube\.com\/watch\?v=/);assert.ok(m.video.url.endsWith(m.video.youtubeId));assert.ok(m.video.publisher&&m.video.viewedAt);
   assert.ok(m.sides.home||m.sides.away,`${m.providerMatchId} has at least one side`);
   for(const key of ['home','away']){
    const s=m.sides[key];if(!s)continue;const where=`${m.providerMatchId} ${key}`;
    const xi=L.lineups[key].filter(p=>p.starter),official=new Set(xi.map(p=>p.number));
    const slots=s.lines.flat(),nums=slots.filter(n=>n!==null);
    assert.equal(slots.length,11,`${where}: eleven slots`);
    assert.equal(new Set(nums).size,nums.length,`${where}: no repeated number`);
    for(const n of nums)assert.ok(official.has(n),`${where}: #${n} in the official XI`);
    assert.equal(official.size-nums.length,slots.length-nums.length,`${where}: one empty slot per unplaced official starter`);
    assert.equal(s.lines[0].length,1,`${where}: one goalkeeper`);
    const gk=xi.find(p=>p.position==='GK')?.number;if(s.lines[0][0]!==null&&gk!=null)assert.equal(s.lines[0][0],gk,`${where}: the official goalkeeper`);
    const drawn=s.lines.slice(1).map(l=>l.length).join('-');
    assert.match(s.formation,/^\d(-\d){1,4}$/,`${where}: formation label`);
    if(s.drawn)assert.equal(s.drawn,drawn,`${where}: drawn shape`);else assert.equal(s.formation,drawn,`${where}: label is the drawn shape`);
    if(nums.length<slots.length)assert.ok(s.note&&s.noteTh,`${where}: empty slots are explained`);
    assert.equal(!!s.note,!!s.noteTh,`${where}: note in both languages`);
    if(s.at!=null)assert.ok(Number.isFinite(s.at)&&s.at>=0,`${where}: time in the video`);
   }
  }
 });
}

test('every reading in the provenance file is in the published data or has no graphic',()=>{
 const published=new Map(files.flatMap(f=>JSON.parse(readFileSync(new URL(f,dir),'utf8')).matches.map(m=>[String(m.providerMatchId),m])));
 for(const raw of readFileSync(new URL('readings-2026-27.txt',dir),'utf8').split('\n')){
  if(!raw.trim()||raw.startsWith('#'))continue;
  const [mid,,hF,,aF]=raw.split('|'),m=published.get(mid);
  if(hF==='?'&&aF==='?'){assert.ok(!m,`${mid} has no graphic`);continue}
  assert.ok(m,`${mid} published`);
  assert.equal(!!m.sides.home,hF!=='?',`${mid} home`);assert.equal(!!m.sides.away,aF!=='?',`${mid} away`);
 }
});
