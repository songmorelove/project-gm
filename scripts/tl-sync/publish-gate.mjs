#!/usr/bin/env node
/**
 * Publish gate for the nightly official-data sync (12 Nov 2026, developer review: "checks only advise and never stop a
 * publish"; a provider change could commit empty results at night and deploy them before Saturday's preparation).
 *
 * Compares the freshly built files in data/public with the last commit (git HEAD) and stops the run (exit 1) when the
 * new data looks broken. Nothing is committed then: the site keeps the previous, good data and GitHub emails the owner.
 *
 *   - every dataset and line-up file at HEAD still exists and parses;
 *   - the current season still has Thai League 1, 2 and 3 (a sponsor rename must not drop a division silently);
 *   - finished matches, teams, standings rows and squads never decrease;
 *   - every match has a date and both teams; every finished match has both scores;
 *   - a match whose events were read keeps them (a failed re-read must not replace a good one);
 *   - no check that passed (or did not exist) at HEAD now fails, unless it is listed in
 *     data/thaileague/publish-gate-allow.json with a note saying why it is accepted;
 *   - the other published lists (people, coaches, transfers, clubs) parse and do not shrink by more than a fifth.
 *
 * Usage: node scripts/tl-sync/publish-gate.mjs [--base <git ref>]   (default base: HEAD)
 */
import {execFileSync} from 'node:child_process';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import path from 'node:path';

// PUBLISH_GATE_ROOT lets the test run the gate on a small throw-away repository.
const root=process.env.PUBLISH_GATE_ROOT??path.resolve(path.dirname(new URL(import.meta.url).pathname),'..','..');
const pub=path.join(root,'data','public');
const allowFile=path.join(root,'data','thaileague','publish-gate-allow.json');
const baseArg=process.argv.indexOf('--base');
const base=baseArg>0?process.argv[baseArg+1]:'HEAD';

const problems=[],notes=[];
const fail=(m)=>problems.push(m),note=(m)=>notes.push(m);

function atBase(rel){
 try{return JSON.parse(execFileSync('git',['show',`${base}:${rel}`],{cwd:root,maxBuffer:512*1024*1024,encoding:'utf8',stdio:['ignore','pipe','ignore']}));}
 catch{return undefined;}
}
function now(file){
 const p=path.join(pub,file);
 if(!existsSync(p))return undefined;
 try{return JSON.parse(readFileSync(p,'utf8'));}catch(e){fail(`${file}: does not parse (${e.message})`);return null;}
}
function baseFiles(){
 try{return execFileSync('git',['ls-tree','--name-only',`${base}:data/public`],{cwd:root,encoding:'utf8'}).split('\n').filter(f=>f.endsWith('.json'));}
 catch{return [];}
}
const allow=(()=>{try{return existsSync(allowFile)?JSON.parse(readFileSync(allowFile,'utf8')):[];}catch(e){fail(`publish-gate-allow.json does not parse (${e.message})`);return [];}})();
const allowed=(file,check)=>allow.some(a=>a.file===file&&a.check===check&&typeof a.note==='string'&&a.note.trim());

const finished=(m)=>m.homeScore!==null&&m.homeScore!==undefined&&m.awayScore!==null&&m.awayScore!==undefined;
const isDate=(s)=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s);
const hasEvents=(m)=>m&&m.eventsAvailable!==false&&Array.isArray(m.events)&&m.events.length>0;

const before=baseFiles();
if(!before.length)note(`no published files at ${base}; first run, only shape checks apply`);
const current=readdirSync(pub).filter(f=>f.endsWith('.json'));
for(const f of before)if(!current.includes(f))fail(`${f}: was published at ${base} and is missing now`);

// Datasets (one competition each).
for(const file of current.filter(f=>/^thaileague-\d+\.json$/.test(f))){
 const d=now(file);if(!d)continue;
 const old=atBase(`data/public/${file}`);
 const matches=Array.isArray(d.matches)?d.matches:null;
 if(!matches){fail(`${file}: no match list`);continue;}
 const bad=matches.filter(m=>!isDate(m.date)||!m.home||!m.away);
 if(bad.length)fail(`${file}: ${bad.length} match(es) without a date or a team (first: ${JSON.stringify({date:bad[0].date,home:bad[0].home,away:bad[0].away})})`);
 const half=matches.filter(m=>(m.homeScore===null||m.homeScore===undefined)!==(m.awayScore===null||m.awayScore===undefined));
 if(half.length)fail(`${file}: ${half.length} match(es) with only one score`);
 const nonNumeric=matches.filter(m=>finished(m)&&(!Number.isInteger(m.homeScore)||!Number.isInteger(m.awayScore)));
 if(nonNumeric.length)fail(`${file}: ${nonNumeric.length} finished match(es) with a score that is not a whole number`);
 if(old){
  const count=(x,k)=>Array.isArray(x?.[k])?x[k].length:(x?.[k]&&typeof x[k]==='object'?Object.keys(x[k]).length:0);
  const fNow=matches.filter(finished).length,fOld=(old.matches??[]).filter(finished).length;
  if(fNow<fOld)fail(`${file}: finished matches went down ${fOld} → ${fNow}`);
  for(const k of ['teams','standings','squads'])if(count(d,k)<count(old,k))fail(`${file}: ${k} went down ${count(old,k)} → ${count(d,k)}`);
  const oldChecks=new Map((old.checks??[]).map(c=>[c.name,c]));
  for(const c of d.checks??[]){
   if(c.ok!==false)continue;
   const was=oldChecks.get(c.name);
   if(was&&was.ok===false){note(`${file}: still failing (already at ${base}): ${c.name} — ${c.detail??''}`);continue;}
   if(allowed(file,c.name)){note(`${file}: failing but accepted in publish-gate-allow.json: ${c.name} — ${c.detail??''}`);continue;}
   fail(`${file}: check now fails: ${c.name} — ${c.detail??''}`);
  }
 }
}

// Line-ups and match events.
for(const file of current.filter(f=>/^thaileague-\d+-lineups\.json$/.test(f))){
 const d=now(file);if(!d)continue;
 if(typeof d!=='object'||Array.isArray(d)){fail(`${file}: not a match map`);continue;}
 const old=atBase(`data/public/${file}`);if(!old)continue;
 const nNow=Object.keys(d).length,nOld=Object.keys(old).length;
 if(nNow<nOld)fail(`${file}: line-ups went down ${nOld} → ${nNow}`);
 const lost=Object.entries(old).filter(([k,m])=>hasEvents(m)&&!hasEvents(d[k])).map(([k])=>k);
 if(lost.length)fail(`${file}: ${lost.length} match(es) lost their read events (e.g. ${lost.slice(0,5).join(', ')})`);
}

// The current season keeps all three divisions.
const index=now('index.json');
if(index){
 const ds=(index.datasets??[]).filter(x=>x.season===index.season);
 for(const kind of ['T1','T2','T3'])if(!ds.some(x=>x.kind===kind))fail(`index.json: the current season has no ${kind} dataset`);
 const oldIndex=atBase('data/public/index.json');
 if(oldIndex){
  const ids=new Set((index.datasets??[]).map(x=>x.id));
  for(const x of oldIndex.datasets??[])if(!ids.has(x.id))fail(`index.json: dataset ${x.id} (${x.kind} ${x.seasonLabel}) dropped`);
 }
}else if(index===undefined)fail('index.json: missing');

// Other published lists: parse, and no sudden large shrink.
const size=(x)=>Array.isArray(x)?x.length:x&&typeof x==='object'?Object.values(x).reduce((t,v)=>t+(Array.isArray(v)?v.length:1),0):0;
for(const file of current.filter(f=>/^(people-\d+|coaches|transfers|clubs|club-crests|crest-thumbs)\.json$/.test(f))){
 const d=now(file);if(!d)continue;
 const old=atBase(`data/public/${file}`);if(!old)continue;
 const a=size(old),b=size(d);
 if(a>=20&&b<a*0.8)fail(`${file}: shrank by more than a fifth (${a} → ${b})`);
}

for(const n of notes)console.log('note  '+n);
if(problems.length){
 console.error(`\nPublish gate: ${problems.length} problem(s) — the new data is NOT published; the site keeps the previous data.`);
 for(const p of problems)console.error('FAIL  '+p);
 console.error('\nIf a failing check is a real disagreement in the official source, add it to data/thaileague/publish-gate-allow.json with a note.');
 process.exit(1);
}
console.log(`Publish gate: passed (${current.length} files checked against ${base}).`);
