/**
 * The dream-team picture (owner, 22 Nov 2026: "มีปุ่มแชร์สร้างรูปให้เค้าไปแชร์ต่อแล้วเรียกคนมาใช้เว็บ"): one drawing, as SVG, in
 * three sizes — a feed post (1080×1350), a story (1080×1920) and the link preview Facebook, LINE and X show when the
 * team's link is pasted (1200×630). The server turns it into a PNG (app/dream-team/og/route.ts). Shirts in the fan's
 * colour with official shirt numbers, names and clubs from the official season data, the captain's armband, plain sums
 * (average age, Thai / foreign, league goals, clubs) and the address where anyone can build their own. No official
 * photos or crests (they are not cleared for redistribution). Pure functions only.
 * 28 Nov 2026: Thailand mode's squad of 23 — the twelve substitutes under the pitch on the post and the story.
 */
import {ANUPHAN_WIDTHS} from './anuphan-widths';
import {FORMATION_NAMES,benchOf,keeperKit,kitOf,placesOf,type DreamTeam,type Kit,type Role} from './dream-team';
import {callName,cleanName,clubCase,personCase} from './person-names';

export type PictureSize='og'|'post'|'story';
export const PICTURE_SIZES:Record<PictureSize,{w:number;h:number}>={og:{w:1200,h:630},post:{w:1080,h:1350},story:{w:1080,h:1920}};
export const isPictureSize=(v:unknown):v is PictureSize=>v==='og'||v==='post'||v==='story';
export type PictureLang='th'|'en';

// ---- text: widths from the font itself, so long names shrink or end in "…" instead of running into a neighbour ----
const tables=new Map<number,Map<number,number>>();
function widths(weight:500|700){
 let t=tables.get(weight);
 if(!t){t=new Map();for(const pair of ANUPHAN_WIDTHS[weight].split(' ')){const [cp,w]=pair.split(':');t.set(parseInt(cp,16),Number(w))}tables.set(weight,t)}
 return t;
}
/** Only characters the font has (an emoji in a team name would print as an empty box); runs of spaces read as one. */
export function drawable(text:string):string{
 const t=widths(700);
 return [...text.normalize('NFC')].filter(ch=>/\s/.test(ch)||t.has(ch.codePointAt(0)!)).join('').replace(/\s+/g,' ').trim();
}
export function textWidth(text:string,size:number,weight:500|700):number{
 const t=widths(weight);let w=0;for(const ch of text)w+=t.get(ch.codePointAt(0)!)??(/\s/.test(ch)?250:600);return w*size/1000;
}
/** Shrink down to a smallest size, then cut with "…" (never inside a Thai mark cluster). */
export function fitText(text:string,max:number,size:number,min:number,weight:500|700):{text:string;size:number}{
 let s=size;while(s>min&&textWidth(text,s,weight)>max)s-=1;
 if(textWidth(text,s,weight)<=max)return {text,size:s};
 const chars=[...text];
 while(chars.length>1&&textWidth(chars.join('')+'…',s,weight)>max){chars.pop();while(chars.length>1&&/[ัิ-ฺ็-๎]/.test(chars[chars.length-1]))chars.pop()}
 return {text:chars.join('').trimEnd()+'…',size:s};
}
const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
/** The renderer shapes Thai, but SARA AM must arrive as NIKHAHIT + SARA AA, with a tone mark between them. */
export const forRender=(s:string)=>s.replace(/([่-๋]?)ำ/g,'ํ$1า');
export const svgText=(x:number,y:number,text:string,size:number,weight:500|700,fill:string,anchor:'start'|'middle'|'end'='start',extra='')=>
 `<text x="${r(x)}" y="${r(y)}" font-family="Anuphan" font-size="${r(size)}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${extra}>${esc(forRender(text))}</text>`;
const r=(n:number)=>Math.round(n*10)/10;

// ---- the people: official season squads, one row per person (the league row with the most minutes, as on the page) ----
type RawPlayer={providerPersonId:number|null;teamId:number;shirtNumber:number|null;name:string;nameTh:string|null;position:string|null;
 nationality:string|null;nationalityCode?:string|null;dateOfBirth:string|null;stats:{minutes?:number|null;goals?:number|null}};
export type RawDataset={tournament:number;kind:string;teams:{id:number;name:string;nameTh?:string|null}[];squads:Record<string,RawPlayer[]>};
export type PicturePerson={id:string;name:string;nameTh:string|null;number:number|null;role:string;club:string;clubTh:string|null;
 league:string;minutes:number|null;goals:number|null;dateOfBirth:string|null;thai:boolean};
/** The id a player keeps in links: the official person id (as on the page, app/dream-team-page.tsx). */
export const personId=(p:Pick<RawPlayer,'providerPersonId'|'teamId'|'shirtNumber'|'name'>)=>p.providerPersonId!==null&&p.providerPersonId!==undefined?String(p.providerPersonId)
 :`tl-lineup-${p.teamId}-${p.shirtNumber}-${p.name.replace(/\W+/g,'-')}`.replace(/[^A-Za-z0-9_-]/g,'').slice(0,60);
export function peopleOf(datasets:readonly RawDataset[]):Map<string,PicturePerson>{
 const out=new Map<string,PicturePerson>();
 for(const d of datasets){
  if(!['T1','T2','T3'].includes(d.kind))continue;
  for(const team of d.teams)for(const p of d.squads[String(team.id)]??[]){
   const id=personId(p),old=out.get(id),minutes=p.stats?.minutes??null;
   if(old&&(old.minutes??0)>=(minutes??0))continue;
   out.set(id,{id,name:p.name,nameTh:p.nameTh,number:p.shirtNumber,role:p.position??'',club:team.name,clubTh:team.nameTh??null,league:d.kind,
    minutes,goals:p.stats?.goals??null,dateOfBirth:p.dateOfBirth,thai:p.nationalityCode==='TH'||p.nationalityCode==='THA'||p.nationality==='Thailand'});
  }
 }
 return out;
}
const thaiScript=(s:string|null|undefined)=>!!s&&/[฀-๿]/.test(s);
export const personLabel=(p:PicturePerson,lang:PictureLang)=>cleanName(lang==='th'&&thaiScript(p.nameTh)?p.nameTh!:personCase(p.name));
export const clubLabel=(p:PicturePerson,lang:PictureLang)=>lang==='th'&&thaiScript(p.clubTh)?cleanName(p.clubTh!):clubCase(p.club);
/** Age on a day (as the pages count it: under 13 is a data slip and reads unknown). */
export function ageOn(dateOfBirth:string|null,day:string):number|null{
 if(!dateOfBirth)return null;const [y,m,d]=dateOfBirth.split('-').map(Number),[Y,M,D]=day.split('-').map(Number);
 const age=Y-y-((M<m||(M===m&&D<d))?1:0);return Number.isFinite(age)&&age>=13?age:null;
}

// ---- words ----
const WORDS={
 th:{brand:'PROJECT GM · ทีมในฝัน',mine:'ทีมในฝันของฉัน',build:'สร้างทีมในฝันไทยลีก',buildLine:'เลือก 11 คนจากนักเตะไทยลีก 1–3 แล้วแชร์ให้เพื่อน',
  by:'โดย {by}',season:'ไทยลีก {season}',bench:'ตัวสำรอง',age:'อายุเฉลี่ย',years:'{n} ปี',thai:'ไทย / ต่างชาติ',goals:'ประตูในลีก',clubs:'มาจาก',clubsN:'{n} สโมสร',
  points:['เลือกได้ {n} แผนการเล่น','นักเตะไทยลีก 1–3 ฤดูกาล {season}','ได้รูปทีมไว้แชร์ทันที'],
  cta:'จัดทีมในฝันของคุณได้ที่',footer:'ข้อมูลทางการไทยลีก 1–3 ฤดูกาล {season} · Project GM โดย WingZab · ไม่ใช่เว็บไซต์ทางการ'},
 en:{brand:'PROJECT GM · DREAM TEAM',mine:'My dream team',build:'Build your Thai League dream team',buildLine:'Pick eleven from Thai League 1–3 and share it',
  by:'by {by}',season:'Thai League {season}',bench:'Substitutes',age:'Average age',years:'{n}',thai:'Thai / foreign',goals:'League goals',clubs:'From',clubsN:'{n} clubs',
  points:['{n} formations to choose from','Thai League 1–3 players, season {season}','A picture of your team to share'],
  cta:'Build your own at',footer:'Official Thai League 1–3 data, season {season} · Project GM by WingZab · not an official site'},
};
/** Thailand mode (28 Nov 2026): the national team's words; what is not here is as above. */
const WORDS_TH_MODE={
 th:{brand:'PROJECT GM · ทีมชาติไทยในฝัน',mine:'ทีมชาติไทยในฝันของฉัน',build:'สร้างทีมชาติไทยในฝัน',buildLine:'จัดเต็มชุด 23 คนจากนักเตะไทยทุกคน แล้วแชร์ให้เพื่อน',
  season:'นักเตะไทย · ไทยลีก {season} และต่างแดน',thai:'ติดทีมชาติชุดล่าสุด',goals:'ประตูในไทยลีก',
  points:['เลือกได้ {n} แผนการเล่น','นักเตะไทยในไทยลีก 1–3 และต่างแดน','ได้รูปทีมไว้แชร์ทันที'],
  footer:'ข้อมูลทางการไทยลีก 1–3 ฤดูกาล {season} และรายชื่อทีมชาติไทยชุดล่าสุด · Project GM โดย WingZab · ไม่ใช่เว็บไซต์ทางการ'},
 en:{brand:'PROJECT GM · THAILAND DREAM TEAM',mine:'My Thailand dream team',build:'Build your Thailand dream team',buildLine:'Pick a squad of 23 Thai players and share it',
  season:'Thai players · Thai League {season} and abroad',thai:'In the latest squad',goals:'Thai League goals',
  points:['{n} formations to choose from','Thai players in Thai League 1–3 and abroad','A picture of your team to share'],
  footer:'Official Thai League 1–3 data, season {season}, and the latest Thailand squad · Project GM by WingZab · not an official site'},
};
const fill=(s:string,v:Record<string,string|number>)=>s.replace(/\{(\w+)\}/g,(_,k)=>String(v[k]??''));

export type PictureSlot={x:number;y:number;role:Role;number:number|null;name:string|null;club:string|null;captain:boolean;
 /** Dragged by the fan (drawn where he put it); the goalkeeper in his own place is drawn on his goal line. */ moved:boolean};
export type PictureModel={size:PictureSize;kit:Kit;keeper:Kit;brand:string;formation:string;title:string;byline:string;
 facts:{label:string;value:string}[];points:string[];cta:string;url:string;footer:string;slots:PictureSlot[];empty:boolean;
 /** Thailand mode: the substitutes chosen (in their order on the bench) and the heading over them. */ bench:{role:string;name:string}[];benchTitle:string};

/** Everything the picture says, from the team in the link and the official data. Players not found are left empty. */
export function pictureModel(team:DreamTeam,people:ReadonlyMap<string,PicturePerson>,o:{size:PictureSize;lang:PictureLang;host:string;season:string;today:string;
 /** Thailand mode: the ids of the latest national squad. */ squad?:ReadonlySet<string>}):PictureModel{
 const th=team.mode==='th';
 const w={...WORDS[o.lang],...(th?WORDS_TH_MODE[o.lang]:{})};
 const chosen=team.picks.map(id=>id?people.get(id)??null:null);
 const subs=benchOf(team).map(id=>id?people.get(id)??null:null).filter((p):p is PicturePerson=>!!p);
 // The numbers count the whole squad in Thailand mode (the eleven and the substitutes).
 const found=[...chosen,...subs].filter((p):p is PicturePerson=>!!p);
 const slots=placesOf(team).map((s,i)=>{const p=chosen[i];
  return {x:s.x,y:s.y,role:s.role,number:p?.number??null,name:p?(o.size==='og'?callName(personLabel(p,o.lang)):personLabel(p,o.lang)):null,
   club:p?clubLabel(p,o.lang):null,captain:!!p&&team.captain===p.id,moved:!!team.spots[i]}});
 const ages=found.map(p=>ageOn(p.dateOfBirth,o.today)).filter((a):a is number=>a!==null);
 const thai=found.filter(p=>p.thai).length;
 const facts=found.length?[
  {label:w.age,value:ages.length?fill(w.years,{n:(Math.round(ages.reduce((a,b)=>a+b,0)/ages.length*10)/10).toFixed(1)}):'—'},
  {label:w.thai,value:th?`${found.filter(p=>o.squad?.has(p.id)).length} / ${found.length}`:`${thai} / ${found.length-thai}`},
  {label:w.goals,value:String(found.reduce((s,p)=>s+(p.goals??0),0))},
  {label:w.clubs,value:fill(w.clubsN,{n:new Set(found.map(p=>p.club)).size})},
 ]:[];
 const by=drawable(team.by);
 const kit=kitOf(team.kit);
 return {size:o.size,kit,keeper:keeperKit(kit),brand:w.brand,formation:team.formation,
  title:drawable(team.name)||(found.length?w.mine:w.build),
  byline:found.length?[by?fill(w.by,{by}):'',fill(w.season,{season:o.season})].filter(Boolean).join(' · '):w.buildLine,
  facts,points:w.points.map(x=>fill(x,{n:FORMATION_NAMES.length,season:o.season})),cta:w.cta,url:`${o.host.replace(/^www\./,'')}/dream-team`,footer:fill(w.footer,{season:o.season}),slots,empty:!found.length,
  bench:subs.map(p=>({role:p.role,name:personLabel(p,o.lang)})),benchTitle:w.bench};
}

// ---- drawing ----
const SHIRT='M-20,-42 L-33,-37 L-49,-21 L-37,-5 L-27,-11 L-27,39 Q-27,44 -22,44 L22,44 Q27,44 27,39 L27,-11 L37,-5 L49,-21 L33,-37 L20,-42 Q11,-30 0,-30 Q-11,-30 -20,-42 Z';
function pitch(x:number,y:number,w:number,h:number){
 const m=Math.round(w*0.035),L='rgba(255,255,255,0.42)',ix=x+m,iy=y+m,iw=w-2*m,ih=h-2*m;
 const bands=Array.from({length:10},(_,i)=>`<rect x="${x}" y="${r(y+i*h/10)}" width="${w}" height="${r(h/10+0.5)}" fill="${i%2?'#1B6A47':'#1F754F'}"/>`).join('');
 const box=(bw:number,bh:number,top:boolean)=>`<rect x="${r(x+w/2-bw/2)}" y="${r(top?iy:iy+ih-bh)}" width="${r(bw)}" height="${r(bh)}" fill="none" stroke="${L}" stroke-width="3"/>`;
 return `<clipPath id="pc"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26"/></clipPath><g clip-path="url(#pc)">${bands}
<rect x="${ix}" y="${iy}" width="${iw}" height="${ih}" fill="none" stroke="${L}" stroke-width="3"/>
<line x1="${ix}" y1="${r(y+h/2)}" x2="${ix+iw}" y2="${r(y+h/2)}" stroke="${L}" stroke-width="3"/>
<circle cx="${r(x+w/2)}" cy="${r(y+h/2)}" r="${r(w*0.12)}" fill="none" stroke="${L}" stroke-width="3"/><circle cx="${r(x+w/2)}" cy="${r(y+h/2)}" r="5" fill="${L}"/>
${box(iw*0.58,ih*0.15,true)}${box(iw*0.27,ih*0.055,true)}${box(iw*0.58,ih*0.15,false)}${box(iw*0.27,ih*0.055,false)}</g>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>`;
}
const LABEL_GAP=50,LABEL_H=48,ONE_LINE_H=34;
function shirt(p:PictureSlot,cx:number,cy:number,s:number,kit:Kit){
 if(!p.name)return `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(30*s)}" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.7)" stroke-width="3" stroke-dasharray="8 7"/>`+
  svgText(cx,cy+7*s,p.role,20*s,700,'rgba(255,255,255,0.85)','middle');
 return `<ellipse cx="${r(cx)}" cy="${r(cy+46*s)}" rx="${r(36*s)}" ry="${r(7*s)}" fill="rgba(0,0,0,0.28)"/>
<g transform="translate(${r(cx)} ${r(cy)}) scale(${s})"><path d="${SHIRT}" fill="${kit.shirt}" stroke="${kit.trim}" stroke-width="3" stroke-linejoin="round"/>
<path d="M-20,-42 Q0,-18 20,-42" fill="none" stroke="${kit.trim}" stroke-width="5"/><path d="M-49,-21 L-37,-5 M49,-21 L37,-5" stroke="${kit.trim}" stroke-width="6"/></g>`+
  svgText(cx,cy+16*s,p.number!==null?String(p.number):p.role,(p.number!==null&&p.number>=100?26:34)*s,700,kit.text,'middle')+
  (p.captain?`<circle cx="${r(cx+31*s)}" cy="${r(cy-30*s)}" r="${r(14*s)}" fill="#FACC15" stroke="#0B1424" stroke-width="2.5"/>`+svgText(cx+31*s,cy-24*s,'C',17*s,700,'#0B1424','middle'):'');
}
function label(p:PictureSlot,cx:number,cy:number,s:number,oneLine:boolean){
 if(!p.name)return '';
 const maxW=176*s,name=fitText(p.name,maxW,23*s,16*s,700),club=!oneLine&&p.club?fitText(p.club,maxW,16*s,12*s,500):null;
 const bw=Math.max(textWidth(name.text,name.size,700),club?textWidth(club.text,club.size,500):0)+22*s,bh=(club?LABEL_H:ONE_LINE_H)*s,top=cy+LABEL_GAP*s;
 return `<rect x="${r(cx-bw/2)}" y="${r(top)}" width="${r(bw)}" height="${r(bh)}" rx="${r(10*s)}" fill="#08111F" fill-opacity="0.84"/>`+
  svgText(cx,top+(club?22:23)*s,name.text,name.size,700,'#FFFFFF','middle')+(club?svgText(cx,top+41*s,club.text,club.size,500,'#B8C6DA','middle'):'');
}
function players(m:PictureModel,px:number,py:number,pw:number,ph:number,s:number,oneLine:boolean){
 // Pulled in from the touchlines and down from the far goal, so every label stays on the pitch; the goalkeeper in his
 // own place stands on his goal line, clear of the defenders' names.
 const keeperAt=(ph-pw*0.035-(LABEL_GAP+(oneLine?ONE_LINE_H:LABEL_H))*s-8)/ph;
 const at=(p:PictureSlot,i:number)=>({cx:px+pw*(0.07+0.86*p.x/100),cy:py+ph*(i===0&&p.role==='GK'&&!p.moved?keeperAt:Math.min(keeperAt,0.05+0.8*p.y/100))});
 // Shirts first, then every name on top (from the far goal down), so no name is ever hidden under a shirt.
 const placed=m.slots.map((p,i)=>({p,i,...at(p,i)})).sort((a,b)=>a.cy-b.cy);
 return placed.map(({p,i,cx,cy})=>shirt(p,cx,cy,s,i===0?m.keeper:m.kit)).join('\n')+placed.map(({p,cx,cy})=>label(p,cx,cy,s,oneLine)).join('\n');
}
function facts(m:PictureModel,x:number,y:number,w:number,cols:number,tileH:number,gap:number){
 const tw=(w-gap*(cols-1))/cols;
 return m.facts.map((f,i)=>{const cx=x+(i%cols)*(tw+gap),cy=y+Math.floor(i/cols)*(tileH+gap);
  const label=fitText(f.label,tw-36,20,15,500),value=fitText(f.value,tw-36,36,22,700);
  return `<rect x="${r(cx)}" y="${r(cy)}" width="${r(tw)}" height="${tileH}" rx="16" fill="#15243C" stroke="#243A5C" stroke-width="1.5"/>`+
   svgText(cx+18,cy+tileH*0.38,label.text,label.size,500,'#8FA3BF')+svgText(cx+18,cy+tileH*0.8,value.text,value.size,700,'#FFFFFF')}).join('');
}
const ROLE_TAG:Record<string,string>={GK:'#86D9AE',DF:'#F2C66D',MF:'#9DBCE6',FW:'#F2A1B6'};
/** The substitutes: a heading, then tiles with the position and the name, `cols` to a row. */
function benchTiles(m:PictureModel,x:number,y:number,w:number,cols:number,rowH:number,gap:number){
 const tw=(w-gap*(cols-1))/cols,top=y+40;
 return svgText(x,y+24,`${m.benchTitle} · ${m.bench.length}`,24,700,'#A9BAD1')+m.bench.map((p,i)=>{const cx=x+(i%cols)*(tw+gap),cy=top+Math.floor(i/cols)*(rowH+gap);
  const name=fitText(p.name,tw-82,21,14,700);
  return `<rect x="${r(cx)}" y="${r(cy)}" width="${r(tw)}" height="${rowH}" rx="12" fill="#15243C" stroke="#243A5C" stroke-width="1.5"/>`+
   `<rect x="${r(cx+10)}" y="${r(cy+(rowH-28)/2)}" width="52" height="28" rx="7" fill="${ROLE_TAG[p.role]??'#CBD5E1'}"/>`+svgText(cx+36,cy+rowH/2+7,p.role||'—',16,700,'#0B1424','middle')+
   svgText(cx+74,cy+rowH/2+8,name.text,name.size,700,'#FFFFFF')}).join('');
}
const benchHeight=(n:number,cols:number,rowH:number,gap:number)=>n?40+Math.ceil(n/cols)*(rowH+gap)-gap:0;
function logo(x:number,y:number,size:number){
 return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r(size*0.24)}" fill="#FFFFFF"/>`+svgText(x+size/2,y+size*0.66,'GM',size*0.42,700,'#B5122F','middle');
}
function cta(m:PictureModel,x:number,y:number,w:number,h:number){
 const lead=fitText(m.cta,w-h-40,22,16,500),url=fitText(m.url,w-h-40,34,16,700);
 return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="url(#cta)"/>`+svgText(x+26,y+h*0.42,lead.text,lead.size,500,'#FFE1E6')+
  svgText(x+26,y+h*0.8,url.text,url.size,700,'#FFFFFF')+logo(x+w-h+12,y+12,h-24);
}
function head(m:PictureModel,x:number,y:number,w:number,titleSize:number){
 const brand=fitText(m.brand,w,21,16,700),bw=textWidth(brand.text,brand.size,700)+36;
 const fw=textWidth(m.formation,24,700)+34;
 const title=fitText(m.title,w,titleSize,Math.round(titleSize*0.6),700),line=fitText(m.byline,w,27,18,500);
 return `<rect x="${x}" y="${y}" width="${r(bw)}" height="40" rx="20" fill="#C8102E"/>`+svgText(x+18,y+27,brand.text,brand.size,700,'#FFFFFF')+
  `<rect x="${r(x+w-fw)}" y="${y}" width="${r(fw)}" height="40" rx="20" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2"/>`+svgText(x+w-fw/2,y+28,m.formation,24,700,'#FFFFFF','middle')+
  svgText(x,y+40+titleSize*1.18,title.text,title.size,700,'#FFFFFF')+
  `<rect x="${x}" y="${r(y+40+titleSize*1.18+16)}" width="96" height="6" rx="3" fill="${m.kit.id==='white'?'#E2E8F0':m.kit.shirt}"/>`+
  svgText(x,y+40+titleSize*1.18+62,line.text,line.size,500,'#A9BAD1');
}

/** The picture as SVG text (Anuphan, 500 and 700, must be given to the renderer). */
export function pictureSvg(m:PictureModel):string{
 const {w,h}=PICTURE_SIZES[m.size];
 const defs=`<defs><linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#102038"/><stop offset="1" stop-color="#0A1222"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#C8102E" stop-opacity="0.38"/><stop offset="1" stop-color="#C8102E" stop-opacity="0"/></radialGradient>
<linearGradient id="cta" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#C8102E"/><stop offset="1" stop-color="#8E0B21"/></linearGradient></defs>`;
 let body='';
 if(m.size==='og'){
  const px=644,py=22,pw=534,ph=586;
  body=`<circle cx="120" cy="-40" r="420" fill="url(#glow)"/>`+head(m,56,48,540,52)+
   (m.empty?m.points.map((x,i)=>`<circle cx="70" cy="${282+i*48}" r="7" fill="#C8102E"/>`+svgText(92,291+i*48,fitText(x,500,26,18,500).text,fitText(x,500,26,18,500).size,500,'#DCE5F2')).join(''):facts(m,56,262,540,2,92,14))+
   cta(m,56,m.empty?430:478,540,100)+pitch(px,py,pw,ph)+players(m,px,py,pw,ph,0.62,true);
 }else{
  // A squad with substitutes: a shorter pitch (and smaller shirts on the post), the bench under it.
  const story=m.size==='story',cols=story?3:4,rowH=story?54:46,gap=story?10:8,bh=benchHeight(m.bench.length,cols,rowH,gap);
  const top=story?(bh?160:220):48,pitchY=story?(bh?370:440):256,pitchH=(story?1060:780)-(bh?(story?bh-60:bh+18):0),s=story?(bh?1:1.08):(bh?0.8:0.96);
  const benchY=pitchY+pitchH+18,factsY=benchY+(bh?bh+18:0),ctaY=factsY+(m.facts.length?108:0);
  body=`<circle cx="${w-80}" cy="${top-60}" r="560" fill="url(#glow)"/>`+head(m,60,top,960,62)+pitch(60,pitchY,960,pitchH)+players(m,60,pitchY,960,pitchH,s,false)+
   (bh?benchTiles(m,60,benchY,960,cols,rowH,gap):'')+(m.facts.length?facts(m,60,factsY,960,4,92,16):'')+cta(m,60,ctaY,960,100)+svgText(w/2,ctaY+100+(story?56:36),fitText(m.footer,960,17,13,500).text,fitText(m.footer,960,17,13,500).size,500,'#6F84A3','middle');
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}<rect width="${w}" height="${h}" fill="url(#bg)"/>${body}</svg>`;
}
