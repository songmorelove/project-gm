"use client";
/* จังหวัด on หานักเตะ, หาทีม and ทีม: one ordinary select, so a phone opens its own list. A pick sends the form (GET);
   without JavaScript the button beside it does. */
import {PROVINCES,REGION_TH,areaValue,type Area} from '@/application/thai-provinces';
import type {Region} from '@/application/seeking';

const REGIONS=Object.keys(PROVINCES) as Region[];
export function AreaSelect({action,area,keep={}}:{action:string;area:Area;keep?:Record<string,string>}){
 const now=areaValue(area);
 return <form action={action} className="ls-area">
  {Object.entries(keep).filter(([,v])=>v).map(([k,v])=><input key={k} type="hidden" name={k} value={v}/>)}
  <select key={now} name="area" defaultValue={now} aria-label="จังหวัด" className={now?'on':''} onChange={e=>e.currentTarget.form?.requestSubmit()}>
   <option value="">ทุกจังหวัด</option>
   {REGIONS.map(r=><optgroup key={r} label={REGION_TH[r]}><option value={r}>{r==='BKK'?'กรุงเทพฯ และปริมณฑล ทั้งหมด':`ทั้ง${REGION_TH[r]}`}</option>{PROVINCES[r].map(p=><option key={p} value={p}>{p}</option>)}</optgroup>)}
  </select><noscript><button type="submit">ดู</button></noscript></form>;
}
/** The same list inside a form that keeps one province. Text saved before provinces were a list is kept as it is. */
export function ProvinceSelect({id,value,onChange,empty='เลือกจังหวัด'}:{id?:string;value:string;onChange:(v:string)=>void;empty?:string}){
 const known=!value||REGIONS.some(r=>PROVINCES[r].includes(value));
 return <select id={id} value={value} onChange={e=>onChange(e.target.value)}><option value="">{empty}</option>{known?null:<option value={value}>{value}</option>}
  {REGIONS.map(r=><optgroup key={r} label={REGION_TH[r]}>{PROVINCES[r].map(p=><option key={p} value={p}>{p}</option>)}</optgroup>)}</select>;
}
