// Shared response-shape checks only. No credentials, database or identity allocation.
// A match is ['thaileague',season,tournament,matchNumber]. Thai League 3 runs regional groups that reuse
// match numbers, so for those (and only those) the official match id is added as a fifth part.
export const referenceOf=r=>JSON.stringify(r.providerMatchId?['thaileague',r.season,r.tournament,r.sourceMatchNumber,r.providerMatchId]:['thaileague',r.season,r.tournament,r.sourceMatchNumber]);
export function parseReportReference(value){
 if(typeof value!=='string'||value.length>160)return null;
 try{
  const r=JSON.parse(value);
  return Array.isArray(r)&&(r.length===4||r.length===5)&&r[0]==='thaileague'&&/^\d{4}\/\d{2}$/.test(r[1])&&
   r.slice(2).every(n=>Number.isSafeInteger(n)&&n>0)&&JSON.stringify(r)===value?r:null;
 }catch{return null;}
}
export function validReportShape(r,reference){
 const scope=parseReportReference(reference),text=v=>typeof v==='string'&&v.trim().length>0;
 const optionalText=v=>v===null||text(v),count=v=>Number.isSafeInteger(v)&&v>=0;
 if(!scope||!r||r.season!==scope[1]||r.tournament!==scope[2]||r.sourceMatchNumber!==scope[3]||(scope[4]??null)!==(r.providerMatchId??null))return false;
 if(!text(r.home)||!text(r.away)||r.home===r.away||!/^\d{4}-\d{2}-\d{2}$/.test(r.date??'')||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)return false;
 if(![r.homeScore,r.awayScore].every(count)||!(r.attendance===null||count(r.attendance))||!optionalText(r.venue)||!optionalText(r.referee)||!(r.kickoff===null||/^([01]\d|2[0-3]):[0-5]\d$/.test(r.kickoff??'')))return false;
 if(r.formation!==null||r.statistics!==null||!Array.isArray(r.events))return false;
 for(const side of ['home','away']){
  const ps=r.lineups?.[side];
  if(!Array.isArray(ps)||ps.length<11||ps.length>50||ps.filter(p=>p?.starter===true).length!==11||new Set(ps.map(p=>p?.number)).size!==ps.length)return false;
  if(ps.some(p=>!p||!Number.isSafeInteger(p.number)||p.number<=0||!text(p.name)||!optionalText(p.position)||typeof p.starter!=='boolean'||typeof p.captain!=='boolean'))return false;
 }
 const goals={home:0,away:0};
 for(const e of r.events){
  if(!e||!['home','away'].includes(e.side)||!['goal','penalty_goal','own_goal','yellow','second_yellow','red_card','substitution'].includes(e.type))return false;
  if(!(count(e.minute)||(typeof e.minute==='string'&&/^\d{1,3}(?:\+\d{1,2})?$/.test(e.minute))))return false;
  if(!r.lineups[e.side].some(p=>p.number===e.player))return false;
  if(e.type==='substitution'&&!r.lineups[e.side].some(p=>p.number===e.out))return false;
  if(e.out!==undefined&&!r.lineups[e.side].some(p=>p.number===e.out))return false;
  if(['goal','penalty_goal','own_goal'].includes(e.type))goals[e.type==='own_goal'?(e.side==='home'?'away':'home'):e.side]++;
 }
 // A line-up-only sheet (official starting list, events not processed) has no events to reconcile.
 if(r.eventsAvailable===false)return r.events.length===0;
 return goals.home===r.homeScore&&goals.away===r.awayScore;
}
export function validReportResponse(value,reference,home,away){
 if(!value||value.sourceReference!==reference)return false;
 if(value.status==='unavailable')return value.report===null&&value.revision===null;
 return value.status==='published'&&Number.isSafeInteger(value.revision)&&value.revision>0&&
  validReportShape(value.report,reference)&&value.report.home===home&&value.report.away===away;
}
