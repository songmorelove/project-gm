#!/usr/bin/env node
// Offline bench for the v4 people pipeline: detections exported from the page (truth/<goal>-dets.txt, actual pitch
// coordinates, "t:x y score kit,…;…" with x, y in decimetres and kit a|d|r|g|u) + the truth file → score card.
//   node scripts/video-replay/bench.mjs truth/kasetsart-g11.json [--opt '{"gate":2.2}'] [--diag]
import {readFileSync} from 'node:fs';
import {trackPeople,trackPeople2,stitchTracks,mergeTwins,linkTracklets,absorbFragments,tracksToRecords,scoreGoal} from './core.mjs';

export function loadDets(file){const dets={};for(const part of readFileSync(file,'utf8').trim().split(';')){const [t,list]=part.split(':');
 dets[+t]=(list?list.split(','):[]).filter(Boolean).map(s=>{const [x,y,sc,k]=s.split(' ');return {P:[x/10,y/10],s:sc/100,kit:{a:'attack',d:'defend',r:'ref',g:'gk',u:null}[k]}})}return dets}

export function pipeline(dets,{attacks='right',opt={},ids={}}={}){
 const tracks=opt.link?(opt.absorb?t=>absorbFragments(t,opt.absorb):t=>t)(mergeTwins(linkTracklets(mergeTwins(trackPeople2(dets,{gate:1.6,keepMiss:2,minLen:2,tentLen:3,...opt.tl}),opt.twins),opt.link),opt.twins2))
  :mergeTwins(stitchTracks((opt.v2?trackPeople2:trackPeople)(dets,opt),opt.stitch),opt.twins);const times=Object.keys(dets).map(Number).sort((a,b)=>a-b);
 const gx=attacks==='left'?0:105,role={},names={};let gks=0;
 for(const k of tracks){const ts=Object.keys(k.pts),med=i=>ts.map(t=>k.pts[t][i]).sort((a,b)=>a-b)[ts.length>>1];
  let r=ids[k.id]??(Math.abs(med(0)-gx)<5&&Math.abs(med(1)-34)<10?'gk':k.kit);if(!r||r==='ref'||r==='drop')continue;role[k.id]=r;names[k.id]=r==='gk'?(gks++?'gk'+gks:'gk'):(r==='attack'?'At':'Dt')+k.id}
 const rec=tracksToRecords(tracks.filter(k=>role[k.id]),times,names,opt.records);const side=Object.fromEntries(tracks.filter(k=>role[k.id]).map(k=>[names[k.id],role[k.id]==='gk'?'defend':role[k.id]]));
 return {tracks,rec,side,times}}

// pseudo goal in stored coordinates (scoring side attacks x = 105) for scoreGoal
export function asGoal(rec,side,times,attacks){const M=attacks==='left'?([x,y])=>[105-x,68-y]:p=>p;
 return {id:'bench',frames:times.map(t=>{const f={video:t,ball:[-99,-99],attack:[],defend:[]};for(const [n,r] of Object.entries(rec))if(r[t]){const [x,y]=M(r[t]);f[side[n]].push({id:n,x,y})}return f})}}

if(import.meta.url===`file://${process.argv[1]}`){
 const tf=process.argv[2],truth=JSON.parse(readFileSync(tf,'utf8')),dets=loadDets(tf.replace(/\.json$/,'-dets.txt'));
 const oi=process.argv.indexOf('--opt'),opt=oi>0?JSON.parse(process.argv[oi+1]):{};
 const {rec,side,times,tracks}=pipeline(dets,{attacks:truth.attacks,opt});const card=scoreGoal(asGoal(rec,side,times,truth.attacks),truth);delete card.perFrame;
 console.log(JSON.stringify({tracks:tracks.length,...card}))}

// --diag: per truth player the track that owns him (most matches within 3 m) and each 0.5 s step's displacement
// error; per frame the truth players left unmatched and the replay players matched to nobody
if(import.meta.url===`file://${process.argv[1]}`&&process.argv.includes('--diag')){
 const tf=process.argv[2],truth=JSON.parse(readFileSync(tf,'utf8')),dets=loadDets(tf.replace(/\.json$/,'-dets.txt'));
 const oi=process.argv.indexOf('--opt'),opt=oi>0?JSON.parse(process.argv[oi+1]):{};const {rec,side,times}=pipeline(dets,{attacks:truth.attacks,opt});
 const M=truth.attacks==='left'?([x,y])=>[105-x,68-y]:p=>p;const ts=Object.keys(truth.frames).map(Number).sort((a,b)=>a-b);
 const at=(n,t)=>rec[n]?.[t]?M(rec[n][t]):null;const votes={},mat={};
 for(const t of ts){mat[t]={};const used=new Set();const pairs=[];for(const p of truth.frames[t].players)for(const n of Object.keys(rec)){if(side[n]!==p.side)continue;const q=at(n,t);if(!q)continue;const e=Math.hypot(q[0]-p.x,q[1]-p.y);if(e<=3)pairs.push({p,n,e})}
  pairs.sort((a,b)=>a.e-b.e);const usedP=new Set();for(const {p,n,e} of pairs){if(usedP.has(p.id)||used.has(n))continue;usedP.add(p.id);used.add(n);mat[t][p.id]={n,e};(votes[p.id]??={})[n]=(votes[p.id][n]||0)+1}
  const missT=truth.frames[t].players.filter(p=>!usedP.has(p.id)).map(p=>p.id+'('+p.x.toFixed(0)+','+p.y.toFixed(0)+')');const extra=Object.keys(rec).filter(n=>at(n,t)&&!used.has(n)).map(n=>n+'('+at(n,t).map(v=>v.toFixed(0))+')');
  console.log(t,'miss',missT.join(' '),'| extra',extra.join(' '))}
 const owner=Object.fromEntries(Object.entries(votes).map(([k,v])=>[k,Object.entries(v).sort((a,b)=>b[1]-a[1])[0][0]]));
 for(const id of Object.keys(owner)){const row=[];for(let i=1;i<ts.length;i++){const p=truth.frames[ts[i]].players.find(o=>o.id===id),q=truth.frames[ts[i-1]].players.find(o=>o.id===id);if(!p||!q)continue;const a=at(owner[id],ts[i-1]),b=at(owner[id],ts[i]);row.push(a&&b?Math.hypot((p.x-q.x)-(b[0]-a[0]),(p.y-q.y)-(b[1]-a[1])).toFixed(1):'-')}
  console.log(id,owner[id],row.join(' '),' tracks:',ts.map(t=>mat[t][id]?.n??'.').join(' '))}}
