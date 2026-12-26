"use client";
/**
 * Loads every official competition of the selected season (league + cups) from data/public and
 * hands it to the pages. Children remount once the season is loaded so module-level readers see it.
 */
import {Fragment,useEffect,useState,type ReactNode} from 'react';
import {setSeasonData,dataVersion,markSeasonLoadFailed,seasonData,seasonLoadState,type IndexEntry} from '../application/football-store';
import {buildArchive,setArchive,type SquadEntry} from '../application/match-report';
import {crestPackPending,setCrestPack} from '../application/club-crests';
import type {PublicDataset} from '../application/public-dataset';
import {usePublicFootballContext} from './public-football-context';
import {useI18n} from './i18n';
import {activeProductModule} from './product-navigation';
import bundledLeague from '../data/public/thaileague-226.json';
import bundledLeagueLineups from '../data/public/thaileague-226-lineups.json';

// Thai League 2 2026/27 and its line-ups are already inside the page's JavaScript (application/football-store.ts,
// match-report.ts). When the published index describes that same build of the file (same source hashes and latest result),
// the copy in hand is used instead of downloading ~200 KB again (11 Nov 2026, first open on a phone). An open tab from
// an older release sees different hashes and downloads the current file as before.
type Fingerprinted={sources?:unknown;latestResultDate?:string|null};
const sameBuild=(entry:IndexEntry&Fingerprinted,inHand:Fingerprinted)=>JSON.stringify(entry.sources??null)===JSON.stringify(inHand.sources??0)&&(entry.latestResultDate??null)===(inHand.latestResultDate??null);
const bundledFor=(entry:IndexEntry&Fingerprinted)=>entry.file==='thaileague-226.json'&&sameBuild(entry,bundledLeague as Fingerprinted);

// Hosted cold starts can drop a request: each file is tried three times before the load counts as failed (26 Oct —
// WingZab's Line Up once showed only the bundled league data: no cup XI, no last-5 marks, no data time).
const get=async<T,>(file:string):Promise<T>=>{
 for(let attempt=0;;attempt++){
  // Static copy first (CDN, public/data), then the data route (local servers, or a build without the copy).
  try{let res=await fetch(`/data/${encodeURIComponent(file)}`).catch(()=>null);
   if(!res?.ok||!(res.headers.get('content-type')??'').includes('json'))res=await fetch(`/api/public-data?file=${encodeURIComponent(file)}`);
   if(!res.ok)throw new Error(file);return await res.json() as T;}
  catch(error){if(attempt>=2)throw error;await new Promise(r=>setTimeout(r,700*(attempt+1)));}
 }
};

// One download per season per browser tab: moving between pages reuses it instead of fetching ~15 MB again.
const seasonCache=new Map<string,ReturnType<typeof fetchSeason>>();
export function loadSeason(seasonLabel:string,fresh=false){
 if(fresh)seasonCache.delete(seasonLabel);
 let p=seasonCache.get(seasonLabel);
 if(!p){p=fetchSeason(seasonLabel);seasonCache.set(seasonLabel,p);p.then(r=>{if(r.partial||!r.competitions.length)seasonCache.delete(seasonLabel)},()=>seasonCache.delete(seasonLabel));}
 return p;
}
// Pages that show nothing until the whole season is in (Home, the opposition report, match day) start the download as
// soon as this code runs in the browser, before React builds the page (11 Nov 2026, first open on a mid-range phone:
// the request otherwise went out ~0.6 s after the JavaScript arrived; the opposition report shows ~0.5 s sooner). Pages that open on
// the bundled Thai League 2 file (squad, calendar, league) keep starting it after they show: started early, the
// downloads compete with their first render (league table ~0.8 s later). The provider picks up the same download.
const WAITS_FOR_SEASON=new Set(['home','opposition','scores','seeking']); // scores: the Matches page (8 Dec 2026) lists every competition
if(typeof window!=='undefined'){try{
 if(window.location.pathname==='/matchday'||WAITS_FOR_SEASON.has(activeProductModule(window.location.href)))
  loadSeason(new URL(window.location.href).searchParams.get('season')??'2026/27').catch(()=>{});
}catch{/* the provider loads it */}}
// The whole season in one request (public launch, 23 Nov 2026: Vercel's plan counts requests, and a season was nine):
// public/data/season-<season>.json, written at build time by scripts/copy-public-data.mjs, holds the season's index
// entries and its competition and line-up files. Missing (a laptop server, an older build), the files load one by one.
type SeasonBundle={generatedAt?:string|null;datasets:IndexEntry[];files:Record<string,unknown>};
const seasonFile=(season:string)=>`season-${season.replace(/[^0-9]+/g,'-')}.json`;
async function getSeasonBundle(seasonLabel:string):Promise<SeasonBundle|null>{
 try{
  const res=await fetch(`/data/${seasonFile(seasonLabel)}`);
  if(!res.ok||!(res.headers.get('content-type')??'').includes('json'))return null;
  const b=await res.json() as SeasonBundle;
  return Array.isArray(b?.datasets)&&b.files&&typeof b.files==='object'?b:null;
 }catch{return null}
}
// All small crests in one file, fetched alongside the season (application/club-crests.ts; 23 Nov 2026). Missing or
// failed, crests load one by one as before.
let crestPackP:Promise<Record<string,string>|null>|null=null;
const loadCrestPack=()=>crestPackP??=(crestPackPending(),Promise.race([
 fetch('/assets/crest-pack.json').then(r=>r.ok&&(r.headers.get('content-type')??'').includes('json')?r.json() as Promise<Record<string,string>>:null).catch(()=>null),
 new Promise<null>(done=>setTimeout(()=>done(null),8000))]));
async function fetchSeason(seasonLabel:string){
 const packP=loadCrestPack();
 const bundle=await getSeasonBundle(seasonLabel);
 const index=bundle?{generatedAt:bundle.generatedAt??undefined,datasets:bundle.datasets}:await get<{generatedAt?:string;datasets:IndexEntry[]}>('index.json');
 const pick=<T,>(file:string):Promise<T>=>bundle&&file in bundle.files?Promise.resolve(bundle.files[file] as T):get<T>(file);
 // The U-21 league is kept apart: its clubs share senior clubs' names, so it never joins the senior pages' data
 // (application/youth-league.ts loads it for its own views).
 const entries=index.datasets.filter(d=>(d.seasonLabel===seasonLabel||(!d.seasonLabel&&seasonLabel==='2026/27'))&&d.kind!=='U21');
 // Competitions and line-ups download together (11 Nov 2026: line-ups used to wait for every competition file). A
 // line-up file that still fails leaves the rest usable; the notice says some data is missing.
 const lineupsP=Promise.allSettled(entries.filter(d=>d.lineupsFile).map(d=>bundledFor(d)&&d.lineupsFile==='thaileague-226-lineups.json'?Promise.resolve(bundledLeagueLineups as unknown as Record<string,unknown>):pick<Record<string,unknown>>(d.lineupsFile!)));
 const competitions=await Promise.all(entries.map(d=>bundledFor(d)?Promise.resolve(bundledLeague as unknown as PublicDataset):pick<PublicDataset>(d.file)));
 const settled=await lineupsP;
 const lineups=settled.map(r=>r.status==='fulfilled'?r.value:{});
 return {competitions,lineups,generatedAt:index.generatedAt??null,partial:settled.some(r=>r.status==='rejected'),crestPack:await packP};
}

/** keepPage: the page follows the season itself (useSyncExternalStore on dataVersion) and must not remount when it arrives:
 *  on /find-team the remount threw away what the person had already typed (26 Dec 2026). */
export function FootballDataProvider({children,keepPage=false}:{children:ReactNode;keepPage?:boolean}){
 const context=usePublicFootballContext();
 const season=context?.selection.season??'2026/27';
 const [version,setVersion]=useState(dataVersion());
 const [failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 const {t}=useI18n();
 useEffect(()=>{
  let live=true;
  setFailed(false);
  // Already loaded on an earlier page of this tab: nothing to fetch, nothing to remount.
  if(retry===0&&seasonData().seasonLabel===season&&seasonLoadState()==='loaded')return;
  loadSeason(season,retry>0).then(({competitions,lineups,generatedAt,partial,crestPack})=>{
   if(!live)return;
   // After hydration, before the pages remount with the season: small crests come from the pack from here on.
   setCrestPack(crestPack??null);
   if(!competitions.length){markSeasonLoadFailed();setFailed(true);setVersion(dataVersion());return;}
   const squads:SquadEntry[]=competitions.flatMap(d=>Object.values(d.squads).flat());
   setArchive(buildArchive(lineups,squads));
   setSeasonData({seasonLabel:season,competitions,lineups,generatedAt});
   setVersion(dataVersion());if(partial)setFailed(true);
  }).catch(()=>{/* keep the bundled Thai League 2 data */setCrestPack(null);if(live){markSeasonLoadFailed();setFailed(true);setVersion(dataVersion());}});
  return()=>{live=false;};
 },[season,retry]);
 return <><Fragment key={keepPage?0:version}>{children}</Fragment>
  {failed&&<div className="gm-load-failed" role="alert"><span>{t('Some official data did not load (cups, line-ups). Pages show Thai League 2 only.')}</span><button type="button" onClick={()=>setRetry(n=>n+1)}>{t('Try again')}</button></div>}</>;
}
