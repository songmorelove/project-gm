"use client";
/* A player's teams, LinkedIn's Experience section as the model (owner 2 Jan 2027: "ต้องคล้ายๆ linkin ครับ"). CareerList
   shows them (profile, /me, the หาทีม page); CareerFields edits them (/me and the sign-up form /find-team, one list). */
import {Plus,Shield,Trash2} from 'lucide-react';
import {SPORTS,levelLabel,positionLabel,yearsAt,type CareerEntry} from '@/application/players-network';
import {LIMITS,emptyCareer,type ExtraCareer} from '@/application/players-network-extras';
import {yearTh} from '@/application/thai-year';
import {ClubCrest} from './club-crest';

const SHOWN=5;
const sport=SPORTS.football;
const thisYear=()=>new Date(Date.now()+7*3600_000).getUTCFullYear();

function when(c:CareerEntry){
 if(!c.started)return c.ended?`ถึงปี ${yearTh(c.ended)}`:'';
 const n=yearsAt(c,thisYear());
 const span=c.ended===c.started?yearTh(c.started):`${yearTh(c.started)} – ${c.ended?yearTh(c.ended):'ปัจจุบัน'}`;
 return span+(n?` · ${n} ปี`:'');
}
function Items({items}:{items:readonly CareerEntry[]}){
 return <ol className="nc-list">{items.map((c,i)=>{
  const role=[c.position?positionLabel('football',c.position):'',c.level?levelLabel('football',c.level):''].filter(Boolean).join(' · '),dates=when(c),official=c.source==='official';
  return <li key={i}><span className={'nc-logo'+(official?' crest':'')} aria-hidden>{official?<ClubCrest name={c.team}/>:<Shield size={24}/>}</span>
   <div className="nc-body"><b>{c.team}<span className={'pn-tag'+(official?'':' self')}>{official?'ทางการ':'แจ้งเอง'}</span></b>
    {role?<span>{role}</span>:null}{dates?<span className="nc-when">{dates}</span>:null}{c.note?<span className="nc-note">{c.note}</span>:null}</div></li>})}</ol>;
}
/** Newest first, as given; past five the rest opens on a tap. */
export function CareerList({items}:{items:readonly CareerEntry[]}){
 return <><Items items={items.slice(0,SHOWN)}/>{items.length>SHOWN?<details className="nc-more"><summary>แสดงทั้งหมด {items.length} ทีม</summary><Items items={items.slice(SHOWN)}/></details>:null}</>;
}

export function CareerFields({rows,onChange}:{rows:ExtraCareer[];onChange:(rows:ExtraCareer[])=>void}){
 const digits=(v:string)=>v.replace(/\D/g,'');
 return <>{rows.map((c,i)=>{const up=(p:Partial<ExtraCareer>)=>onChange(rows.map((x,j)=>j===i?{...x,...p}:x));
  return <div key={i} className="me-rowform" role="group" aria-label={c.team||`ทีมที่ ${i+1}`}>
   <label className="me-field wide"><span>ทีม / สโมสร / โรงเรียน / อะคาเดมี</span><input value={c.team} maxLength={60} onChange={e=>up({team:e.target.value})}/></label>
   <label className="me-field"><span>ตำแหน่งที่เล่น</span><select value={c.position} onChange={e=>up({position:e.target.value})}><option value="">—</option>{sport.positions.map(p=><option key={p.id} value={p.id}>{p.short??p.th}</option>)}</select></label>
   <label className="me-field"><span>ระดับ</span><select value={c.level} onChange={e=>up({level:e.target.value})}><option value="">—</option>{sport.levels.map(l=><option key={l.id} value={l.id}>{l.th}</option>)}</select></label>
   <label className="me-field"><span>ปีที่เริ่ม (พ.ศ.)</span><input inputMode="numeric" value={c.from} maxLength={4} placeholder="2565" onChange={e=>up({from:digits(e.target.value)})}/></label>
   <label className="me-field"><span>ปีที่ออก (พ.ศ.)</span><input inputMode="numeric" value={c.to} maxLength={4} placeholder="ว่าง = ยังอยู่" onChange={e=>up({to:digits(e.target.value)})}/></label>
   <label className="me-field wide"><span>รายละเอียด</span><input value={c.note} maxLength={120} placeholder="เช่น กัปตันทีม, ตัวจริง 20 นัด" onChange={e=>up({note:e.target.value})}/></label>
   <button type="button" className="me-del" onClick={()=>onChange(rows.filter((_,j)=>j!==i))} aria-label={`ลบ ${c.team||'ทีมนี้'}`}><Trash2 size={16} aria-hidden/></button></div>})}
  {rows.length<LIMITS.career?<button type="button" className="me-btn ghost me-addrow" onClick={()=>onChange([...rows,emptyCareer()])}><Plus size={15} aria-hidden/>เพิ่มทีม</button>:null}</>;
}
