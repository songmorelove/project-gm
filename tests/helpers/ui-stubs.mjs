// Shared stubs for the hand-rolled component harnesses.
import {readFileSync} from 'node:fs';
const fill=(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t;
/** English pass-through for app/i18n.tsx. */
export const i18nStub={currentLocale:()=>'en',tr:fill,teamTr:n=>n,venueTr:v=>v??null,personTr:n=>n,callName:n=>String(n).split(' ')[0],displayLocale:()=>'en-GB',
  useI18n:()=>({locale:'en',t:fill,teamName:n=>n,personName:n=>n}),LanguageSwitch:()=>null,LocaleProvider:({children})=>children};
/** application/public-dataset with the published T2 file; matches and table may be replaced by a test fixture. */
export function publicDatasetStub({matches,table}={}){
  const ds=JSON.parse(readFileSync(new URL('../../data/public/thaileague-226.json',import.meta.url),'utf8'));
  const thaiLeague2={...ds,...(matches?{matches}:{})};
  const real=()=>ds.standings.filter(s=>s.team).map(s=>[s.rank,s.team,s.played,s.won,s.drawn,s.lost,s.goalsFor,s.goalsAgainst,s.goalDifference,s.points,s.form.join('')]);
  return {thaiLeague2,standingsTable:()=>table??real(),publicTeamByName:()=>null,publicSquad:()=>null};
}

/** application/football-store for harnesses: one Thai League 2 competition, optional fixture matches/table. */
export function footballStoreStub({matches,table,season='2026/27'}={}){
  const {thaiLeague2,standingsTable}=publicDatasetStub({matches,table});
  const d={...thaiLeague2,competition:{...(thaiLeague2.competition??{}),kind:'T2'}};
  const rows=()=>standingsTable();
  return {
    competitions:()=>[d],competitionById:id=>id===d.tournament?d:null,competitionKind:()=> 'T2',
    leagueOf:club=>rows().some(r=>r[1]===club)||d.teams.some(t=>t.name===club)?d:null,
    standingsGroups:()=>[{group:null,groupTh:null,rows:rows()}],
    seasonData:()=>({seasonLabel:season,competitions:[d],lineups:[]}),dataVersion:()=>0,onSeasonData:()=>()=>{},
    allMatches:()=>d.matches,clubNames:()=>[...new Set(d.matches.flatMap(m=>[m.home,m.away]))].sort(),
    teamThai:()=>null,squadOf:()=>null,teamsByName:()=>new Map(),competitionShort:()=>'Thai League 2',
  };
}
