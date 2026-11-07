#!/usr/bin/env node
/**
 * Head-coach index (owner, 3 Nov 2026: a "Coaches" tab and a page per coach). For every match of every synced season
 * and competition: both head coaches exactly as printed on the official starting list (headCoaches in
 * data/public/thaileague-<t>-lineups.json; "Team Manager" entries are already left out there), the score, both
 * formations where the official highlight's line-up graphic was read (data/formations), and each side's
 * substitutions where the official report's events were read. Plus, per coach, the players who played under him at
 * two or more clubs (person index data/public/people-NN.json, matched on the competition's registered shirt number and
 * the name). Built only from files already downloaded; no network. Names are kept in the official spelling (capitals).
 *
 * Usage: node scripts/tl-sync/coaches.mjs   (run after build-public.mjs)
 */
import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
/**
 * One coach printed two ways on the official lists (owner, 3 Nov 2026: "คนเดียวได้เลย"). Each pair was checked: the same
 * club, one spelling's last match followed by the other's first, never two clubs on the same day. The latest
 * spelling is the one shown; both are listed on the coach's page.
 */
export const SPELLINGS={
 'LAKSANA KAMREUN':'LAKSANA KHAMRUEN',          // Chainat Hornbill: to 15 Mar 2026, then from 22 Mar 2026
 'STEVEN THOMAS MCGARY':'STEVEN THOMAS MCGARRY', // Nakhonsi United: Mar–Apr 2026, then from Sep 2026
};
// Capitals, single spaces, no stray punctuation left by the PDF reading ("… CHOEITHAISONGCHODOK (").
const printed=n=>typeof n==='string'&&n.trim()?n.normalize('NFC').toUpperCase().replace(/\s+/g,' ').replace(/[^\p{L}'.-]+$/u,'').trim()||null:null;
export const coachName=n=>{const c=printed(n);return c?SPELLINGS[c]??c:null;};
const upper=n=>String(n??'').toUpperCase().replace(/\s+/g,' ').trim();
const base=m=>Number(String(m).split('+')[0]);
const order=m=>{const [a,b]=String(m).split('+');return Number(a)+Number(b??0)/100};
const words=n=>new Set(String(n??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));

/** Substitutions of one side: how many, the first one's minute, how many at half-time (46′). Null when not read. */
export function subSummary(report,side){
 if(report.eventsAvailable===false||!Array.isArray(report.events))return null;
 const subs=report.events.filter(e=>e.type==='substitution'&&e.side===side).sort((a,b)=>order(a.minute)-order(b.minute));
 return [subs.length,subs.length?base(subs[0].minute):null,subs.filter(e=>base(e.minute)===46&&!String(e.minute).includes('+')).length];
}

/**
 * One row per match: [id, tournament, date, home, away, homeScore, awayScore, homeCoach, awayCoach, homeFormation,
 * awayFormation, homeSubs, awaySubs] with coaches as indexes into `names` (null when the sheet names none).
 */
export function coachIndex(datasets,{lineups,formations,people=[]}){
 const names=[],at=new Map();
 const spellings={};
 const ix=n=>{const c=coachName(n);if(!c)return null;const p=printed(n);if(p!==c)(spellings[c]??=new Set([c])).add(p);if(!at.has(c)){at.set(c,names.length);names.push(c);}return at.get(c);};
 const competitions=[],matches=[];
 // Who appeared under which coach, for the players-who-followed list: coach → person → club|season → apps.
 const people_=new Map();
 for(const p of people)for(const e of p.entries??[])if(e.shirtNumber!==null&&e.shirtNumber!==undefined){
  const k=`${e.tournament}|${upper(e.team)}|${e.shirtNumber}`;people_.set(k,[...(people_.get(k)??[]),p]);
 }
 const personOf=(t,team,line)=>{const list=people_.get(`${t}|${upper(team)}|${line.number}`)??[],w=words(line.name);
  const hit=list.filter(p=>[...words(p.name)].some(x=>w.has(x)));return hit.length===1?hit[0]:null;};
 const under=new Map();
 for(const d of [...datasets].sort((a,b)=>a.id-b.id)){
  // Senior head coaches only: the U-21 league's coaches are not in the coach pages (7 Nov 2026).
  if(d.kind==='U21')continue;
  const file=lineups(d);if(!file)continue;
  competitions.push({tournament:d.id,season:d.seasonLabel,kind:d.kind});
  const shapes=new Map((formations(d)?.matches??[]).map(m=>[String(m.providerMatchId),m]));
  for(const [id,r] of Object.entries(file)){
   if(!r||typeof r.homeScore!=='number'||typeof r.awayScore!=='number')continue;
   const hc=r.headCoaches??{},f=shapes.get(String(id));
   const row=[Number(id),d.id,r.date,r.home,r.away,r.homeScore,r.awayScore,ix(hc.home),ix(hc.away),
    f?.sides?.home?.formation??null,f?.sides?.away?.formation??null,subSummary(r,'home'),subSummary(r,'away')];
   matches.push(row);
   for(const [side,c] of [['home',row[7]],['away',row[8]]]){
    if(c===null||!people.length)continue;
    const team=r[side];
    for(const line of r.lineups?.[side]??[]){
     const used=line.starter||(r.eventsAvailable!==false&&(r.events??[]).some(e=>e.type==='substitution'&&e.side===side&&e.player===line.number));
     if(!used)continue;
     const p=personOf(d.id,team,line);if(!p)continue;
     const byPerson=under.get(c)??new Map();under.set(c,byPerson);
     const spells=byPerson.get(p.key)??{p,spells:new Map()};byPerson.set(p.key,spells);
     const k=`${team}|${d.seasonLabel}`;spells.spells.set(k,(spells.spells.get(k)??0)+1);
    }
   }
  }
 }
 matches.sort((a,b)=>String(a[2]).localeCompare(String(b[2]))||a[0]-b[0]);
 const followers={};
 for(const [c,byPerson] of under){
  const list=[];
  for(const {p,spells} of byPerson.values()){
   const clubs=new Set([...spells.keys()].map(k=>upper(k.split('|')[0])));
   if(clubs.size<2)continue;
   const latest=[...(p.entries??[])].sort((a,b)=>String(b.seasonLabel).localeCompare(String(a.seasonLabel)))[0];
   list.push({key:p.key,personId:p.personId??null,name:p.name,nameTh:p.nameTh??null,position:p.position??null,
    now:latest?{team:latest.team,season:latest.seasonLabel}:null,
    spells:[...spells.entries()].map(([k,apps])=>{const [team,season]=k.split('|');return {team,season,apps};}).sort((a,b)=>a.season.localeCompare(b.season)||a.team.localeCompare(b.team))});
  }
  if(list.length)followers[names[c]]=list.sort((a,b)=>b.spells.reduce((n,s)=>n+s.apps,0)-a.spells.reduce((n,s)=>n+s.apps,0)||String(a.name).localeCompare(String(b.name)));
 }
 return {schemaVersion:1,kind:'head-coaches',
  method:'Head coaches as printed on the official starting lists (one name per team and match; none when the list names no head coach). Formations from the official highlight graphics where read; substitutions from the official match reports where their events were read. Players who followed a coach: appeared (started or came on) under him at two or more clubs, matched to the official person index by the registered shirt number and a shared name.',
  columns:['id','tournament','date','home','away','homeScore','awayScore','homeCoach','awayCoach','homeFormation','awayFormation','homeSubs','awaySubs'],
  subsColumns:['count','firstMinute','halfTime'],
  competitions,names,matches,followers,
  // Coaches printed in more than one way (shown name first).
  spellings:Object.fromEntries(Object.entries(spellings).map(([c,set])=>[c,[...set]]))};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const pub=join(ROOT,'data','public');
 const index=JSON.parse(readFileSync(join(pub,'index.json'),'utf8'));
 const read=p=>existsSync(p)?JSON.parse(readFileSync(p,'utf8')):null;
 const people=readdirSync(pub).filter(f=>/^people-\d{2}\.json$/.test(f)).flatMap(f=>Object.values(read(join(pub,f))??{}));
 const out=coachIndex(index.datasets,{
  lineups:d=>d.lineupsFile?read(join(pub,d.lineupsFile)):null,
  formations:d=>read(join(ROOT,'data','formations',`thaileague-${d.id}.json`)),
  people});
 out.generatedAt=index.generatedAt??null;
 writeFileSync(join(pub,'coaches.json'),JSON.stringify(out)+'\n');
 const named=out.matches.filter(m=>m[7]!==null||m[8]!==null).length;
 console.log(`coaches.json: ${out.names.length} coaches, ${out.matches.length} matches (${named} with a coach named), ${Object.keys(out.followers).length} coaches with players who followed them`);
}
