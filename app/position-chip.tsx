"use client";
// Detailed position and playing time tags for squad rows, the side panel and the player profile (13 Nov 2026).
import type {TeamPlayer} from '@/application/team-players';
import {positionCounts,type PositionReading} from '@/application/player-positions';
import {PLAYING_TIME_LABEL,type PlayingTimeReading} from '@/application/playing-time';
import {positionGroup} from '@/application/formation-slots';
import {useI18n} from './i18n';
/** Main position read from the line-up graphics (ST, LW, CM…) with the others he was drawn in; the official sheet
 *  position (GK/DF/MF/FW) when no read graphic shows him in a starting XI. */
export function PositionChip({player,reading,full=false}:{player:Pick<TeamPlayer,'position'>;reading:PositionReading|null;full?:boolean}){
 const {t}=useI18n();
 const title=reading?t('Position on the line-up graphics of the official highlights: {counts} ({n} starts read). Listed on the official sheet as {pos}.',{counts:positionCounts(reading),n:reading.read,pos:player.position})
  :t('Listed position on the official team sheet. No line-up graphic read so far shows him in a starting XI.');
 return <span className="tp-pos-detail" title={title}><span className="tp-position" data-position={reading?positionGroup(reading.main):player.position} data-read={reading?'':undefined}>{reading?.main??player.position}</span>
  {reading&&reading.others.length>0&&<small className="tp-pos-more">{(full?reading.others:reading.others.slice(0,1)).join(' · ')}</small>}</span>;
}
/** FM-style playing-time label with the numbers behind it. */
export function PlayingTimeTag({reading}:{reading:PlayingTimeReading|null}){
 const {t}=useI18n();
 if(!reading)return <span className="tp-pt-none" title={t('Not enough matches or official numbers yet')}>—</span>;
 const title=t('{label}: started {s} of the club’s {n} matches, {a} appearances, {m}′ (official match reports).',{label:t(PLAYING_TIME_LABEL[reading.label]),s:reading.starts,n:reading.matches,a:reading.appearances,m:reading.minutes??'—'});
 return <span className="tp-pt-tag" data-pt={reading.label} title={title}>{t(PLAYING_TIME_LABEL[reading.label])}</span>;
}
