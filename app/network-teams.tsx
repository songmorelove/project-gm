"use client";
/* Team pages, the client parts (players network sprint 5): make a team (/o/new), the admins' panel on /o/<id>
   (edit, results, invite link, players waiting, listings, blue tick request), join by invite link, a player asking
   to be listed, the team's contact, "สนใจ" on a listing and the team's list of who pressed it. Rules and limits:
   application/players-network-teams.ts. Thai only, like the rest of the network. */
import {useCallback,useEffect,useState} from 'react';
import {BadgeCheck,Copy,Plus,Trash2} from 'lucide-react';
import {loadMemberStatus,useMemberStatus} from './membership';
import {contactActions} from '@/application/contact-links';
import {provinceIn} from '@/application/thai-provinces';
import {dayTh,yearTh} from '@/application/thai-year';
import {ProvinceSelect} from './network-area';
import {initials} from '@/application/players-network';
import {LISTING_KINDS,LISTING_POS,REGION_TH,TEAM_TYPES,teamTypeTh,whenTh,type Listing,type TeamResult,type TeamType} from '@/application/players-network-teams';

const post=async(url:string,body:unknown)=>{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).catch(()=>null);return (r?await r.json().catch(()=>null):null) as Record<string,unknown>|null};
const ERR:Record<string,string>={type:'เลือกประเภททีม',name:'ใส่ชื่อทีมอย่างน้อย 2 ตัวอักษร',region:'เลือกจังหวัดของทีม',contact:'ใส่ช่องทางติดต่อทีม (เบอร์ ไลน์ หรือเพจ) อย่างน้อย 1 ช่องทาง',limit:'สร้างได้คนละ 3 ทีม',busy:'ทำรายการถี่เกินไป ลองใหม่อีกสักครู่',banned:'บัญชีนี้ถูกระงับ',signin:'เข้าสู่ระบบก่อน',
 title:'ใส่หัวข้อประกาศอย่างน้อย 4 ตัวอักษร',where:'ใส่สนามหรือสถานที่',date:'วันที่ต้องเป็นวันนี้หรือหลังจากนี้ ไม่เกิน 1 ปี (ช่วงไม่เกิน 120 วัน)',age:'ช่วงอายุไม่ถูกต้อง',positions:'เลือกตำแหน่งอย่างน้อย 1 ตำแหน่ง',kind:'เลือกประเภทประกาศ',
 code:'ลิงก์เชิญนี้ใช้ไม่ได้แล้ว ขอลิงก์ใหม่จากแอดมินทีม',full:'ทีมนี้มีแอดมินครบ 5 คนแล้ว',last:'คุณเป็นแอดมินคนสุดท้าย เพิ่มแอดมินคนอื่นก่อน หรือลบทีม',result:'ใส่วันที่ และรายการหรือคู่แข่ง',profile:'สร้างโปรไฟล์นักเตะก่อน',minor:'นักเตะอายุต่ำกว่า 18 ปีจะไม่แสดงในหน้าทีม เพื่อความปลอดภัย',store:'บันทึกไม่สำเร็จ ลองอีกครั้ง'};
const err=(j:Record<string,unknown>|null)=>ERR[String(j?.error??'store')]??ERR.store;
const signInHref=(next:string)=>`/api/member/google?next=${encodeURIComponent(next)}`;

// ---- The team form (create and edit) ----
type TeamForm={type:TeamType|'';name:string;region:string;province:string;about:string;ground:string;founded:string;contact:string;links:Record<string,string>};
const emptyForm=():TeamForm=>({type:'',name:'',region:'',province:'',about:'',ground:'',founded:'',contact:'',links:{}});
function TeamFields({f,set}:{f:TeamForm;set:(f:TeamForm)=>void}){
 const ch=(k:keyof TeamForm)=>(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>set({...f,[k]:e.target.value});
 return <>
  <fieldset className="me-field"><legend>ประเภททีม *</legend><div className="tm-types">{TEAM_TYPES.map(t=><label key={t.id} className={f.type===t.id?'on':''}><input type="radio" name="tm-type" value={t.id} checked={f.type===t.id} onChange={()=>set({...f,type:t.id})}/><b>{t.th}</b><small>{t.hint}</small></label>)}</div></fieldset>
  <label className="me-field"><span>ชื่อทีม *</span><input value={f.name} onChange={ch('name')} maxLength={60} placeholder="เช่น ทีมบอลบ้านหนองแค, ร.ร.ตัวอย่าง วิทยา"/></label>
  <label className="me-field"><span>จังหวัด *</span><ProvinceSelect value={f.province} onChange={province=>set({...f,province})}/></label>
  <div className="tm-two"><label className="me-field"><span>สนามซ้อม / สนามเหย้า</span><input value={f.ground} onChange={ch('ground')} maxLength={80}/></label>
   <label className="me-field"><span>ก่อตั้ง (ปี พ.ศ.)</span><input value={f.founded} onChange={ch('founded')} inputMode="numeric" maxLength={4} placeholder="2558"/></label></div>
  <label className="me-field"><span>เกี่ยวกับทีม</span><textarea rows={4} value={f.about} onChange={ch('about')} maxLength={600} placeholder="ลงแข่งรายการไหน ซ้อมวันไหน หาผู้เล่นแบบไหน"/></label>
  <label className="me-field"><span>ช่องทางติดต่อทีม * <small>(คนที่เข้าสู่ระบบเท่านั้นที่เห็น)</small></span><input value={f.contact} onChange={ch('contact')} maxLength={160} placeholder="เบอร์ ไลน์ หรือชื่อเพจ"/></label>
  <details className="tm-more"><summary>+ ลิงก์เพจ Facebook, Instagram, TikTok, YouTube, เว็บไซต์</summary><div className="tm-two">{(['facebook','instagram','tiktok','youtube','website'] as const).map(k=><label key={k} className="me-field"><span>{k==='website'?'เว็บไซต์':k[0].toUpperCase()+k.slice(1)}</span><input value={f.links[k]??''} onChange={e=>set({...f,links:{...f.links,[k]:e.target.value}})} placeholder="https://"/></label>)}</div></details>
 </>;
}

export function TeamCreate(){
 const st=useMemberStatus();
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 const [f,setF]=useState<TeamForm>(emptyForm),[role,setRole]=useState('โค้ช'),[busy,setBusy]=useState(false),[e,setE]=useState<string|null>(null);
 const [dupes,setDupes]=useState<{id:string;name:string;type:TeamType;region:string;verified:boolean}[]|null>(null);
 if(!st)return <main className="me-page"><p className="me-muted">กำลังโหลด…</p></main>;
 if(!st.email)return <main className="me-page"><section className="me-card"><h1>สร้างหน้าทีม</h1><p className="me-muted">เข้าสู่ระบบด้วย Google ก่อน หน้าทีมผูกกับบัญชีของคุณ และเพิ่มแอดมินคนอื่นได้ภายหลัง</p><a className="me-btn" href={signInHref('/o/new')}>เข้าสู่ระบบด้วย Google</a></section></main>;
 const save=async(force=false)=>{setE(null);setBusy(true);const j=await post('/api/network/team',{action:'create',...f,role,force});setBusy(false);
  if(j?.ok){location.href=`/o/${j.id}?made=1`;return}
  if(j?.error==='dupe'){setDupes(j.teams as typeof dupes);return}
  setE(err(j))};
 return <main className="me-page"><form className="me-card tm-form" onSubmit={ev=>{ev.preventDefault();void save()}}>
  <h1>สร้างหน้าทีม</h1>
  <p className="me-muted">ทีมทุกระดับสร้างได้ฟรี: สโมสร อะคาเดมี ทีมโรงเรียน ทีมมหาลัย ทีมสมัครเล่น และทีมบอลเดินสาย หลังสร้างแล้วลงประกาศคัดตัวหรือหาผู้เล่นเสริมได้ทันที</p>
  <TeamFields f={f} set={setF}/>
  <label className="me-field"><span>หน้าที่ของคุณในทีม</span><input value={role} onChange={ev=>setRole(ev.target.value)} maxLength={30} placeholder="โค้ช ผู้จัดการทีม ครูผู้ดูแล"/></label>
  {f.type==='school'?<p className="me-hint">ทีมโรงเรียน: นักเรียนกด “ฉันเล่นให้ทีมนี้” ในหน้าทีม แล้วครูกดยืนยันให้ขึ้นรายชื่อ</p>:null}
  {f.type==='thai-league'?<p className="me-hint">สโมสรไทยลีก: ประกาศของทีมจะขึ้นหลังจาก Project GM ยืนยันว่าเป็นสโมสรจริง (ป้องกันการแอบอ้างชื่อสโมสร)</p>:null}
  {f.type==='street'?<p className="me-hint">ทีมบอลเดินสาย: ลงประกาศ “หาผู้เล่นเสริม” แยกรายรายการ ใส่วัน สนาม ตำแหน่ง และค่าตัวต่อนัดได้</p>:null}
  {dupes?<div className="tm-dupes" role="alert"><b>มีหน้าทีมชื่อนี้อยู่แล้ว</b><p>ถ้าเป็นทีมเดียวกัน ขอ “ลิงก์เชิญแอดมิน” จากแอดมินของทีมแทนการสร้างซ้ำ</p>
   <ul>{dupes.map(d=><li key={d.id}><a href={`/o/${d.id}`} target="_blank" rel="noreferrer">{d.name}{d.verified?' ✓':''}</a> · {teamTypeTh(d.type)} · {REGION_TH[d.region as keyof typeof REGION_TH]??d.region}</li>)}</ul>
   <button type="button" className="me-btn ghost" disabled={busy} onClick={()=>save(true)}>เป็นคนละทีม สร้างต่อ</button></div>:null}
  {e?<p className="sk-error" role="alert">{e}</p>:null}
  <div className="me-two"><button type="submit" className="me-btn" disabled={busy}>{busy?'กำลังสร้าง…':'สร้างหน้าทีม'}</button><a className="me-btn ghost" href="/jobs">ยกเลิก</a></div>
 </form></main>;
}

// ---- On /o/<id>: everything that depends on who is looking ----
type AdminTeam={id:string;type:TeamType;name:string;region:string;province:string;about:string;ground:string;founded:string;links:Record<string,string>;contact:string;invite:string;verified:boolean;asked:boolean;
 pending:{handle:string;name:string;role:string;at:number}[];roster:{handle:string;name:string;role:string}[];results:TeamResult[];adminList:{i:number;name:string;role:string;me:boolean}[];verifyAsk:{at:number;note:string}|null};

export function TeamViewer({id,name,hasContact,join}:{id:string;name:string;hasContact:boolean;join:string|null}){
 const st=useMemberStatus();
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 const [team,setTeam]=useState<AdminTeam|null>(null),[admin,setAdmin]=useState(false),[contact,setContact]=useState<string|null>(null),[note,setNote]=useState<string|null>(null),[joinRole,setJoinRole]=useState('โค้ช');
 const load=useCallback(()=>fetch(`/api/network/team?id=${id}`,{cache:'no-store'}).then(r=>r.json()).then(j=>{if(j.ok){setAdmin(!!j.admin);if(j.admin)setTeam(j.team)}}).catch(()=>{}),[id]);
 useEffect(()=>{if(st?.email)void load()},[st?.email,load]);
 const here=typeof window!=='undefined'?location.pathname+location.search:`/o/${id}`;
 if(!st)return null;
 const acts=<div className="tm-acts">
  {hasContact?(contact?<><p className="tm-contact">{contact}</p>{contactActions(contact).map(a=><a key={a.href} className="me-btn" href={a.href} target={a.href.startsWith('http')?'_blank':undefined} rel="noopener noreferrer nofollow">{a.label}</a>)}</>:st.email?<button type="button" className="me-btn" onClick={async()=>{const j=await post('/api/network/team',{action:'contact',id});if(j?.ok)setContact(String(j.contact));else setNote(err(j))}}>ดูช่องทางติดต่อทีม</button>
   :<a className="me-btn" href={signInHref(here)}>เข้าสู่ระบบเพื่อดูช่องทางติดต่อ</a>):null}
  {st.email&&!admin?<button type="button" className="me-btn ghost" onClick={async()=>{const j=await post('/api/network/team',{action:'rosterask',id});setNote(j?.ok?(j.already?'คุณอยู่ในรายชื่อหรือรออนุมัติอยู่แล้ว':'ส่งคำขอแล้ว รอแอดมินทีมอนุมัติ'):err(j))}}>ฉันเล่นให้ทีมนี้</button>:null}
  {st.email&&!admin?<ReportTeam id={id}/>:null}
 </div>;
 if(join&&st.email&&!admin)return <>{acts}<section className="ls-card tm-join"><h2>คุณได้รับเชิญเป็นแอดมินของ {name}</h2><p className="me-muted">แอดมินแก้ข้อมูลทีม ลงประกาศ และดูรายชื่อคนสนใจได้ ถ้าไม่ได้ขอเข้าร่วม ปิดหน้านี้ได้เลย</p>
  <label className="me-field"><span>หน้าที่ของคุณในทีม</span><input value={joinRole} onChange={e=>setJoinRole(e.target.value)} maxLength={30}/></label>
  <div className="me-two"><button type="button" className="me-btn" onClick={async()=>{const j=await post('/api/network/team',{action:'join',id,code:join,role:joinRole});if(j?.ok){history.replaceState(null,'',`/o/${id}`);location.reload()}else setNote(err(j))}}>เข้าร่วมเป็นแอดมิน</button></div>
  {note?<p className="sk-error" role="alert">{note}</p>:null}</section></>;
 if(join&&!st.email)return <>{acts}<section className="ls-card tm-join"><h2>คุณได้รับเชิญเป็นแอดมินของ {name}</h2><a className="me-btn" href={signInHref(here)}>เข้าสู่ระบบเพื่อรับคำเชิญ</a></section></>;
 return <>{acts}{note?<p className="tm-note" role="status">{note}</p>:null}{admin&&team?<AdminPanel team={team} reload={load}/>:null}</>;
}

function ReportTeam({id}:{id:string}){
 const [done,setDone]=useState(false);
 return done?<span className="tm-small">ส่งรายงานแล้ว ขอบคุณครับ</span>:<button type="button" className="me-btn ghost" onClick={async()=>{const why=prompt('รายงานทีมนี้เพราะอะไร (เช่น เรียกเก็บเงิน แอบอ้างชื่อ)');if(why===null)return;const j=await post('/api/network/team',{action:'report',id,reason:why});setDone(!!j?.ok)}}>รายงาน</button>;
}

function AdminPanel({team,reload}:{team:AdminTeam;reload:()=>Promise<void>}){
 const [tab,setTab]=useState<'listings'|'info'|'results'|'people'|'tick'>('listings');
 const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[busy,setBusy]=useState(false);
 const act=async(body:Record<string,unknown>,ok='บันทึกแล้ว')=>{setBusy(true);setMsg(null);const j=await post('/api/network/team',{id:team.id,...body});setBusy(false);
  if(j?.ok){setMsg({ok:true,text:ok});if(j.deleted){location.href='/me';return j}if(j.left){location.reload();return j}await reload()}else setMsg({ok:false,text:err(j)});return j};
 const invite=typeof window!=='undefined'?`${location.origin}/o/${team.id}?join=${team.invite}`:'';
 return <section className="ls-card tm-admin" id="manage" aria-labelledby="tm-admin-h">
  <h2 id="tm-admin-h">จัดการทีม <small>เห็นเฉพาะแอดมิน</small></h2>
  <div className="tm-tabs" role="tablist">{([['listings','ประกาศ'],['people',`นักเตะและแอดมิน${team.pending.length?` (${team.pending.length})`:''}`],['results','ผลงาน'],['info','ข้อมูลทีม'],['tick',team.verified?'ยืนยันแล้ว ✓':'ขอติ๊กฟ้า']] as const).map(([k,l])=><button key={k} type="button" role="tab" aria-selected={tab===k} onClick={()=>{setTab(k);setMsg(null)}}>{l}</button>)}</div>
  {msg?<p className={msg.ok?'tm-ok':'sk-error'} role="status">{msg.text}</p>:null}
  {tab==='listings'?<TeamListings team={team}/>:null}
  {tab==='info'?<InfoEdit team={team} busy={busy} save={f=>act({action:'update',...f,links:f.links})}/>:null}
  {tab==='results'?<ResultsEdit team={team} busy={busy} add={r=>act({action:'result',result:r})} remove={rid=>act({action:'unresult',result:rid},'ลบแล้ว')}/>:null}
  {tab==='people'?<div className="tm-people">
   <h3>นักเตะขอเข้ารายชื่อทีม</h3>
   {team.pending.length?<ul className="me-list">{team.pending.map(p=><li key={p.handle} className="tm-row"><span><a href={`/p/${p.handle}`}>{p.name}</a> · {p.role}</span><span className="tm-rowacts"><button type="button" className="me-btn" disabled={busy} onClick={()=>act({action:'rosterok',handle:p.handle})}>ยืนยัน</button><button type="button" className="me-btn ghost" disabled={busy} onClick={()=>act({action:'rosterno',handle:p.handle},'ปฏิเสธแล้ว')}>ไม่ใช่</button></span></li>)}</ul>:<p className="me-muted">ไม่มีคำขอใหม่ นักเตะกด “ฉันเล่นให้ทีมนี้” ในหน้าทีมเพื่อขอขึ้นรายชื่อ</p>}
   {team.roster.length?<><h3>นักเตะในรายชื่อ</h3><ul className="me-list">{team.roster.map(p=><li key={p.handle} className="tm-row"><span><a href={`/p/${p.handle}`}>{p.name}</a> · {p.role}</span><button type="button" className="me-del" aria-label={`เอา ${p.name} ออก`} disabled={busy} onClick={()=>act({action:'rosterout',handle:p.handle},'เอาออกแล้ว')}><Trash2 size={16} aria-hidden/></button></li>)}</ul></>:null}
   <h3>แอดมิน ({team.adminList.length}/5)</h3>
   <ul className="me-list">{team.adminList.map(a=><li key={a.i} className="tm-row"><span>{a.name} · {a.role}{a.me?' (คุณ)':''}</span>{a.me?<button type="button" className="me-btn ghost" disabled={busy} onClick={()=>{if(confirm('ออกจากการเป็นแอดมินทีมนี้?'))void act({action:'leave'})}}>ออกจากทีม</button>:<button type="button" className="me-del" aria-label={`เอา ${a.name} ออกจากแอดมิน`} disabled={busy} onClick={()=>{if(confirm(`เอา ${a.name} ออกจากแอดมิน?`))void act({action:'unadmin',index:a.i},'เอาออกแล้ว')}}><Trash2 size={16} aria-hidden/></button>}</li>)}</ul>
   <p className="me-muted">เพิ่มแอดมิน (โค้ช ผู้จัดการทีม ครู) ส่งลิงก์นี้ให้เขาทางไลน์ เขาเข้าสู่ระบบแล้วกดรับเป็นแอดมินได้เลย</p>
   <div className="tm-invite"><input readOnly value={invite} aria-label="ลิงก์เชิญแอดมิน" onFocus={e=>e.target.select()}/><button type="button" className="me-btn ghost" onClick={()=>{void navigator.clipboard?.writeText(invite);setMsg({ok:true,text:'คัดลอกลิงก์แล้ว'})}}><Copy size={15} aria-hidden/>คัดลอก</button></div>
   <button type="button" className="tm-link" disabled={busy} onClick={()=>act({action:'invite'},'เปลี่ยนลิงก์แล้ว ลิงก์เก่าใช้ไม่ได้อีก')}>ลิงก์หลุดไป? เปลี่ยนลิงก์ใหม่</button>
   <hr/><button type="button" className="tm-danger" disabled={busy} onClick={()=>{if(confirm('ลบหน้าทีมนี้และประกาศทั้งหมดของทีม? ย้อนกลับไม่ได้'))void act({action:'delete'})}}>ลบหน้าทีม</button>
  </div>:null}
  {tab==='tick'?<TickAsk team={team} busy={busy} ask={n=>act({action:'verifyask',note:n},'ส่งคำขอแล้ว Project GM จะตรวจสอบและแจ้งกลับ')}/>:null}
 </section>;
}

function InfoEdit({team,busy,save}:{team:AdminTeam;busy:boolean;save:(f:TeamForm)=>void}){
 const [f,setF]=useState<TeamForm>({type:team.type,name:team.name,region:team.region,province:team.province,about:team.about,ground:team.ground,founded:yearTh(team.founded),contact:team.contact,links:team.links});
 return <form className="tm-form" onSubmit={e=>{e.preventDefault();save(f)}}><TeamFields f={f} set={setF}/>
  {team.verified?<p className="me-hint">เปลี่ยนชื่อหรือประเภททีม ติ๊กฟ้าจะหายจนกว่าจะตรวจสอบใหม่</p>:null}
  <div className="me-two"><button type="submit" className="me-btn" disabled={busy}>บันทึก</button></div></form>;
}

function ResultsEdit({team,busy,add,remove}:{team:AdminTeam;busy:boolean;add:(r:Record<string,string>)=>void;remove:(id:string)=>void}){
 const [r,setR]=useState({date:'',event:'',opponent:'',score:'',note:''});
 return <div><p className="me-muted">ผลงานที่ทีมใส่เองจะมีป้าย “แจ้งเอง” (ผลไทยลีกทางการอยู่ในส่วนข้อมูลไทยลีก)</p>
  <form className="tm-result" onSubmit={e=>{e.preventDefault();add(r);setR({date:'',event:'',opponent:'',score:'',note:''})}}>
   <label className="me-field"><span>วันที่</span><input type="date" value={r.date} onChange={e=>setR({...r,date:e.target.value})}/></label>
   <label className="me-field"><span>รายการ</span><input value={r.event} onChange={e=>setR({...r,event:e.target.value})} maxLength={80} placeholder="ฟุตบอลประเพณี… / รอบชิง"/></label>
   <label className="me-field"><span>คู่แข่ง</span><input value={r.opponent} onChange={e=>setR({...r,opponent:e.target.value})} maxLength={60}/></label>
   <label className="me-field"><span>ผล</span><input value={r.score} onChange={e=>setR({...r,score:e.target.value})} maxLength={20} placeholder="ชนะ 2–1 / แชมป์"/></label>
   <button type="submit" className="me-btn" disabled={busy}><Plus size={15} aria-hidden/>เพิ่ม</button></form>
  {team.results.length?<ul className="me-list">{team.results.map(x=><li key={x.id} className="tm-row"><span>{dayTh(x.date)} · {[x.event,x.opponent?`พบ ${x.opponent}`:'',x.score].filter(Boolean).join(' · ')}</span><button type="button" className="me-del" aria-label="ลบผลนี้" disabled={busy} onClick={()=>remove(x.id)}><Trash2 size={16} aria-hidden/></button></li>)}</ul>:null}
 </div>;
}

function TickAsk({team,busy,ask}:{team:AdminTeam;busy:boolean;ask:(note:string)=>void}){
 const [n,setN]=useState('');
 if(team.verified)return <p className="tm-ok"><BadgeCheck size={16} aria-hidden/> ทีมนี้ยืนยันแล้ว ประกาศทุกแบบขึ้นในหน้าหาทีมได้ และนักเตะเห็นติ๊กฟ้า</p>;
 if(team.verifyAsk)return <p className="me-hint">ส่งคำขอแล้วเมื่อ {new Date(team.verifyAsk.at).toLocaleDateString('th-TH')} Project GM กำลังตรวจสอบ ถ้าต้องการหลักฐานเพิ่มจะติดต่อทางช่องทางติดต่อทีม</p>;
 return <form onSubmit={e=>{e.preventDefault();ask(n)}}><p className="me-muted">ติ๊กฟ้าบอกนักเตะและผู้ปกครองว่า Project GM ตรวจแล้วว่าทีมนี้มีอยู่จริงและคนที่ดูแลหน้าเป็นคนของทีม ทีมที่ยังไม่ยืนยันลงประกาศได้ แต่มีป้ายเตือนสีเหลือง
  {team.type==='thai-league'?' และสโมสรไทยลีกต้องยืนยันก่อนประกาศจะขึ้น':''}</p>
  <label className="me-field"><span>หลักฐาน (ลิงก์เพจทางการของทีม หนังสือจากโรงเรียน หรือเบอร์ที่เราโทรยืนยันได้)</span><textarea rows={3} maxLength={300} value={n} onChange={e=>setN(e.target.value)}/></label>
  <div className="me-two"><button type="submit" className="me-btn" disabled={busy||n.trim().length<5}>ส่งคำขอติ๊กฟ้า</button></div></form>;
}

// ---- Listings, the team's side ----
const bkkToday=()=>new Date(Date.now()+7*3600_000).toISOString().slice(0,10);
function TeamListings({team}:{team:AdminTeam}){
 const [list,setList]=useState<Listing[]|null>(null),[open,setOpen]=useState(false);
 const load=useCallback(()=>post('/api/network/team',{action:'listings',id:team.id}).then(j=>setList(j?.ok?j.listings as Listing[]:[])),[team.id]);
 useEffect(()=>{void load()},[load]);
 return <div>
  {open?<ListingForm team={team} done={()=>{setOpen(false);void load()}}/>:<button type="button" className="me-btn" onClick={()=>setOpen(true)}><Plus size={15} aria-hidden/>ลงประกาศใหม่</button>}
  {list===null?<p className="me-muted">กำลังโหลด…</p>:!list.length?<p className="me-muted">ยังไม่มีประกาศ</p>:<ul className="me-list tm-mylist">{list.map(l=><li key={l.id} className="tm-row"><span><a href={`/jobs/${l.id}`}><b>{l.title}</b></a><br/><small>{LISTING_KINDS.find(k=>k.id===l.kind)?.th} · {whenTh(l)} · {l.status==='removed'?'ถูกถอดโดยผู้ดูแล':l.status!=='open'?'ปิดรับแล้ว':l.dateEnd<bkkToday()?'เลยวันแล้ว':'เปิดรับ'}</small></span><a className="ls-btn" href={`/jobs/${l.id}`}>คนสนใจ</a></li>)}</ul>}
 </div>;
}

function ListingForm({team,done}:{team:AdminTeam;done:()=>void}){
 const today=bkkToday();
 const [f,setF]=useState({kind:team.type==='street'?'guest':'trial',title:'',details:'',where:team.ground,province:provinceIn(team.province),date:today,dateEnd:'',time:'',positions:['ALL'] as string[],ageMin:'18',ageMax:'35',slots:'',fee:'0',pay:''});
 const [e,setE]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const ch=(k:keyof typeof f)=>(ev:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>setF({...f,[k]:ev.target.value});
 const togglePos=(id:string)=>setF({...f,positions:id==='ALL'?['ALL']:f.positions.includes(id)?f.positions.filter(p=>p!==id):[...f.positions.filter(p=>p!=='ALL'),id]});
 const guest=f.kind==='guest';
 const save=async(ev:React.FormEvent)=>{ev.preventDefault();setE(null);setBusy(true);const j=await post('/api/network/listing',{action:'create',team:team.id,...f});setBusy(false);
  if(j?.ok){if(j.held)alert('ลงประกาศแล้ว แต่จะขึ้นในหน้าหาทีมหลังจาก Project GM ยืนยันว่าเป็นสโมสรไทยลีกจริง');done()}else setE(err(j))};
 return <form className="tm-form tm-lform" onSubmit={save}>
  <fieldset className="me-field"><legend>ประเภทประกาศ</legend><div className="tm-types tm-kinds">{LISTING_KINDS.map(k=><label key={k.id} className={f.kind===k.id?'on':''}><input type="radio" name="tm-kind" checked={f.kind===k.id} onChange={()=>setF({...f,kind:k.id,ageMin:f.ageMin})}/><b>{k.th}</b><small>{k.hint}</small></label>)}</div></fieldset>
  <label className="me-field"><span>หัวข้อ *</span><input value={f.title} onChange={ch('title')} maxLength={80} placeholder={guest?'หาผู้รักษาประตู 1 คน ลงรายการ… วันเสาร์นี้':'เปิดคัดตัวนักเตะ U17'}/></label>
  <label className="me-field"><span>สนาม / สถานที่ *</span><input value={f.where} onChange={ch('where')} maxLength={80}/></label>
  <label className="me-field"><span>จังหวัด</span><ProvinceSelect value={f.province} onChange={province=>setF({...f,province})}/></label>
  <div className="tm-two"><label className="me-field"><span>{guest?'วันแข่ง *':'วันที่ *'}</span><input type="date" min={today} value={f.date} onChange={ch('date')}/></label>
   <label className="me-field"><span>ถึงวันที่ (ถ้าหลายวัน)</span><input type="date" min={f.date} value={f.dateEnd} onChange={ch('dateEnd')}/></label></div>
  <label className="me-field"><span>เวลา</span><input value={f.time} onChange={ch('time')} maxLength={40} placeholder="16:00 น. / เตะนัดแรก 9 โมง"/></label>
  <fieldset className="me-field"><legend>ตำแหน่งที่ต้องการ *</legend><div className="me-pick">{LISTING_POS.map(p=><button type="button" key={p.id} aria-pressed={f.positions.includes(p.id)} onClick={()=>togglePos(p.id)}>{p.th}</button>)}</div></fieldset>
  <div className="tm-three"><label className="me-field"><span>อายุตั้งแต่</span><input type="number" min={6} max={70} value={f.ageMin} onChange={ch('ageMin')}/></label>
   <label className="me-field"><span>ถึง</span><input type="number" min={6} max={70} value={f.ageMax} onChange={ch('ageMax')}/></label>
   <label className="me-field"><span>รับกี่คน</span><input type="number" min={1} max={200} value={f.slots} onChange={ch('slots')}/></label></div>
  {guest?<label className="me-field"><span>ค่าตัวต่อนัด (บาท) <small>ทีมจ่ายให้ผู้เล่น เว้นว่าง = คุยกันเอง</small></span><input type="number" min={0} value={f.pay} onChange={ch('pay')} placeholder="500"/></label>
   :<label className="me-field"><span>ค่าใช้จ่ายของนักเตะ (บาท) <small>0 = ฟรี ถ้าใส่มากกว่า 0 ประกาศจะมีป้ายเตือน</small></span><input type="number" min={0} value={f.fee} onChange={ch('fee')}/></label>}
  {Number(f.ageMin)<18?<p className="me-hint">รับเด็กอายุต่ำกว่า 18 ปี: ช่องทางติดต่อของเด็กเป็นของผู้ปกครอง</p>:null}
  <label className="me-field"><span>รายละเอียด</span><textarea rows={4} value={f.details} onChange={ch('details')} maxLength={800} placeholder="ต้องเตรียมอะไรมา ชุด รองเท้า เอกสาร ใครเป็นคนดูแล"/></label>
  {e?<p className="sk-error" role="alert">{e}</p>:null}
  <div className="me-two"><button type="submit" className="me-btn" disabled={busy}>{busy?'กำลังลง…':'ลงประกาศ'}</button><button type="button" className="me-btn ghost" onClick={done}>ยกเลิก</button></div>
 </form>;
}

// ---- Listings, the player's side ----
export function InterestButton({id,initial,block,closed}:{id:string;initial:number;block:string|null;closed:boolean}){
 const st=useMemberStatus();
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 const [on,setOn]=useState(false),[count,setCount]=useState(initial),[admin,setAdmin]=useState(false),[e,setE]=useState<string|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{if(!st?.email)return;fetch(`/api/network/listing?id=${id}`,{cache:'no-store'}).then(r=>r.json()).then(j=>{if(j.ok){setOn(!!j.mine);setCount(j.count);setAdmin(!!j.admin)}}).catch(()=>{})},[st?.email,id]);
 if(closed)return <span className="ls-btn" aria-disabled="true">ปิดรับแล้ว</span>;
 if(!st?.email)return <a className="me-btn" href={signInHref(`/jobs/${id}`)}>✋ สนใจ (เข้าสู่ระบบ)</a>;
 if(admin)return <span className="tm-small">ประกาศของทีมคุณ · {count} คนสนใจ</span>;
 if(block&&!on)return <span className="ls-btn" aria-disabled="true" title={block}>{block}</span>;
 return <span className="tm-interest"><button type="button" className={on?'me-btn ghost':'me-btn'} disabled={busy} aria-pressed={on} onClick={async()=>{setBusy(true);setE(null);const j=await post('/api/network/listing',{action:'interest',id,on:!on});setBusy(false);
   if(j?.ok){setOn(!!j.on);setCount(Number(j.count))}else setE(j?.error==='profile'?'สร้างโปรไฟล์นักเตะก่อน ทีมจะได้เปิดดูคลิปและข้อมูลของคุณ':j?.error==='age'?String(j.why):j?.error==='closed'?'ประกาศนี้ปิดรับแล้ว':err(j))}}>{on?'✓ กดสนใจแล้ว':'✋ สนใจ'}</button>
  <small>{count} คนสนใจ</small>{e?<small className="sk-error" role="alert">{e}{e.startsWith('สร้างโปรไฟล์')?<> <a href="/me">สร้างโปรไฟล์</a></>:null}</small>:null}</span>;
}

type Person={handle:string|null;name:string;minor:boolean;age:number|null;note:string;at:number};
export function Applicants({id}:{id:string}){
 const st=useMemberStatus();
 const [people,setPeople]=useState<Person[]|null>(null),[admin,setAdmin]=useState(false),[status,setStatus]=useState<string|null>(null),[past,setPast]=useState(false);
 useEffect(()=>{if(!st?.email)return;fetch(`/api/network/listing?id=${id}`,{cache:'no-store'}).then(r=>r.json()).then(j=>{if(j.ok&&j.admin){setAdmin(true);setPeople(j.people);setStatus(j.status);setPast(!!j.past)}}).catch(()=>{})},[st?.email,id]);
 if(!admin)return null;
 const act=async(action:string)=>{if(action==='delete'&&!confirm('ลบประกาศนี้?'))return;const j=await post('/api/network/listing',{action,id});if(j?.ok){if(j.deleted)location.href='/jobs';else{setStatus(String(j.status));location.reload()}}else alert(err(j))};
 return <section className="ls-card tm-apps" aria-labelledby="tm-apps-h"><h2 id="tm-apps-h">คนที่กดสนใจ <small>{people?.length??0} คน · เห็นเฉพาะแอดมินทีม</small></h2>
  {people&&people.length?<ul className="ls-people">{people.map((p,i)=><li key={i}><span className="ls-av" aria-hidden>{initials(p.name)}</span>
   <div className="ls-who">{p.handle?<a className="ls-name" href={`/p/${p.handle}`}>{p.name}</a>:<b className="ls-name">{p.name}</b>}<span className="ls-sub">{[p.age!==null?`${p.age} ปี`:'',p.minor?'อายุต่ำกว่า 18 ปี: ติดต่อผ่านผู้ปกครอง':''].filter(Boolean).join(' · ')}</span>{p.note?<span className="ls-skills">“{p.note}”</span>:null}</div>
   {p.handle?<a className="ls-btn" href={`/p/${p.handle}`}>ดูโปรไฟล์</a>:null}</li>)}</ul>:<p className="ls-empty">ยังไม่มีคนกดสนใจ แชร์ลิงก์ประกาศนี้ในกลุ่มไลน์หรือเพจของทีมได้</p>}
  <div className="me-two">{past?<p className="me-muted">เลยวันของประกาศแล้ว ลงประกาศใหม่ได้ที่หน้าทีม</p>:status==='open'?<button type="button" className="me-btn ghost" onClick={()=>act('close')}>ปิดรับ</button>:status==='closed'?<button type="button" className="me-btn ghost" onClick={()=>act('reopen')}>เปิดรับอีกครั้ง</button>:null}<button type="button" className="tm-danger" onClick={()=>act('delete')}>ลบประกาศ</button></div>
 </section>;
}

// ---- /me: the teams I run ----
export function MyTeams(){
 const [teams,setTeams]=useState<{id:string;name:string;type:TeamType;verified:boolean;status:string;pending:number}[]|null>(null);
 useEffect(()=>{fetch('/api/network/team?mine=1',{cache:'no-store'}).then(r=>r.json()).then(j=>setTeams(j.ok?j.teams:[])).catch(()=>setTeams([]))},[]);
 if(!teams)return null;
 return <section className="me-card" id="my-teams" aria-labelledby="mt-h"><header><h2 id="mt-h">ทีมที่ฉันดูแล</h2><a className="me-btn ghost" href="/o/new"><Plus size={15} aria-hidden/>สร้างหน้าทีม</a></header>
  {teams.length?<ul className="me-list">{teams.map(t=><li key={t.id} className="tm-row"><span><a href={`/o/${t.id}`}><b>{t.name}</b></a>{t.verified?<span className="ls-ok" title="ยืนยันแล้ว">✓</span>:null}<br/><small>{teamTypeTh(t.type)}{t.status==='hidden'?' · ถูกซ่อน':''}{t.pending?` · มีนักเตะรออนุมัติ ${t.pending} คน`:''}</small></span><a className="ls-btn" href={`/o/${t.id}#manage`}>จัดการ</a></li>)}</ul>
   :<p className="me-muted">เป็นโค้ช ครู หรือผู้จัดการทีม? สร้างหน้าทีมแล้วลงประกาศคัดตัวหรือหาผู้เล่นเสริมได้ฟรี</p>}
 </section>;
}

