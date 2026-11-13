// Cup round names come from the source in English capitals (and "(ตกค้าง)" for rearranged games); show them in the
// viewer's language.
import {tr} from './i18n';
const NAMES:Record<string,string>={'ROUND OF 64':'Round of 64','ROUND OF 32':'Round of 32','ROUND OF 16':'Round of 16','QUARTER-FINAL':'Quarter-final','QUARTER FINAL':'Quarter-final','SEMI-FINAL':'Semi-final','SEMI FINAL':'Semi-final','SEMI-FINALS':'Semi-final','SEMI FINALS':'Semi-final','FINAL':'Final',
 // Thai League 3 national stage (2025/26 data: "SEMI FINAL ROUND", "THIRD PLACE ROUND", "FINAL ROUND").
 'SEMI FINAL ROUND':'Semi-final','FINAL ROUND':'Final','THIRD PLACE ROUND':'Third-place match',
 'QUALIFICATION ROUND':'Qualification round','QUALIFIERS 1st ROUND':'Qualifiers, 1st round','QUALIFIERS 2nd ROUND':'Qualifiers, 2nd round','PLAY-OFF ROUND':'Play-off round'};
export function roundText(round:number|string|null|undefined):string{
 if(round===null||round===undefined)return '';
 if(typeof round==='number')return `${tr('MD')} ${round}`;
 const later=/\(ตกค้าง\)/.test(round),base=round.replace(/\s*\(ตกค้าง\)\s*/,'').trim();
 const md=/^(?:MD|MATCH\s*DAY)\s*(\d+)$/i.exec(base);
 const text=md?`${tr('MD')} ${md[1]}`:tr(NAMES[base]??NAMES[base.toUpperCase()]??base);
 return later?`${text} ${tr('(rearranged)')}`:text;
}
