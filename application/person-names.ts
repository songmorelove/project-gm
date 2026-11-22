/**
 * How names from the official data are shown (moved from app/i18n.tsx on 22 Nov 2026 so the server can draw the shared
 * dream-team picture with the same names the pages show). Display only — never a lookup key.
 */
/** Club names written in capitals in the official data ("SURIN CITY", "PT SATUN FC") are shown in the same case as
 *  the rest ("Surin City", "PT Satun FC"); short initialisms stay in capitals. Display only — never a lookup key. */
const WORDS=new Set(['THE','OF','AND','ET','HI']),INITIALISMS=new Set(['PBRU','RBAC']);
export function clubCase(name:string){
 if(!name||/[a-z]/.test(name)||!/[A-Z]{3,}/.test(name))return name;
 return name.replace(/\s+/g,' ').split(/( |-)/).map((w,i)=>{
  if(!/^[A-Z]+$/.test(w))return w;
  if(INITIALISMS.has(w)||(w.length<=3&&!WORDS.has(w)))return w; // FC, PT, CC, PJ, PSU, TSC…
  if(i>0&&(w==='OF'||w==='AND'))return w.toLowerCase();
  return w[0]+w.slice(1).toLowerCase();
 }).join('');
}
/** Some official line-ups write player names in capitals ("STRELI MAMBA"); shown in normal case. Display only. */
// Also: names written all in lower case ("thanadon ammat") get capitals, and runs of spaces collapse (QC 30 Oct).
// 13 Nov 2026 (tester): a title in front ("Mr.anuphab Bunla") is dropped, and a word left in lower case beside
// capitalised ones ("Kiattipon phuymart") gets its capital; particles stay small ("da Silva").
const casePerson=(name:string)=>{if(!name)return name;let n=name.replace(/\s+/g,' ').trim().replace(/^(mr|mrs|ms|miss)(\.\s*|\s+)(?=\S)/i,'');
 if(/[A-Z]{3,}/.test(n))n=n.replace(/\b[A-Z]{3,}\b/g,w=>w[0]+w.slice(1).toLowerCase());
 if(/[a-z]/.test(n)&&!/[A-Z]/.test(n))n=n.replace(/(^|[\s'-])([a-z])/g,(_,a,c)=>a+c.toUpperCase());
 n=n.replace(/(^|[\s-])([a-z])([a-z]*)(?=$|[\s-])/g,(m,a:string,c:string,rest:string)=>PARTICLE.test(c+rest)?m:a+c.toUpperCase()+rest);
 return n};
// Foreign (Latin-script) names of three or more words are shown as the first two names (27 Oct, owner): 'Samuel Gomes Da
// Mata' → 'Samuel Gomes'. A particle in second place keeps the name after it ('Joao da Silva …' → 'Joao da Silva').
const PARTICLE=/^(da|de|do|dos|das|del|della|di|du|van|von|der|den|le|la|el|al|bin|e|y)$/i;
export const shortPersonName=(name:string)=>{const w=name.trim().split(/\s+/);if(w.length<3||/[\u0E00-\u0E7F]/.test(name))return name;
 return PARTICLE.test(w[1])?w.slice(0,3).join(' '):w.slice(0,2).join(' ');};
export const personCase=(name:string)=>shortPersonName(casePerson(name));
/** The full official name, for profile headings and search. */
export const personFull=(name:string)=>cleanName(casePerson(name));
/** The name a player is called by: first name (Thai usage); a short particle keeps the next word ("De Araujo", not "De"). */
export const callName=(full:string)=>{const w=full.trim().split(/\s+/);return w.length>1&&w[0].length<=3&&!/^[\u0E00-\u0E7F]/.test(w[0])?`${w[0]} ${w[1]}`:w[0]??''};
/** QC 4 Nov: a few official names arrive broken (a dotted circle and a control character, or a stray Thai tone mark in
 *  front); those characters are dropped, and a name with nothing left reads "—" (unknown). 11 Nov 2026 (testers: "some
 *  names have odd vowels"): the same for a stray mark at the start of any word, a mark typed twice ("ชืื่น"), and a
 *  second vowel stacked on one letter ("เชื้ิอ" — Thai writing never puts two vowels above one letter; the first is
 *  kept); repeated spaces read as one. */
const MARK='\u0E31\u0E34-\u0E3A\u0E47-\u0E4E',ABOVE='\u0E31\u0E34-\u0E37\u0E47';
const LEADING_MARKS=new RegExp(`(^|\\s)[${MARK}]+`,'g'),DOUBLED=new RegExp(`([${MARK}])\\1+`,'g'),STACKED=new RegExp(`([${ABOVE}])([\u0E48-\u0E4C]*)[${ABOVE}]+`,'g');
export const cleanName=(s:string)=>s.replace(/[\u0000-\u001F\u007F-\u009F\u25CC]/g,'').replace(/\s+/g,' ').trim()
 .replace(LEADING_MARKS,'$1').replace(DOUBLED,'$1').replace(STACKED,'$1$2').trim()||'—';
