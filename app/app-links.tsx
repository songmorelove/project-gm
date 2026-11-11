"use client";
/**
 * Links used across the site (owner, 3 Nov 2026 — "ให้เหมือนเล่น FM"): a player's name opens the profile, a club its
 * team page, a score the match report, a competition its table. Real <a href> addresses, so they open in a new tab and
 * can be shared; the shell turns ordinary clicks into in-app navigations. When the target cannot be found in the
 * loaded data (a name not in the squad, a match not in this season) the text stays plain — never a broken link.
 */
import {Fragment,useMemo,type ReactNode} from 'react';
import {usePublicFootballContext} from './public-football-context';
import {withSeason,teamTarget,playerTarget,matchTarget,competitionTarget,coachTarget,squadRowFor} from '@/application/app-links';
import {coachDisplay} from '@/application/coaches';
import {getTeamPlayers,type TeamPlayer} from '@/application/team-players';
import {dataVersion,seasonData,teamsByName} from '@/application/football-store';
import {publicClubs,publicSeasons} from '@/application/public-football-context';
import {seasonGames} from './use-fixture-catalog';
import {teamTr} from './i18n';
import './app-links.css';

const cx=(...names:(string|false|null|undefined)[])=>names.filter(Boolean).join(' ');
/** A same-site address that keeps the viewer's main club, and their season unless another is given. */
export function useLinkHref(target:string,season?:string|null){
 const context=usePublicFootballContext();
 return withSeason(context?.href(target)??target,season);
}
/** Only seasons the site has data for can be linked to. */
const linkableSeason=(season:string|null|undefined)=>Boolean(season&&publicSeasons.some(s=>s.label===season&&s.available));
const upper=(n:string)=>n.toUpperCase().replace(/\s+/g,' ').trim();
/** A club the team page can show: in the loaded season's data, or (another season) in that season's club list. */
export function knownClub(name:string,season?:string|null){
 if(!season||season===seasonData().seasonLabel)return teamsByName().has(name);
 return linkableSeason(season)&&publicClubs.some(c=>upper(c.name)===upper(name)&&Boolean(c.seasons?.[season]));
}

/** A club name that breaks only between words, its last two words kept together (11 Nov 2026, testers on phones:
 *  "เอฟซี" split as "เอฟ / ซี" — Thai line breaking cuts inside a word — or sat alone on a line). */
export function clubWords(text:string):ReactNode{
 const w=text.split(' ').filter(Boolean);
 if(w.length<2)return <span className="gm-words">{text}</span>;
 return <>{w.slice(0,-2).map((x,i)=><Fragment key={i}><span className="gm-words">{x}</span>{' '}</Fragment>)}<span className="gm-words">{w.slice(-2).join(' ')}</span></>;
}

export function TeamLink({name,season,className,title,tabIndex,ariaHidden,children}:{name:string;season?:string|null;className?:string;title?:string;
 /** A crest next to a linked name: clickable, but skipped by Tab and screen readers (the name is the link). */
 tabIndex?:number;ariaHidden?:boolean;children?:ReactNode}){
 const href=useLinkHref(teamTarget(name),season);
 const label=typeof children==='string'?clubWords(children):children??clubWords(teamTr(name));
 if(!knownClub(name,season))return <span className={className}>{label}</span>;
 return <a className={cx('gm-link','gm-team-link',className)} href={href} title={title} tabIndex={tabIndex} aria-hidden={ariaHidden||undefined}>{label}</a>;
}

// Squads of the loaded season, by club (rebuilt when the season's data changes).
let squads:{version:number;byClub:Map<string,TeamPlayer[]|null>}={version:-1,byClub:new Map()};
export function squadFor(club:string):TeamPlayer[]|null{
 if(squads.version!==dataVersion())squads={version:dataVersion(),byClub:new Map()};
 if(!squads.byClub.has(club))squads.byClub.set(club,getTeamPlayers(club));
 return squads.byClub.get(club)??null;
}
/** The squad row for a name on an official team sheet of this season, or null (stays plain text). */
export function sheetPlayer(club:string,name:string,number:number|null):TeamPlayer|null{
 return squadRowFor(squadFor(club),{name,number});
}

export function PlayerLink({club,player,className,title,children}:{club:string;player:Pick<TeamPlayer,'rowKey'>|null;className?:string;title?:string;children:ReactNode}){
 const href=useLinkHref(player?playerTarget(club,player.rowKey):'/');
 if(!player)return <span className={className}>{children}</span>;
 return <a className={cx('gm-link','gm-player-link',className)} href={href} title={title} data-player-club={club} data-player-key={player.rowKey}>{children}</a>;
}
/** A name as printed on an official team sheet: linked when it is one player of that club's squad this season. */
export function SheetPlayerLink({club,name,number,className,children}:{club:string;name:string;number:number|null;className?:string;children:ReactNode}){
 const player=useMemo(()=>sheetPlayer(club,name,number),[club,name,number]);
 return <PlayerLink club={club} player={player} className={className}>{children}</PlayerLink>;
}

/** The fixture key of a match of the loaded season, by the official match id. */
export function fixtureKeyOf(providerMatchId:number|string|null|undefined):string|null{
 if(providerMatchId===null||providerMatchId===undefined)return null;
 const id=Number(providerMatchId);
 return seasonGames().find(g=>(g as {providerMatchId?:number}).providerMatchId===id)?.fixtureKey??null;
}
export function MatchLink({fixtureKey,className,title,children}:{fixtureKey:string|null;className?:string;title?:string;children:ReactNode}){
 const href=useLinkHref(fixtureKey?matchTarget(fixtureKey):'/');
 if(!fixtureKey)return <span className={className}>{children}</span>;
 return <a className={cx('gm-link','gm-match-link',className)} href={href} title={title}>{children}</a>;
}

export function CompetitionLink({tournament,zone,className,children}:{tournament:number|null|undefined;zone?:string|null;className?:string;children:ReactNode}){
 const known=tournament!==null&&tournament!==undefined&&seasonData().competitions.some(d=>d.tournament===tournament);
 const href=useLinkHref(known?competitionTarget(tournament!,zone):'/');
 if(!known)return <span className={className}>{children}</span>;
 return <a className={cx('gm-link','gm-competition-link',className)} href={href}>{children}</a>;
}

/** A head coach's page (names as printed on the official starting lists). */
export function CoachLink({name,className,children}:{name:string;className?:string;children?:ReactNode}){
 const href=useLinkHref(coachTarget(name));
 return <a className={cx('gm-link','gm-coach-link',className)} href={href}>{children??coachDisplay(name)}</a>;
}
