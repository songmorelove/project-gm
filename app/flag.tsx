/** A national flag from public/flags (country-flag-icons, MIT) beside the three-letter code, as squad screens in
 *  football games show it (13 Nov 2026, owner). Nothing is drawn when the official data has no nationality code. */
import {FLAG_CODES} from './flag-codes';
import {countryShort} from '@/application/team-players';
import './flag.css';

export function Flag({code,title}:{code:string|null|undefined;title?:string}){
 const c=code?.toUpperCase();
 if(!c||!FLAG_CODES.has(c))return null;
 // eslint-disable-next-line @next/next/no-img-element
 return <img className="gm-flag" src={`/flags/${c.toLowerCase()}.svg`} alt="" width={18} height={12} loading="lazy" decoding="async" title={title}/>;
}

/** Flag + ISO alpha-3 (🇧🇷 BRA); the plain name, or "—", when there is no code. */
export function Nation({code,name}:{code:string|null|undefined;name:string}){
 const short=countryShort(code);
 if(!short)return <>{name}</>;
 return <span className="gm-nation" title={name}><Flag code={code}/><span>{short}</span></span>;
}
