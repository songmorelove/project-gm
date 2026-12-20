"use client";
/* A parent approves each contact with their child (players network sprint 5, /api/network/ask).
   AskParent: a team or coach asks, then waits. ParentAsks: the parent's list on /me, approve or decline. */
import {useEffect,useState} from 'react';

type Mine={status:'pending'|'approved'|'declined';at:number}|null;
type MyTeam={id:string;name:string;verified:boolean};

export function AskParent({handle,onApproved}:{handle:string;onApproved?:()=>void}){
 const [mine,setMine]=useState<Mine|undefined>(undefined),[teams,setTeams]=useState<MyTeam[]>([]);
 const [note,setNote]=useState(''),[team,setTeam]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState<string|null>(null);
 useEffect(()=>{fetch(`/api/network/ask?handle=${encodeURIComponent(handle)}`,{cache:'no-store'}).then(r=>r.json()).then(j=>setMine(j.ok?j.mine??null:null)).catch(()=>setMine(null));
  fetch('/api/network/team?mine=1',{cache:'no-store'}).then(r=>r.json()).then(j=>{const t=(j.teams??[]).filter((x:{status:string})=>x.status==='active');setTeams(t);if(t[0])setTeam(t[0].id)}).catch(()=>{})},[handle]);
 useEffect(()=>{if(mine?.status==='approved')onApproved?.()},[mine,onApproved]);
 if(mine===undefined)return <p className="sk-muted">กำลังโหลด…</p>;
 if(mine?.status==='pending')return <p className="ak-state" role="status">⏳ ส่งคำขอแล้ว รอผู้ปกครองอนุมัติ เมื่ออนุมัติแล้วจะมีแจ้งเตือน และกดดูช่องทางติดต่อได้ที่นี่</p>;
 if(mine?.status==='declined')return <p className="ak-state no" role="status">ผู้ปกครองยังไม่อนุมัติคำขอของคุณ ขอใหม่ได้หลัง 30 วัน</p>;
 if(mine?.status==='approved')return null;
 const send=async(e:React.FormEvent)=>{e.preventDefault();setErr(null);setBusy(true);
  const r=await fetch('/api/network/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'ask',handle,note,team:team||undefined})}).catch(()=>null);
  const j=r?await r.json().catch(()=>null):null;setBusy(false);
  if(j?.ok){setMine({status:j.status,at:Date.now()});return}
  setErr(j?.error==='note'?'เขียนแนะนำตัวอย่างน้อย 10 ตัวอักษร: คุณเป็นใคร ทีมไหน และอยากคุยเรื่องอะไร':j?.error==='busy'?'วันนี้ส่งคำขอครบ 10 ครั้งแล้ว ลองใหม่พรุ่งนี้':j?.error==='declined'?'ผู้ปกครองไม่อนุมัติคำขอนี้':'ส่งไม่สำเร็จ ลองอีกครั้ง')};
 return <form className="ak-form" onSubmit={send}>
  <p className="sk-muted sk-small">🔒 นักเตะอายุต่ำกว่า 18 ปี: ผู้ปกครองต้องอนุมัติก่อน คุณจึงจะเห็นช่องทางติดต่อ</p>
  {teams.length?<label className="sk-field"><span>ขอในนามทีม</span><select value={team} onChange={e=>setTeam(e.target.value)}>{teams.map(t=><option key={t.id} value={t.id}>{t.name}{t.verified?' ✓':''}</option>)}<option value="">ในนามตัวเอง</option></select></label>:null}
  <label className="sk-field"><span>แนะนำตัวกับผู้ปกครอง</span><textarea rows={3} maxLength={300} value={note} onChange={e=>setNote(e.target.value)} placeholder="เช่น โค้ชทีม U15 อยากชวนน้องมาคัดตัววันเสาร์ที่สนาม…"/></label>
  {err?<p className="sk-error" role="alert">{err}</p>:null}
  <button type="submit" className="sk-primary" disabled={busy}>{busy?'กำลังส่ง…':'ขอติดต่อผู้ปกครอง'}</button>
 </form>;
}

type Ask={id:string;name:string;handle:string|null;team:string|null;teamName:string|null;note:string;at:number;status:'pending'|'approved'|'declined'};
const when=(ms:number)=>new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}).format(ms);
export function ParentAsks({handle}:{handle:string}){
 const [asks,setAsks]=useState<Ask[]|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{fetch(`/api/network/ask?handle=${encodeURIComponent(handle)}`,{cache:'no-store'}).then(r=>r.json()).then(j=>setAsks(j.ok&&j.parent?j.asks:[])).catch(()=>setAsks([]))},[handle]);
 const decide=async(id:string,approve:boolean)=>{setBusy(true);const r=await fetch('/api/network/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'decide',handle,ask:id,approve})}).catch(()=>null);
  const j=r?await r.json().catch(()=>null):null;setBusy(false);if(j?.ok)setAsks(j.asks)};
 if(!asks)return null;
 const pending=asks.filter(a=>a.status==='pending');
 return <section className="me-card" id="asks" aria-labelledby="ak-h"><h2 id="ak-h">คำขอติดต่อลูกของคุณ {pending.length?<span className="nf-badge">{pending.length}</span>:null}</h2>
  <p className="me-muted">ทีมหรือโค้ชจะเห็นเบอร์หรือไลน์ของคุณก็ต่อเมื่อคุณกดอนุมัติเท่านั้น ถ้าไม่แน่ใจ ดูว่าทีมมีติ๊กฟ้าหรือไม่ และอย่าโอนเงินค่าคัดตัว</p>
  {!asks.length?<p className="ls-empty">ยังไม่มีคำขอ</p>:<ul className="ak-list">{asks.map(a=><li key={a.id} className={a.status}>
   <div><b>{a.handle?<a href={`/p/${a.handle}`}>{a.name}</a>:a.name}</b>{a.teamName?<> · {a.team?<a href={`/o/${a.team}`}>{a.teamName}</a>:a.teamName}</>:<span className="ak-warn"> · ขอในนามตัวเอง ไม่มีหน้าทีม</span>}
    <p>“{a.note}”</p><span className="ak-when">{when(a.at)}</span></div>
   {a.status==='pending'?<div className="ak-acts"><button type="button" className="me-btn" disabled={busy} onClick={()=>decide(a.id,true)}>อนุมัติ</button><button type="button" className="me-btn ghost" disabled={busy} onClick={()=>decide(a.id,false)}>ไม่อนุมัติ</button></div>
    :<span className={`ak-tag ${a.status}`}>{a.status==='approved'?'อนุมัติแล้ว':'ไม่อนุมัติ'}</span>}
  </li>)}</ul>}
 </section>;
}
