"use client";
// Playing-time label for squad rows, the side panel and the player profile (13 Nov 2026).
import {PLAYING_TIME_LABEL,type PlayingTimeReading} from '@/application/playing-time';
import {useI18n} from './i18n';

/** The label with the numbers behind it in the tooltip. */
export function PlayingTimeTag({reading}:{reading:PlayingTimeReading|null}){
 const {t}=useI18n();
 if(!reading)return <span className="tp-pt-none" title={t('Not enough matches or official numbers yet')}>—</span>;
 const title=t('{label}: started {s} of the club’s {n} matches, {a} appearances, {m}′ = {p}% of the club’s minutes (official match reports).',{label:t(PLAYING_TIME_LABEL[reading.label]),s:reading.starts??'—',n:reading.matches,a:reading.appearances,m:reading.minutes??'—',p:reading.minutes===null?'—':Math.round(100*reading.minutes/(reading.matches*90))});
 return <span className="tp-pt-tag" data-pt={reading.label} title={title}>{t(PLAYING_TIME_LABEL[reading.label])}</span>;
}
