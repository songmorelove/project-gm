"use client";
/**
 * One team page, FM style (owner, 3 Nov 2026: "ทีมตรงข้ามก็คือทีม ที่เรากดตรงลีค" — chose one page): a club's
 * Overview, Fixtures & results, Squad and — for any club but your own — the Opposition report are tabs of the same
 * page. The first three live on League & Stats › team, the report on its own page; this bar ties them together.
 */
import type {ReactNode} from 'react';
import {usePublicFootballContext} from './public-football-context';
import {useLinkHref} from './app-links';
import {teamTarget} from '@/application/app-links';
import {ClubCrest} from './club-crest';
import {useI18n} from './i18n';
import './team-tabs.css';

export type TeamTab='overview'|'fixtures'|'squad'|'opposition';
/** Team page addresses per tab (Overview has no view parameter). */
export const teamTabTarget=(club:string,tab:TeamTab,via?:'opposition'|'competitions')=>{
 const viaParam=via?`&via=${via}`:'';
 return tab==='opposition'?`/?opponent=${encodeURIComponent(club)}${via==='competitions'?viaParam:''}#opposition`
  :teamTarget(club).replace('#competitions',`${tab==='overview'?'':`&view=${tab}`}${via==='opposition'?viaParam:''}#competitions`);
};
/** The menu section this team page belongs to: where it was opened from (Opponent, or League & Stats by default). */
const sectionOf=(page:'opposition'|'team')=>{if(typeof window==='undefined')return page==='opposition'?'opposition':'competitions';const via=new URLSearchParams(window.location.search).get('via');return via==='opposition'||via==='competitions'?via:page==='opposition'?'opposition':'competitions'};
export const TEAM_TAB_LABEL:Record<TeamTab,string>={overview:'Overview',fixtures:'Fixtures & results',squad:'Squad',opposition:'Opposition report'};

function TabLink({club,tab,active}:{club:string;tab:TeamTab;active:boolean}){
 const {t}=useI18n();
 const href=useLinkHref(teamTabTarget(club,tab,sectionOf('opposition')));
 return <a href={href} aria-current={active?'page':undefined}>{t(TEAM_TAB_LABEL[tab])}</a>;
}
/** A link to one tab of a team's page (e.g. "Explore their players" → Squad). */
export function TeamTabLink({club,tab,className,children}:{club:string;tab:TeamTab;className?:string;children:ReactNode}){
 const href=useLinkHref(teamTabTarget(club,tab,sectionOf('opposition')));
 return <a className={className} href={href}>{children}</a>;
}
/** The team's tabs on the Opposition report page (the team page has its own tab bar); `bare`: without the name. */
export function TeamTabs({club,active,bare=false}:{club:string;active:TeamTab;bare?:boolean}){
 const {teamName,t}=useI18n();
 const context=usePublicFootballContext();
 const own=context?.selection.club?.name??null;
 const tabs:TeamTab[]=own===club?['overview','fixtures','squad']:['overview','fixtures','squad','opposition'];
 return <nav className="gm-teamtabs" aria-label={t('Team page')}>
  {!bare&&<span className="gm-teamtabs-id"><ClubCrest name={club}/><strong>{teamName(club)}</strong></span>}
  {tabs.map(tab=><TabLink key={tab} club={club} tab={tab} active={tab===active}/>)}
 </nav>;
}
/** The Opposition report tab on the team page's own tab bar (any club but your own). */
export function OppositionTabLink({club}:{club:string}){
 const {t}=useI18n();
 const context=usePublicFootballContext();
 const href=useLinkHref(teamTabTarget(club,'opposition',sectionOf('team')));
 if((context?.selection.club?.name??null)===club)return null;
 return <a className="to-tab-link" href={href}>{t('Opposition report')}</a>;
}
