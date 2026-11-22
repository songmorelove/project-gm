/**
 * Site usage (27 Oct, owner: "I want to track who uses it, which pages, what they do" — anonymous, no names).
 * The browser sends small events (a page opened, a button pressed, how long a page stayed open) with a random
 * visitor id kept in that browser and a session id that resets after 30 idle minutes. Nothing typed is recorded, no
 * IP address is kept; the host's city header is kept as a hint of where a visit came from. Pure functions only:
 * cleaning incoming events, naming pages, and the summaries the back office shows.
 */
export type UsageDevice={mobile:boolean;width:number;browser:string;os:string;lang:string};
export type UsageEvent={
 /** client time (ms) */ t:number;type:'view'|'click'|'leave';v:string;s:string;
 /** pathname + kept query + hash */ path:string;label?:string;
 /** seconds the page was open (leave) */ dur?:number;dev?:UsageDevice;
 /** added by the server */ at?:number;city?:string|null;country?:string|null;
};

/**
 * Only the live site counts (27 Oct, owner: a separate dev link to check changes before they go live). On Vercel
 * that is VERCEL_ENV=production; preview / dev deployments read the same store but never write to it. Off Vercel
 * (local runs, tests) VERCEL_ENV is unset and events are kept, so the flow can be checked end to end.
 */
export const countsUsage=(env:Record<string,string|undefined>)=>env.VERCEL_ENV===undefined||env.VERCEL_ENV==='production';

const ID=/^[a-z0-9-]{8,40}$/i;
const clip=(s:unknown,n:number)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,n):'';
/** Query parameters that say what is on screen (team, opponent, tab…); everything else is dropped. */
export const KEPT_PARAMS=['team','opponent','reportTab','view','match','opponentPlayer','dbPlayer','from','tab','school','line','date'] as const;

export function keyPath(href:string):string{
 const u=new URL(href,'http://local.invalid');const q=new URLSearchParams();
 for(const k of KEPT_PARAMS){const v=u.searchParams.get(k);if(v)q.set(k,v.slice(0,80))}
 const qs=q.toString();return (u.pathname+(qs?'?'+qs:'')+u.hash).slice(0,240);
}

/** One incoming event, checked and trimmed; null when it is not a usage event. */
export function cleanEvent(x:unknown,now:number):UsageEvent|null{
 if(!x||typeof x!=='object')return null;const e=x as Record<string,unknown>;
 if(e.type!=='view'&&e.type!=='click'&&e.type!=='leave')return null;
 if(typeof e.v!=='string'||!ID.test(e.v)||typeof e.s!=='string'||!ID.test(e.s))return null;
 const t=typeof e.t==='number'&&Number.isFinite(e.t)&&Math.abs(e.t-now)<7*86400000?e.t:now;
 const path=clip(e.path,240);if(!path.startsWith('/')||path.startsWith('/admin')||path.startsWith('/api/'))return null;
 const out:UsageEvent={t,type:e.type,v:e.v,s:e.s,path};
 if(e.type==='click'){const label=clip(e.label,60);if(!label)return null;out.label=label}
 if(e.type==='leave'){const d=Number(e.dur);if(!Number.isFinite(d)||d<0)return null;out.dur=Math.min(Math.round(d),4*3600)}
 if(e.dev&&typeof e.dev==='object'){const d=e.dev as Record<string,unknown>;
  out.dev={mobile:d.mobile===true,width:Math.max(0,Math.min(10000,Math.round(Number(d.width)||0))),browser:clip(d.browser,20),os:clip(d.os,20),lang:clip(d.lang,10)}}
 return out;
}

/** The Bangkok calendar day of a time, e.g. 2026-10-27. */
export const bangkokDay=(ms:number)=>new Date(ms+7*3600000).toISOString().slice(0,10);

const SECTION:[RegExp|((u:URL)=>boolean),string][]=[
 [u=>u.pathname==='/champ7','Schools 7-a-side'],
 [u=>u.pathname==='/asia','Asia'],
 [u=>u.pathname==='/dream-team','Dream team'],
 [u=>u.pathname==='/match-report','Match report'],
 [u=>u.pathname==='/about','About'],
 [u=>u.pathname==='/privacy','Privacy policy'],
 [u=>u.pathname==='/terms','Terms of use'],
 [u=>u.pathname==='/member','Account'],
 [u=>u.pathname==='/transfers','Transfers'],
 [u=>u.pathname==='/coaches','Coaches'],
 [u=>u.pathname==='/tactics'&&u.searchParams.get('view')==='board','Tactical Board'],
 [u=>u.pathname==='/tactics','Line Up'],
 [u=>u.pathname==='/home','Home'],
 [u=>u.searchParams.has('team'),'Team page'],
 [u=>u.hash==='#opposition','Opposition Report'],
 [u=>u.hash==='#calendar','Match calendar'],
 [u=>u.hash==='#fixtures','Match results'],
 [u=>u.hash==='#competitions','League & Stats'],
 [u=>u.hash==='#players','Player search'],
 [u=>u.hash==='#squad'||u.pathname==='/','Squad'],
];
const TAB:Record<string,string>={briefing:'Briefing',lineups:'Lineups',subs:'Substitutions',players:'Players',matches:'Matches',goals:'Goals'};
/** A page as the owner would name it: the section, and what was open in it (team, opponent tab, a player…). */
export function describePage(path:string):{section:string;detail:string|null}{
 const u=new URL(path,'http://local.invalid');
 const section=SECTION.find(([test])=>typeof test==='function'?test(u):test.test(path))?.[1]??u.pathname;
 const bits:string[]=[];
 const team=u.searchParams.get('team'),opp=u.searchParams.get('opponent'),tab=u.searchParams.get('reportTab');
 if(team&&section==='Team page')bits.push(team);
 if(opp)bits.push(opp);
 if(tab)bits.push(TAB[tab]??tab);
 if(u.searchParams.has('opponentPlayer')||u.searchParams.has('dbPlayer'))bits.push('player profile');
 if(u.searchParams.get('match'))bits.push(u.searchParams.get('match')!);
 // บอล 7 สี (16 Nov 2026): the school or the view that was open.
 if(section==='Schools 7-a-side'){const school=u.searchParams.get('school'),tab=u.searchParams.get('tab');if(school)bits.push(school);else if(tab)bits.push(tab);}
 // ทีมในฝัน (22 Nov 2026): a visit that came from a team someone shared (the link carries from=share).
 if(section==='Dream team'&&u.searchParams.get('from')==='share')bits.push('opened from a shared team');
 return {section,detail:bits.length?bits.join(' · '):null};
}

export type UsageSession={id:string;start:number;end:number;seconds:number;views:number;clicks:number;events:UsageEvent[]};
export type UsageVisitor={id:string;n:number;label:string|null;first:number;last:number;device:UsageDevice|null;city:string|null;country:string|null;
 sessions:UsageSession[];views:number;clicks:number;seconds:number;topSections:{section:string;views:number}[]};
export type UsageSummary={from:string;to:string;events:number;visitors:UsageVisitor[];sessions:number;views:number;clicks:number;
 avgSessionSeconds:number;days:{day:string;visitors:number;views:number}[];
 pages:{section:string;views:number;visitors:number;avgSeconds:number|null}[];
 actions:{label:string;section:string;count:number;visitors:number}[]};

/** Everything the back office shows, from the stored events of the days asked for (newest first is fine). */
export function summarizeUsage(events:readonly UsageEvent[],labels:Record<string,string>,days:readonly string[]):UsageSummary{
 const evs=[...events].sort((a,b)=>(a.at??a.t)-(b.at??b.t));
 const time=(e:UsageEvent)=>e.at??e.t;
 const byV=new Map<string,UsageEvent[]>();for(const e of evs){const l=byV.get(e.v)??[];l.push(e);byV.set(e.v,l)}
 const visitors:UsageVisitor[]=[...byV.entries()].map(([id,list])=>{
  const byS=new Map<string,UsageEvent[]>();for(const e of list){const l=byS.get(e.s)??[];l.push(e);byS.set(e.s,l)}
  const sessions=[...byS.entries()].map(([sid,es])=>{const start=time(es[0]),end=time(es[es.length-1]);
   const viewed=es.filter(e=>e.type==='leave').reduce((n,e)=>n+(e.dur??0),0);
   return {id:sid,start,end,seconds:Math.max(Math.round((end-start)/1000),viewed),views:es.filter(e=>e.type==='view').length,clicks:es.filter(e=>e.type==='click').length,events:es}}).sort((a,b)=>b.start-a.start);
  const withDev=[...list].reverse().find(e=>e.dev),withCity=[...list].reverse().find(e=>e.city);
  const sec=new Map<string,number>();for(const e of list)if(e.type==='view'){const s=describePage(e.path).section;sec.set(s,(sec.get(s)??0)+1)}
  return {id,n:0,label:labels[id]??null,first:time(list[0]),last:time(list[list.length-1]),device:withDev?.dev??null,city:withCity?.city??null,country:withCity?.country??null,
   sessions,views:list.filter(e=>e.type==='view').length,clicks:list.filter(e=>e.type==='click').length,seconds:sessions.reduce((n,s)=>n+s.seconds,0),
   topSections:[...sec.entries()].map(([section,views])=>({section,views})).sort((a,b)=>b.views-a.views).slice(0,3)};
 });
 // Numbered in the order they first came (Visitor 1 = the first one in this range).
 [...visitors].sort((a,b)=>a.first-b.first).forEach((v,i)=>{v.n=i+1});
 visitors.sort((a,b)=>b.last-a.last);
 const allSessions=visitors.flatMap(v=>v.sessions);
 const pageMap=new Map<string,{views:number;vs:Set<string>;secs:number[]}>();
 for(const e of evs){if(e.type!=='view'&&e.type!=='leave')continue;const s=describePage(e.path).section;const p=pageMap.get(s)??{views:0,vs:new Set(),secs:[]};
  if(e.type==='view'){p.views++;p.vs.add(e.v)}else if(e.dur!=null)p.secs.push(e.dur);pageMap.set(s,p)}
 const actMap=new Map<string,{label:string;section:string;count:number;vs:Set<string>}>();
 for(const e of evs){if(e.type!=='click'||!e.label)continue;const section=describePage(e.path).section,k=section+'|'+e.label;const a=actMap.get(k)??{label:e.label,section,count:0,vs:new Set()};a.count++;a.vs.add(e.v);actMap.set(k,a)}
 const dayMap=new Map<string,{vs:Set<string>;views:number}>(days.map(d=>[d,{vs:new Set(),views:0}]));
 for(const e of evs){const d=dayMap.get(bangkokDay(time(e)));if(!d)continue;d.vs.add(e.v);if(e.type==='view')d.views++}
 return {from:days[days.length-1]??'',to:days[0]??'',events:evs.length,visitors,sessions:allSessions.length,
  views:evs.filter(e=>e.type==='view').length,clicks:evs.filter(e=>e.type==='click').length,
  avgSessionSeconds:allSessions.length?Math.round(allSessions.reduce((n,s)=>n+s.seconds,0)/allSessions.length):0,
  days:[...dayMap.entries()].map(([day,d])=>({day,visitors:d.vs.size,views:d.views})).sort((a,b)=>a.day.localeCompare(b.day)),
  pages:[...pageMap.entries()].filter(([,p])=>p.views).map(([section,p])=>({section,views:p.views,visitors:p.vs.size,avgSeconds:p.secs.length?Math.round(p.secs.reduce((a,b)=>a+b,0)/p.secs.length):null})).sort((a,b)=>b.views-a.views),
  actions:[...actMap.values()].map(a=>({label:a.label,section:a.section,count:a.count,visitors:a.vs.size})).sort((a,b)=>b.count-a.count).slice(0,30)};
}
