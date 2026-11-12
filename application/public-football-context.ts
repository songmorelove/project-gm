import {crestSrc} from './club-crests';
import clubIndex from '../data/public/clubs.json';

export type PublicFootballClub={
  /** Provider identity for public viewing, never a canonical or workspace ID. */
  id:string;
  providerClubId:number;
  name:string;
  /** Checked-in roster observation (the Thai League 2 reference set); absent for clubs from the club index. */
  sourceFile?:string;
  badgeUrl?:string;
  nameTh?:string|null;
  /** League per season, from data/public/clubs.json (official team lists). */
  seasons?:Readonly<Record<string,{kind:string;tournament:number;group:string|null;groupTh:string|null}>>;
};
export type PublicClub=PublicFootballClub;
export type PublicFootballContext={
  mainClubId:string;
  club:PublicFootballClub|null;
  season:string;
  available:boolean;
  error:'unknown-club'|'unknown-season'|'unavailable-season'|null;
  key:string;
};
export type PublicFootballContextUpdate={mainClubId?:string|null;season?:string|null};

export const DEFAULT_PUBLIC_CLUB_ID='thaileague:club:94';
export const DEFAULT_PUBLIC_SEASON='2026/27';

// Exact provider IDs and labels from the referenced checked-in observations.
// This registry describes viewing choices, not registrations, canonical mapping,
// current coverage, membership, or permission to import these observations.
const observedClubs:readonly (readonly [number,string,string])[]=[
  [94,'Police Tero FC','next-tero-roster-observation.json'],
  [111,'Chainat Hornbill','chainat-players.json'],
  [23,'CHANTHABURI FC','chanthaburi-players.json'],
  [127,'Chiangmai United','chiangmai-players.json'],
  [180,'KANCHANABURI POWER FC','kanchanaburi-players.json'],
  [126,'Kasetsart FC','kasetsart-players.json'],
  [48,'Khon Kaen United','khon-kaen-players.json'],
  [63,'MAHASARAKHAM CC FC','mahasarakham-players.json'],
  [102,'MUANG LOEI UNITED','muang-loei-players.json'],
  [106,'Muangthong United','muangthong-players.json'],
  [19,'Nakhonpathom United','nakhonpathom-players.json'],
  [50,'Nakhonratchasima Mazda FC','nakhonratchasima-players.json'],
  [119,'Nongbua Pitchaya FC','nongbua-players.json'],
  [77,'PATTAYA UNITED','pattaya-players.json'],
  [42,'Phrae United','phrae-players.json'],
  [1158,'PT SATUN FC','satun-players.json'],
  [182,'SONGKHLA FC','songkhla-players.json'],
  [47,'UTTARADIT FC','uttaradit-players.json'],
];
type IndexedClub={clubId:number;name:string;nameTh:string|null;seasons:Record<string,{kind:string;tournament:number;group:string|null;groupTh:string|null}>};
const indexed=new Map((clubIndex as unknown as {clubs:IndexedClub[]}).clubs.map(c=>[c.clubId,c]));
const observedIds=new Set(observedClubs.map(([id])=>id));
// Every league club of every synced season (Thai League 1, 2 and 3), plus the checked-in Thai League 2 reference set.
export const publicClubs:readonly PublicFootballClub[]=Object.freeze([
  ...observedClubs.map(([providerClubId,name,file])=>{
    const badgeUrl=crestSrc(name),row=indexed.get(providerClubId);
    return Object.freeze({id:`thaileague:club:${providerClubId}`,providerClubId,name,
      sourceFile:`data-staging/thai-league-2/2026-27/${file}`,...(badgeUrl?{badgeUrl}:{}),...(row?{nameTh:row.nameTh,seasons:row.seasons}:{})});
  }),
  ...[...indexed.values()].filter(c=>!observedIds.has(c.clubId)).map(c=>{
    const badgeUrl=crestSrc(c.name);
    return Object.freeze({id:`thaileague:club:${c.clubId}`,providerClubId:c.clubId,name:c.name,nameTh:c.nameTh,seasons:c.seasons,...(badgeUrl?{badgeUrl}:{})});
  }),
]);

// Both seasons are synced from the official API (all leagues and cups) by scripts/tl-sync.
export const publicSeasons:readonly Readonly<{label:string;available:boolean}>[]=Object.freeze([
  Object.freeze({label:'2026/27',available:true}),
  Object.freeze({label:'2025/26',available:true}),
]);

/** Missing queries default; explicit empty/unknown values never fall back. */
export function readPublicFootballContext(currentUrl:string|URL):PublicFootballContext {
  const url=new URL(currentUrl);
  const mainClubId=url.searchParams.get('mainClub')??DEFAULT_PUBLIC_CLUB_ID;
  const season=url.searchParams.get('season')??DEFAULT_PUBLIC_SEASON;
  const club=publicClubs.find(candidate=>candidate.id===mainClubId)??null;
  const seasonOption=publicSeasons.find(candidate=>candidate.label===season);
  const error=!club?'unknown-club':!seasonOption?'unknown-season':!seasonOption.available?'unavailable-season':null;
  return {mainClubId,club,season,available:error===null,error,key:JSON.stringify([mainClubId,season])};
}

export const nestedParameters=['opponent','opponentPlayer','reportTab','reportMatch','team','player','lineUp','board','match','matchday'];

/** Public context only: does not read or mutate membership, cookies or headers. */
export function publicFootballUrl(currentUrl:string|URL,update:PublicFootballContextUpdate):URL {
  const url=new URL(currentUrl),before=readPublicFootballContext(url);
  for(const [parameter,value] of [['mainClub',update.mainClubId],['season',update.season]] as const){
    if(value===undefined)continue;
    if(value===null)url.searchParams.delete(parameter);
    else url.searchParams.set(parameter,value);
  }
  if(readPublicFootballContext(url).key!==before.key){
    for(const parameter of nestedParameters)url.searchParams.delete(parameter);
    if(url.hash.startsWith('#squad/'))url.hash='#squad';
  }
  return url;
}

/** Keep the destination's own state and carry only public context from source. */
export function publicFootballHref(targetHref:string,currentUrl:string|URL):string {
  const current=new URL(currentUrl),target=new URL(targetHref,current.origin+current.pathname);
  if(target.origin!==current.origin)throw new Error('PUBLIC_NAVIGATION_REQUIRES_SAME_ORIGIN');
  for(const parameter of ['mainClub','season']){
    const value=current.searchParams.get(parameter);
    if(value===null)target.searchParams.delete(parameter);
    else target.searchParams.set(parameter,value);
  }
  return target.pathname+target.search+target.hash;
}
