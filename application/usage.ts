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
/**
 * Automated browsers (6 Dec 2026, owner: "foreign visitors make it hard to see how many real people use it"). The same
 * words the welcome redirect already skips; "vercel" for the host's own checks after each update (Linux · Chrome ·
 * San Jose, two at a time, a minute after every data sync). The tracker and /api/track drop these before they are kept.
 */
export const BOT_UA=/bot|crawl|spider|slurp|facebookexternalhit|lighthouse|headless|vercel/i;
/** A visit from outside Thailand that opened one page, pressed nothing and left within this many seconds. */
export const BOT_SECONDS=15;
/**
 * Visitors that look automated though their browser says otherwise (data centres in Council Bluffs, Moses Lake,
 * Warsaw…): from outside Thailand, one page, no button, at most BOT_SECONDS. They are left out of the counts and the
 * visitor list, and counted on their own so the page can say how many were left out. A real visit from abroad that
 * looks the same is left out too; a visit with no country (no host header) never is.
 */
export function botVisitors(events:readonly UsageEvent[]):Set<string>{
 const by=new Map<string,{country:string|null;views:number;clicks:number;first:number;last:number;dur:number}>();
 for(const e of events){const t=e.at??e.t;const x=by.get(e.v)??{country:null,views:0,clicks:0,first:t,last:t,dur:0};
  if(e.country)x.country=e.country;if(e.type==='view')x.views++;if(e.type==='click')x.clicks++;if(e.type==='leave')x.dur+=e.dur??0;
  x.first=Math.min(x.first,t);x.last=Math.max(x.last,t);by.set(e.v,x)}
 const out=new Set<string>();
 for(const [v,x] of by)if(x.country&&x.country.toUpperCase()!=='TH'&&x.views<=1&&x.clicks===0&&Math.max((x.last-x.first)/1000,x.dur)<=BOT_SECONDS)out.add(v);
 return out;
}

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

/** The players network's pages (22 Dec 2026), one name for each kind: every /p/<id> is "Player profile page", not a line of its own. */
const NETWORK_SECTION:[RegExp,string][]=[
 [/^\/feed$/,'Players feed'],[/^\/(people|network|players-seeking)$/,'Find players'],[/^\/p\/./,'Player profile page'],
 [/^\/jobs$/,'Trials and openings'],[/^\/jobs\/./,'Opening page'],[/^\/teams$/,'All team pages'],[/^\/o\/new$/,'Create a team page'],[/^\/o\/./,'Team page (network)'],
 [/^\/find-team$/,'Profile form'],[/^\/me$/,'My profile'],[/^\/notifications$/,'Notifications'],
];
export const NETWORK_SECTIONS:ReadonlySet<string>=new Set(NETWORK_SECTION.map(([,name])=>name));
/** Where a person starts their own profile: the form, or "ฉัน" (which asks them to sign in and leads to the form). */
export const PROFILE_SECTIONS:ReadonlySet<string>=new Set(['Profile form','My profile']);
/** Visitor counts across several sections, for the overview's funnel: anyone on the network, anyone at the profile form. */
const GROUPS:[string,ReadonlySet<string>][]=[['g:network',NETWORK_SECTIONS],['g:profile',PROFILE_SECTIONS]];

const SECTION:[RegExp|((u:URL)=>boolean),string][]=[
 ...NETWORK_SECTION.map(([re,name]):[(u:URL)=>boolean,string]=>[u=>re.test(u.pathname),name]),
 [u=>u.pathname==='/thailand','Thailand national team'],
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
 actions:{label:string;section:string;count:number;visitors:number}[];
 /** visitors left out as probable bots (botVisitors), when asked to */ bots:number};

/**
 * Everything the back office shows, from the stored events of the days asked for (newest first is fine). With
 * hideBots, probable bots (botVisitors) are left out and only counted.
 */
export function summarizeUsage(events:readonly UsageEvent[],labels:Record<string,string>,days:readonly string[],opts:{hideBots?:boolean}={}):UsageSummary{
 const bots=opts.hideBots?botVisitors(events):new Set<string>();
 const evs=events.filter(e=>!bots.has(e.v)).sort((a,b)=>(a.at??a.t)-(b.at??b.t));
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
  actions:[...actMap.values()].map(a=>({label:a.label,section:a.section,count:a.count,visitors:a.vs.size})).sort((a,b)=>b.count-a.count).slice(0,30),
  bots:bots.size};
}

/**
 * One day in numbers, with nobody's id in it (public launch, 23 Nov 2026). Raw events are kept 30 days (privacy
 * policy); a day's summary is kept after that so the back office can still show weeks and months, and reading a range
 * means reading a few small summaries instead of every event.
 */
export type DaySummary={
 /** 2 from 6 Dec 2026: probable bots left out (a day still summarised as 1 counts them). 3 from 22 Dec 2026: the players
  *  network's pages have names, and `groups` counts its visitors. Older ones are made again while raw events are kept. */ v:1|2|3;day:string;visitors:number;sessions:number;views:number;clicks:number;
 /** sum of visit lengths (seconds) */ seconds:number;mobile:number;
 pages:{section:string;views:number;visitors:number;secs:number;secsN:number}[];
 actions:{label:string;section:string;count:number;visitors:number}[];
 events:number;dropped:number;
 /** visitors in each of GROUPS (v 3) */ groups?:Record<string,number>;
 /** the day's raw events as stored (bytes), for the store's size; older summaries lack it */ bytes?:number;
 /** probable bots left out of the figures (v 2) */ bots?:number};
export const ACTIONS_KEPT=50;
/** A stored event's usual size, for summaries made before `bytes` was kept and for dropped events. */
export const EVENT_BYTES=160;

export function daySummary(all:readonly UsageEvent[],day:string,dropped=0):DaySummary{
 const onDay=all.filter(e=>bangkokDay(e.at??e.t)===day),bots=botVisitors(onDay);
 const events=all.filter(e=>!bots.has(e.v));
 const s=summarizeUsage(onDay,{},[day],{hideBots:true});
 const pages=new Map<string,{views:number;vs:Set<string>;secs:number;secsN:number}>();
 for(const e of events){if(e.type!=='view'&&e.type!=='leave')continue;if(bangkokDay(e.at??e.t)!==day)continue;
  const sec=describePage(e.path).section,p=pages.get(sec)??{views:0,vs:new Set(),secs:0,secsN:0};
  if(e.type==='view'){p.views++;p.vs.add(e.v)}else if(e.dur!=null){p.secs+=e.dur;p.secsN++}pages.set(sec,p)}
 const actions=new Map<string,{label:string;section:string;count:number;vs:Set<string>}>();
 for(const e of events){if(e.type!=='click'||!e.label||bangkokDay(e.at??e.t)!==day)continue;const section=describePage(e.path).section,k=section+'|'+e.label;
  const a=actions.get(k)??{label:e.label,section,count:0,vs:new Set()};a.count++;a.vs.add(e.v);actions.set(k,a)}
 const sessions=s.visitors.flatMap(v=>v.sessions);
 const buckets=usageBuckets(all,day);
 return {v:3,day,groups:Object.fromEntries(GROUPS.map(([g])=>[g,buckets.get(g)?.size??0])),visitors:s.visitors.length,sessions:sessions.length,views:s.views,clicks:s.clicks,seconds:sessions.reduce((n,x)=>n+x.seconds,0),
  mobile:s.visitors.filter(v=>v.device?.mobile).length,
  pages:[...pages].filter(([,p])=>p.views||p.secsN).map(([section,p])=>({section,views:p.views,visitors:p.vs.size,secs:p.secs,secsN:p.secsN})).sort((a,b)=>b.views-a.views),
  actions:[...actions.values()].map(a=>({label:a.label,section:a.section,count:a.count,visitors:a.vs.size})).sort((a,b)=>b.count-a.count).slice(0,ACTIONS_KEPT),
  events:onDay.length,dropped,bots:s.bots,
  bytes:all.reduce((n,e)=>bangkokDay(e.at??e.t)===day?n+JSON.stringify(e).length:n,0)};
}

/** Who was in each count of a day ('all', and each page section): kept as HyperLogLog sketches, never as a list. */
export function usageBuckets(all:readonly UsageEvent[],day:string):Map<string,Set<string>>{
 const bots=botVisitors(all.filter(e=>bangkokDay(e.at??e.t)===day)),events=all.filter(e=>!bots.has(e.v));
 const out=new Map<string,Set<string>>();const add=(b:string,v:string)=>{const s=out.get(b)??new Set();s.add(v);out.set(b,s)};
 for(const e of events){if(bangkokDay(e.at??e.t)!==day)continue;add('all',e.v);if(e.type!=='view')continue;
  const s=describePage(e.path).section;add('p:'+s,e.v);for(const [g,set] of GROUPS)if(set.has(s))add(g,e.v)}
 return out;
}
/** A short, stable name for a bucket in a store key (FNV-1a). */
export function bucketHash(name:string):string{
 let h=0x811c9dc5;for(const c of new TextEncoder().encode(name)){h^=c;h=Math.imul(h,0x01000193)>>>0}
 return h.toString(36);
}

/** What the Usage page shows for a range of days. */
export type UsageOverview={from:string;to:string;days:{day:string;visitors:number;views:number}[];
 visitors:number;sessions:number;views:number;clicks:number;avgSessionSeconds:number;
 /** visitors counted per day and added up, and how many of those were on a phone */ visitorDays:number;mobile:number;
 /** probable bots left out, added up per day (days summarised before 6 Dec 2026 count none) */ bots:number;
 pages:{section:string;views:number;visitors:number;avgSeconds:number|null}[];
 actions:{label:string;section:string;count:number;visitors:number}[];
 /** visitors counted across days (HyperLogLog, within about 1%) rather than exactly */ estimated:boolean;
 /** visitors who opened any page of the players network, and who reached the profile form */ network:{visitors:number;profile:number};
 /** past days whose numbers could not be made (raw events already gone) */ missing:string[];
 /** days with more events than the store keeps */ capped:string[]};

/**
 * Days (newest first) into one overview. `unique` holds the visitors counted once across the range ('all' and
 * 'p:<section>'); without it (one day, or the store could not count) the days' own figures are added up.
 */
export function combineDays(days:readonly string[],sums:ReadonlyMap<string,DaySummary|null>,unique:ReadonlyMap<string,number>|null,missing:readonly string[]=[]):UsageOverview{
 const list=days.map(d=>sums.get(d)).filter((x):x is DaySummary=>!!x);
 const total=(f:(s:DaySummary)=>number)=>list.reduce((n,s)=>n+f(s),0);
 const one=list.length<=1;
 const pages=new Map<string,{views:number;visitors:number;secs:number;secsN:number}>();
 for(const s of list)for(const p of s.pages){const x=pages.get(p.section)??{views:0,visitors:0,secs:0,secsN:0};x.views+=p.views;x.visitors+=p.visitors;x.secs+=p.secs;x.secsN+=p.secsN;pages.set(p.section,x)}
 const actions=new Map<string,{label:string;section:string;count:number;visitors:number}>();
 for(const s of list)for(const a of s.actions){const k=a.section+'|'+a.label,x=actions.get(k)??{label:a.label,section:a.section,count:0,visitors:0};x.count+=a.count;x.visitors+=a.visitors;actions.set(k,x)}
 const sessions=total(s=>s.sessions);
 const uniq=(b:string,fallback:number)=>one||!unique||!unique.has(b)?fallback:Math.min(fallback,unique.get(b)!);
 return {from:days[days.length-1]??'',to:days[0]??'',
  days:[...days].reverse().map(d=>{const s=sums.get(d);return {day:d,visitors:s?.visitors??0,views:s?.views??0}}),
  visitors:uniq('all',total(s=>s.visitors)),sessions,views:total(s=>s.views),clicks:total(s=>s.clicks),
  avgSessionSeconds:sessions?Math.round(total(s=>s.seconds)/sessions):0,visitorDays:total(s=>s.visitors),mobile:total(s=>s.mobile),bots:total(s=>s.bots??0),
  pages:[...pages].filter(([,p])=>p.views).map(([section,p])=>({section,views:p.views,visitors:uniq('p:'+section,p.visitors),avgSeconds:p.secsN?Math.round(p.secs/p.secsN):null})).sort((a,b)=>b.views-a.views),
  actions:[...actions.values()].sort((a,b)=>b.count-a.count).slice(0,30),
  network:{visitors:uniq('g:network',total(s=>s.groups?.['g:network']??0)),profile:uniq('g:profile',total(s=>s.groups?.['g:profile']??0))},
  estimated:!one&&!!unique,missing:[...missing],capped:list.filter(s=>s.dropped>0).map(s=>s.day)};
}

/** Upstash free plan (upstash.com/pricing/redis, checked 23 Nov 2026): commands a month and data size. */
export const FREE_PLAN={commands:500_000,bytes:250_000_000};
/** From this share on, the morning summary warns and the back office card turns amber. */
export const QUOTA_WARN=70;
/** Share of the free plan used (commands this month, size now), in whole percent; null when unknown. */
export function quotaShare(m:{commands:number|null;bytes:number|null}){
 return {commands:m.commands==null?null:Math.round(m.commands/FREE_PLAN.commands*100),bytes:m.bytes==null?null:Math.round(m.bytes/FREE_PLAN.bytes*100)};
}
