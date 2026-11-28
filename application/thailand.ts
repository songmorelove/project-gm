/**
 * The Thailand national teams (owner, 28 Nov 2026: "ขอหน้าทีมชาติไทยทีครับ … ตารางแข่ง ผลการแข่งขันล่าสุด อันดับต่างๆถ้าแข่งอยู่
 * … รายชื่อชุดทีมชาติล่าสุด ลิงค์ไปโปรไฟล์ได้ … ถ้าเป็นเล่นต่างชาติก็ออกแบบมา"): the shapes of the published file
 * (scripts/thailand-sync: FIFA's calendar, match centre and ranking, the AFC's Asian Cup feeds, the squad the FA of
 * Thailand announced) and pure helpers for the page. Sums are plain sums of the sources' scores; nothing is guessed.
 */
export type NtTeam={name:string|null;code:string|null};
export type NtGoal={minute:string|null;player:string|null;side:'home'|'away';ownGoal:boolean};
export type NtPlayerRow={id:string;name:string|null;number:number|null;position:number|null;captain:boolean};
export type NtLineup={starters:NtPlayerRow[];cameOn:NtPlayerRow[];bench:NtPlayerRow[];coach:string|null};
export type NtMatch={id:string;source:'fifa'|'afc';competition:string;competitionName:string;stage:string|null;group:string|null;date:string|null;time:string|null;
 venue:string|null;city:string|null;home:NtTeam;away:NtTeam;status:'played'|'scheduled'|'postponed'|string;score:[number,number]|null;penalties:[number,number]|null;
 goals:NtGoal[];lineup:NtLineup|null};
export type NtRow={rank:number;team:NtTeam;played:number;won:number;drawn:number;lost:number;goalsFor:number;goalsAgainst:number;points:number};
export type NtTable={competition:string|null;stage:string|null;group:string|null;rows:NtRow[]};
export type NtRanking={rank:number;points:number;asiaRank:number|null;official:{rank:number|null;points:number|null;date:string|null};teams:number};
export type NtSquadPlayer={th:string;en:string;pos:'GK'|'DF'|'MF'|'FW';club:string;clubTh:string;abroad?:boolean;country?:string;slug?:string;personId:number|null;
 formerClub?:string;formerSeason?:string;fifaNames?:string[];apps:number|null;starts:number|null;goals:number|null};
export type NtSquad={title:string;titleTh:string;announced:string;coach:string;coachTh:string;source:string;sources:string[];lineupMatches:number;players:NtSquadPlayer[]};
export type NtTeamData={id:'senior'|'u23'|string;name:string;matches:NtMatch[];tables:NtTable[];ranking:NtRanking|null;coach:string|null;squad:NtSquad|null;stale?:boolean};
export type NtData={generatedAt:string;teams:NtTeamData[]};

export const isThai=(t:NtTeam)=>t.code==='THA';
export const thaiSide=(m:NtMatch):'home'|'away'|null=>isThai(m.home)?'home':isThai(m.away)?'away':null;
export const opponent=(m:NtMatch):NtTeam=>thaiSide(m)==='home'?m.away:m.home;
export const isPlayed=(m:NtMatch)=>m.status==='played'&&!!m.score;
const key=(m:NtMatch)=>`${m.date??'9999-99-99'} ${m.time??'99:99'}`;
export const byKickoff=(a:NtMatch,b:NtMatch)=>key(a).localeCompare(key(b))||a.id.localeCompare(b.id);

/** W, D or L for Thailand by the score, the way record books count it: a match decided on penalties is a draw (the
 *  page says who won the shoot-out beside it). */
export function outcome(m:NtMatch):'W'|'D'|'L'|null{
 const side=thaiSide(m);if(!side||!isPlayed(m))return null;
 const [a,b]=side==='home'?m.score!:[m.score![1],m.score![0]];return a>b?'W':a<b?'L':'D';
}
/** Played matches, latest first. */
export const results=(ms:readonly NtMatch[])=>ms.filter(isPlayed).sort(byKickoff).reverse();
/** Matches to come (today or later, Bangkok), soonest first; postponed ones are not "to come" on a date. */
export const upcoming=(ms:readonly NtMatch[],today:string)=>ms.filter(m=>m.status==='scheduled'&&(m.date??'')>=today).sort(byKickoff);
export const postponed=(ms:readonly NtMatch[])=>ms.filter(m=>m.status==='postponed').sort(byKickoff);

/** Played, won, drawn, lost, goals for and against (a shoot-out leaves a draw a draw, as the record books keep it). */
export function record(ms:readonly NtMatch[]):{played:number;won:number;drawn:number;lost:number;goalsFor:number;goalsAgainst:number}{
 const r={played:0,won:0,drawn:0,lost:0,goalsFor:0,goalsAgainst:0};
 for(const m of ms){const side=thaiSide(m);if(!side||!isPlayed(m))continue;
  const [a,b]=side==='home'?m.score!:[m.score![1],m.score![0]];r.played++;r.goalsFor+=a;r.goalsAgainst+=b;if(a>b)r.won++;else if(a<b)r.lost++;else r.drawn++}
 return r;
}

/**
 * Two-legged ties: the second of two played matches of the same competition and stage between the same two teams
 * (a semi-final or final over two legs) gets the sum of both, from Thailand's side.
 */
export function aggregates(ms:readonly NtMatch[]):Map<string,{thailand:number;opponent:number}>{
 const out=new Map<string,{thailand:number;opponent:number}>();
 const groups=new Map<string,NtMatch[]>();
 for(const m of ms.filter(isPlayed)){if(m.group&&/^group/i.test(m.group))continue;const o=opponent(m).code;
  // Knock-out rounds only: two friendlies against the same team are two friendlies.
  if(!m.stage||!o||m.competition.startsWith('friendlies')||!/semi|final|quarter|round of|play-?off|leg/i.test(m.stage))continue;
  const k=`${m.competition}|${m.stage}|${o}`;groups.set(k,[...(groups.get(k)??[]),m])}
 for(const list of groups.values()){if(list.length!==2)continue;const [a,b]=[...list].sort(byKickoff);
  const sum=(m:NtMatch)=>thaiSide(m)==='home'?m.score!:[m.score![1],m.score![0]] as [number,number];
  const s1=sum(a),s2=sum(b);out.set(b.id,{thailand:s1[0]+s2[0],opponent:s1[1]+s2[1]})}
 return out;
}

/** Played matches grouped by competition, the latest competition first. */
export function byCompetition(ms:readonly NtMatch[]):{id:string;name:string;matches:NtMatch[]}[]{
 const map=new Map<string,{id:string;name:string;matches:NtMatch[]}>();
 for(const m of results(ms)){const g=map.get(m.competition)??{id:m.competition,name:m.competitionName,matches:[]};g.matches.push(m);map.set(m.competition,g)}
 return [...map.values()];
}

/** A player's national-team matches in the line-ups we have, latest first, with how he played in each. */
export function playerMatches(ms:readonly NtMatch[],names:readonly string[]):{match:NtMatch;role:'started'|'came on';goals:number}[]{
 const k=(s:string|null)=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z]+/g,' ').trim();
 const want=new Set(names.map(k));
 const out:{match:NtMatch;role:'started'|'came on';goals:number}[]=[];
 for(const m of results(ms)){if(!m.lineup)continue;
  const s=m.lineup.starters.some(p=>want.has(k(p.name))),c=m.lineup.cameOn.some(p=>want.has(k(p.name)));if(!s&&!c)continue;
  out.push({match:m,role:s?'started':'came on',goals:m.goals.filter(g=>g.side===thaiSide(m)&&!g.ownGoal&&want.has(k(g.player))).length})}
 return out;
}

/** A squad player's apps, starts and goals for Thailand in the line-ups we have, by his English name and FIFA's
 *  spellings of it; null when none of those line-ups has him (unknown, not zero). */
export function squadTotals(ms:readonly NtMatch[],p:{en:string;fifaNames?:string[]}):{apps:number;starts:number;goals:number}|null{
 const games=playerMatches(ms,[p.en,...(p.fifaNames??[])]);if(!games.length)return null;
 return {apps:games.length,starts:games.filter(g=>g.role==='started').length,goals:games.reduce((s,g)=>s+g.goals,0)};
}

/** FIFA's country codes (they are not ISO's) → the two-letter codes of public/flags. */
const FIFA_ISO2:Record<string,string>={THA:'TH',QAT:'QA',JPN:'JP',IDN:'ID',BRU:'BN',TJK:'TJ',PAK:'PK',TPE:'TW',SRI:'LK',TKM:'TM',SIN:'SG',SGP:'SG',KUW:'KW',KWT:'KW',
 CHN:'CN',LAO:'LA',MAS:'MY',MYS:'MY',PHI:'PH',PHL:'PH',MYA:'MM',MMR:'MM',VIE:'VN',VNM:'VN',IRQ:'IQ',AUS:'AU',OMA:'OM',OMN:'OM',BHR:'BH',KOR:'KR',KSA:'SA',SAU:'SA',
 UAE:'AE',ARE:'AE',IRN:'IR',JOR:'JO',UZB:'UZ',SYR:'SY',LIB:'LB',LBN:'LB',IND:'IN',HKG:'HK',CAM:'KH',KHM:'KH',TLS:'TL',PRK:'KP',KGZ:'KG',NEP:'NP',MDV:'MV',
 BAN:'BD',MGL:'MN',YEM:'YE',AFG:'AF',PLE:'PS',GUM:'GU',MAC:'MO'};
export const flagCode=(code:string|null|undefined)=>code?FIFA_ISO2[code.toUpperCase()]??null:null;
/** "Australia U23" → "Australia" (the U23 page says it once, in its heading). */
export const baseName=(name:string|null|undefined)=>String(name??'').replace(/\s+U-?23$/i,'').trim();
