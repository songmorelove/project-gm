// Shared stubs for the hand-rolled component harnesses.
import {readFileSync} from 'node:fs';
const fill=(t,v)=>v?t.replace(/\{(\w+)\}/g,(_,k)=>String(v[k])):t;
/** English pass-through for app/i18n.tsx. */
export const i18nStub={tr:fill,teamTr:n=>n,personTr:n=>n,displayLocale:()=>'en-GB',
  useI18n:()=>({locale:'en',t:fill,teamName:n=>n,personName:n=>n}),LanguageSwitch:()=>null,LocaleProvider:({children})=>children};
/** application/public-dataset with the published T2 file; matches and table may be replaced by a test fixture. */
export function publicDatasetStub({matches,table}={}){
  const ds=JSON.parse(readFileSync(new URL('../../data/public/thaileague-226.json',import.meta.url),'utf8'));
  const thaiLeague2={...ds,...(matches?{matches}:{})};
  const real=()=>ds.standings.filter(s=>s.team).map(s=>[s.rank,s.team,s.played,s.won,s.drawn,s.lost,s.goalsFor,s.goalsAgainst,s.goalDifference,s.points,s.form.join('')]);
  return {thaiLeague2,standingsTable:()=>table??real(),publicTeamByName:()=>null,publicSquad:()=>null};
}
