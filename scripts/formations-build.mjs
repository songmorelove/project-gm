// Builds data/formations/thaileague-<tournament>.json from the readings of the pre-match formation graphics in the
// official highlight videos (data/formations/readings-2026-27.txt) and checks every side against the official
// starting list (data/public/thaileague-<tournament>-lineups.json). Run: node scripts/formations-build.mjs
// Exits non-zero when a reading does not match the official XI, so a bad reading never reaches the site.
import {readFileSync,writeFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const SEASON='2026/27',VIEWED='2026-10-29';
const TOURNAMENTS=[224,226,228,230,231];
const LEAGUE_OF_DESIGN={T1:224,T2:226,T3:228};

const METHOD='Formation label and where each starter stands: read by eye from the pre-match line-up graphic shown in the official highlight video (watched in the browser, no download). Shirt numbers are checked against the official starting list of the same match; names come from that list. This is the line-up the broadcaster published before kick-off, not where players stood during the match. Lines run from the goalkeeper outward; inside a line players are listed from the team’s own left to its right. A slot is empty (null) when the graphic repeats a shirt number or shows a player who is not in the official starting list.';

// Public notes for sides where the graphic itself is odd (English, Thai). Keyed "<matchId>:<home|away>".
const NOTES={
 '37711:home':['The graphic puts #11 at left back and #9 at right midfield.','กราฟิกวาง #11 เป็นแบ็กซ้าย และ #9 เป็นปีกขวา'],
 '38336:away':['The graphic shows #29 twice and leaves out #38 (in the official XI); those two slots are left empty.','กราฟิกใส่ #29 ซ้ำสองช่องและไม่มี #38 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
 '38264:away':['The graphic shows #29 twice and leaves out #8 (in the official XI); those two slots are left empty.','กราฟิกใส่ #29 ซ้ำสองช่องและไม่มี #8 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
 '37967:away':['The graphic shows #10 twice and leaves out #18 (in the official XI); those two slots are left empty.','กราฟิกใส่ #10 ซ้ำสองช่องและไม่มี #18 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
 '38096:home':['The graphic shows #39 twice and leaves out #32 (in the official XI); those two slots are left empty.','กราฟิกใส่ #39 ซ้ำสองช่องและไม่มี #32 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
 '38238:home':['The graphic shows #19 twice and leaves out #16 (in the official XI); those two slots are left empty.','กราฟิกใส่ #19 ซ้ำสองช่องและไม่มี #16 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
 '38481:away':['The graphic shows #31 twice and leaves out #21 (in the official XI); those two slots are left empty.','กราฟิกใส่ #31 ซ้ำสองช่องและไม่มี #21 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
 '38482:home':['The graphic shows #14 (not in the official XI) and #40 twice; three slots are left empty.','กราฟิกมี #14 (ไม่อยู่ในใบทางการ) และใส่ #40 ซ้ำ จึงเว้นไว้สามช่อง'],
 '38489:home':['The graphic shows #37 in goal; the official XI has #1. That slot is left empty.','กราฟิกใส่ #37 เป็นผู้รักษาประตู แต่ใบทางการเป็น #1 จึงเว้นช่องนั้นไว้'],
 '38489:away':['The graphic repeats #19 and #4; four slots are left empty.','กราฟิกใส่ #19 และ #4 ซ้ำ จึงเว้นไว้สี่ช่อง'],
 '38470:home':['The graphic shows #14 and #9, who are not in the official XI (#7 and #33 are); those two slots are left empty.','กราฟิกมี #14 และ #9 ซึ่งไม่อยู่ในใบทางการ (ตัวจริงคือ #7 และ #33) จึงเว้นสองช่องนั้นไว้'],
 '38236:home':['The graphic shows #92, who is not in the official XI (#70 is); that slot is left empty.','กราฟิกมี #92 ซึ่งไม่อยู่ในใบทางการ (ตัวจริงคือ #70) จึงเว้นช่องนั้นไว้'],
 '38488:home':['Four players in the graphic (#37, #41, #2, #47) are not in the official XI; those slots are left empty.','ผู้เล่นสี่คนในกราฟิก (#37 #41 #2 #47) ไม่อยู่ในใบทางการ จึงเว้นช่องเหล่านั้นไว้'],
 '38469:home':['The graphic prints the formation as 4-4-3; the players are drawn as 4-3-3.','กราฟิกพิมพ์แผนเป็น 4-4-3 แต่วางผู้เล่นแบบ 4-3-3'],
 '38246:away':['The formation label is not visible in the graphic; the formation is taken from how the players are drawn.','ไม่เห็นป้ายแผนในกราฟิก จึงใช้แผนตามการวางตัวผู้เล่น'],
 '38103:home':['The graphic prints the formation as 4-3-4; the players are drawn as 3-4-3.','กราฟิกพิมพ์แผนเป็น 4-3-4 แต่วางผู้เล่นแบบ 3-4-3'],
 '38635:away':['The graphic shows #1 in goal; the official XI has #20. That slot is left empty.','กราฟิกใส่ #1 เป็นผู้รักษาประตู แต่ใบทางการเป็น #20 จึงเว้นช่องนั้นไว้'],
 '38468:away':['The graphic shows #18 in goal; the official XI has #1. That slot is left empty.','กราฟิกใส่ #18 เป็นผู้รักษาประตู แต่ใบทางการเป็น #1 จึงเว้นช่องนั้นไว้'],
 '38257:away':['The graphic shows #10 twice and leaves out #11 (in the official XI); those two slots are left empty.','กราฟิกใส่ #10 ซ้ำสองช่องและไม่มี #11 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
 '38476:away':['The graphic shows #14 twice and leaves out #33 (in the official XI); those two slots are left empty.','กราฟิกใส่ #14 ซ้ำสองช่องและไม่มี #33 (ตัวจริงตามใบทางการ) จึงเว้นสองช่องนั้นไว้'],
};
// Printed labels that cannot be right (they do not add up to ten outfield players): the drawn shape is used.
const LABEL_TYPO=new Set(['38469:home','38103:home']);

const lineups=Object.fromEntries(TOURNAMENTS.map(t=>[t,JSON.parse(read(`data/public/thaileague-${t}-lineups.json`))]));
// Highlights: the goal-video lists (matches with goals) plus the list of matches that ended 0-0.
const zeroZero=JSON.parse(read('data/formations/highlights-0-0-2026-27.json')).tournaments;
const highlights=Object.fromEntries(TOURNAMENTS.map(t=>[t,{...JSON.parse(read(`data/goal-videos/sources/highlights-${t}.json`)).matches,...(zeroZero[t]??{})}]));
const times=JSON.parse(read('data/formations/graphic-times-2026-27.json'));

// League graphics name their competition; cup readings (C) are found in whichever cup's line-ups has the match.
const tournamentOf=(mid,design)=>LEAGUE_OF_DESIGN[design]??TOURNAMENTS.find(t=>!Object.values(LEAGUE_OF_DESIGN).includes(t)&&lineups[t][mid]);
const parseLines=s=>s.split(';').map(line=>line.trim().split(/\s+/).map(x=>x==='?'?null:Number(x)));
const drawnShape=lines=>lines.slice(1).map(l=>l.length).join('-');

const errors=[],out=Object.fromEntries(TOURNAMENTS.map(t=>[t,[]]));
// A comment line "# viewed YYYY-MM-DD" sets the viewing date of the readings below it (default VIEWED).
let viewed=VIEWED;
for(const raw of read('data/formations/readings-2026-27.txt').split('\n')){
 const mark=raw.match(/^# viewed (\d{4}-\d{2}-\d{2})/);if(mark){viewed=mark[1];continue;}
 if(!raw.trim()||raw.startsWith('#'))continue;
 const [mid,design,hF,hL,aF,aL,note='']=raw.split('|');
 const t=tournamentOf(mid,design);const L=t&&lineups[t][mid],H=t&&highlights[t][mid];
 if(!L||!H){errors.push(`${mid}: no official line-up or highlight`);continue;}
 const side=(key,F,lines,at)=>{
  if(F==='?')return null;
  let ls=parseLines(lines);
  if(design==='T1')ls=ls.map(l=>[...l].reverse());// drawn from the other end: screen left is the team's right
  const xi=L.lineups[key].filter(p=>p.starter),official=new Set(xi.map(p=>p.number));
  const nums=ls.flat().filter(n=>n!==null),unknown=ls.flat().length-nums.length;
  const where=`${mid} ${key}`;
  if(ls.flat().length!==11)errors.push(`${where}: ${ls.flat().length} players`);
  if(new Set(nums).size!==nums.length)errors.push(`${where}: repeated number`);
  for(const n of nums)if(!official.has(n))errors.push(`${where}: #${n} not in the official XI`);
  if(official.size-nums.length!==unknown)errors.push(`${where}: ${unknown} empty slots but ${official.size-nums.length} official starters unplaced`);
  const gk=xi.find(p=>p.position==='GK')?.number;
  if(ls[0].length!==1||(ls[0][0]!==null&&gk!=null&&ls[0][0]!==gk))errors.push(`${where}: first line is not the official goalkeeper`);
  const drawn=drawnShape(ls),layout=note.startsWith('LAYOUT');
  const label=LABEL_TYPO.has(`${mid}:${key}`)?drawn:F;// see NOTES
  if(!layout&&drawn!==label)errors.push(`${where}: drawn ${drawn} vs label ${label}`);
  const n=NOTES[`${mid}:${key}`];
  return {formation:label,lines:ls,...(layout&&drawn!==label?{drawn}:{}),...(at!=null?{at}:{}),...(n?{note:n[0],noteTh:n[1]}:{})};
 };
 const [th,ta]=times[mid]??[null,null];
 const home=side('home',hF,hL,th),away=side('away',aF,aL,ta);
 if(!home&&!away)continue;
 out[t].push({providerMatchId:Number(mid),date:L.date,home:L.home,away:L.away,
  video:{publisher:H.publisher,url:H.url,youtubeId:H.youtubeId,viewedAt:viewed},
  sides:{home,away}});
}
if(errors.length){console.error(errors.join('\n'));process.exit(1);}
for(const t of TOURNAMENTS){
 const matches=out[t].sort((a,b)=>a.date.localeCompare(b.date)||a.providerMatchId-b.providerMatchId);
 const body={schemaVersion:1,kind:'highlight-formations',tournament:t,season:SEASON,method:METHOD,matches};
 // One match per line keeps diffs readable.
 const json='{'+Object.entries(body).filter(([k])=>k!=='matches').map(([k,v])=>`${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',')+',"matches":[\n'+matches.map(m=>JSON.stringify(m)).join(',\n')+'\n]}\n';
 writeFileSync(new URL(`data/formations/thaileague-${t}.json`,root),json);
 console.log(`thaileague-${t}: ${matches.length} matches, ${matches.reduce((n,m)=>n+(m.sides.home?1:0)+(m.sides.away?1:0),0)} sides`);
}
