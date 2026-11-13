"use client";
/**
 * FM24-style side panel for the selected squad row: who the player is, this season in numbers, how he was
 * used in the latest matches and what he did last season. Official figures only; unknown shows "—".
 */
import {useState,type MouseEvent,type ReactNode} from 'react';
import {ArrowRight} from 'lucide-react';
import type {TeamPlayer} from '@/application/team-players';
import type {Involvement,RecentMatch} from '@/application/squad-involvement';
import {careerSections} from '@/application/player-career';
import {seasonData} from '@/application/football-store';
import {usePerson} from './player-career';
import {useI18n} from './i18n';
import {PlayerGoalVideos} from './goal-videos';
import {TeamLink,MatchLink,fixtureKeyOf} from './app-links';
import type {PositionReading} from '@/application/player-positions';
import type {PlayingTimeReading} from '@/application/playing-time';
import {PositionChip,PlayingTimeTag} from './position-chip';
import {Nation} from './flag';

const STATS=[['appearances','Apps'],['starts','Starts'],['minutes','Min'],['goals','Goals'],['assists','Ast'],['yellowCards','YC']] as const;

export function SquadSidePanel({player,club,age,share,recent,roles,roleLabels,onOpen,position=null,playingTime=null}:{player:TeamPlayer;club:string;age:number|null;share:number|null;
 position?:PositionReading|null;playingTime?:PlayingTimeReading|null;
 recent:RecentMatch[];roles:Involvement[];roleLabels:Record<Involvement,string>;onOpen:(e:MouseEvent<HTMLButtonElement>)=>void}){
 const {t,personName,teamName}=useI18n();
 const state=usePerson(player.personKey);
 const season=seasonData().seasonLabel;
 const earlier=state.person?careerSections(state.person,season,club).career.filter(c=>c.seasonLabel&&c.seasonLabel<season).sort((a,b)=>String(b.seasonLabel).localeCompare(String(a.seasonLabel))||String(a.team).localeCompare(String(b.team))).slice(0,2):[];
 const facts:[string,ReactNode][]=[[t('Age'),age!==null?String(age):'—'],[t('Country'),<Nation key="n" code={player.countryCode} name={t(player.country)}/>],[t('Height'),player.heightCm?`${player.heightCm} cm`:'—']];
 const [photoFailed,setPhotoFailed]=useState<string|null>(null);
 const photo=player.photo&&photoFailed!==player.photo?player.photo:null;
 const other=player.nameTh&&/[\u0E00-\u0E7F]/.test(player.nameTh)?(personName(player.name,player.nameTh)===player.name?player.nameTh:player.name):null;
 return <aside className="tp-side" aria-label={t('Selected player')}>
  <header>{photo?<span className="tp-side-photo" data-position={player.position}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setPhotoFailed(photo)}/><b>{player.shirtNumber??'—'}</b></span>:<span className="tp-side-no" data-position={player.position}>{player.shirtNumber??'—'}</span>}
   <div><h3>{personName(player.name,player.nameTh)}</h3><small>{other?<>{other} · </>:null}<PositionChip player={player} reading={position} full/> · <span className="tp-side-club"><TeamLink name={club}>{teamName(club)}</TeamLink></span></small></div></header>
  <div className="tp-side-body">
  <dl className="tp-side-facts">{facts.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  {playingTime&&<p className="tp-side-pt"><span>{t('Playing time')}</span><PlayingTimeTag reading={playingTime}/></p>}
  <section className="tp-side-season"><h4>{t('This season')}</h4>
   <dl className="tp-side-stats">{STATS.map(([k,label])=><div key={k}><dt>{t(label)}</dt><dd>{player.stats[k]??'—'}</dd></div>)}</dl>
  </section>
  {recent.length>0&&<section><h4>{t('Last {n} matches',{n:recent.length})}</h4>
   <ol className="tp-side-recent">{[...recent].reverse().map((m,i)=>{const r=roles[recent.length-1-i];const res=m.goalsFor>m.goalsAgainst?'W':m.goalsFor<m.goalsAgainst?'L':'D';
    return <li key={m.id} title={`${teamName(m.opponent)} · ${t(m.venue==='home'?'Home':'Away')} · ${t(roleLabels[r])}`}><i data-role={r} aria-hidden/><span><strong><TeamLink name={m.opponent}>{teamName(m.opponent)}</TeamLink></strong><small>{t(m.venue==='home'?'Home':'Away')} · {t(roleLabels[r])}</small></span><MatchLink fixtureKey={fixtureKeyOf(m.id)} className="tp-side-score" title={t('Match report')}><b data-result={res}>{m.goalsFor}–{m.goalsAgainst}</b></MatchLink></li>;})}</ol>
  </section>}
  <PlayerGoalVideos club={club} player={{providerPersonId:player.providerPersonId,name:player.name}}/>
  {earlier.length>0&&<section><h4>{t('Earlier seasons')}</h4>
   <ul className="tp-side-career">{earlier.map(c=><li key={`${c.seasonLabel}|${c.team}|${c.youth?'U21':''}`}><span><strong>{c.seasonLabel}</strong><small><TeamLink name={c.team} season={c.seasonLabel}>{teamName(c.team)}</TeamLink>{c.youth?' U-21':''}</small></span><span>{t('{n} apps',{n:c.stats.appearances??'—'})} · {c.stats.minutes??'—'}′ · {t('{n} goals',{n:c.stats.goals??'—'})}</span></li>)}</ul>
  </section>}
  </div>
  <button type="button" className="tp-side-open" onClick={onOpen}>{t('Open full profile')}<ArrowRight size={16} aria-hidden/></button>
 </aside>;
}
