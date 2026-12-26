"use client";
/* "ฉัน" (/me), sprint 2 of the players network (owner 20 Dec 2026, LinkedIn as the model): the signed-in person's
   own profile, edited one card at a time (LinkedIn's pencil on each section). The core facts (name, birth date,
   contact, what the player wants) stay in the หาทีม form (/find-team); the cards here save the profile's own parts
   through /api/network/profile (application/players-network-extras.ts). Thai first, like the other network pages. */
import {useEffect,useState,type ReactNode} from 'react';
import {Check,ChevronRight,ExternalLink,Pencil,Plus,Trash2} from 'lucide-react';
import {loadMemberStatus,useMemberStatus,membershipOnPage,SignIn} from './membership';
import {SPORTS} from '@/application/players-network';
import {yearTh} from '@/application/thai-year';
import {LIMITS,LINK_KINDS,SKILL_IDEAS,emptyExtras,type ProfileExtras} from '@/application/players-network-extras';
import {MINOR_PRIVACY,type SeekPublic} from '@/application/seeking';
import {ParentAsks} from './network-ask';
import {MyTeams} from './network-teams';
import {JoinCard} from './network-join';
import {AccountLink} from './network-account';
import {MePhoto} from './me-photo';

type Core=SeekPublic&{expiresAt:number};
type ViewRow={at:number;name:string;handle:string|null};
type Load={state:'loading'}|{state:'signin'}|{state:'off'}|{state:'error'}|{state:'ready';core:Core|null;extras:ProfileExtras;views?:ViewRow[];photo?:string|null;photoReady?:boolean};
type Section='basics'|'skills'|'career'|'awards'|'clips'|'links'|'privacy';
const sport=SPORTS.football;
const LINK_NAME={facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube'} as const;
const ERR:Record<string,string>={signin:'กรุณาเข้าสู่ระบบด้วย Google ก่อน',busy:'บันทึกถี่เกินไป ลองใหม่ในอีกสักครู่',size:'ข้อมูลยาวเกินไป',none:'ยังไม่มีโปรไฟล์',removed:'โปรไฟล์นี้ถูกปิดโดยผู้ดูแล',store:'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'};

function useMe(){
 const st=useMemberStatus();
 const [load,setLoad]=useState<Load>({state:'loading'});
 useEffect(()=>{loadMemberStatus().catch(()=>{})},[]);
 useEffect(()=>{
  if(!membershipOnPage()){setLoad({state:'off'});return}
  if(!st)return;
  if(!st.enabled){setLoad({state:'off'});return}
  if(!st.email){setLoad({state:'signin'});return}
  let live=true;
  fetch('/api/network/profile',{cache:'no-store'}).then(r=>r.json()).then(j=>{if(!live)return;
   if(j.ok)setLoad({state:'ready',core:j.core,extras:{...emptyExtras(),...(j.extras??{})},views:j.views??[],photo:j.photo??null,photoReady:!!j.photoReady});else setLoad(j.error==='signin'?{state:'signin'}:{state:'error'})})
   .catch(()=>{if(live)setLoad({state:'error'})});
  return()=>{live=false};
 },[st]);
 return {st,load,setLoad};
}

/** LinkedIn's "profile strength": what is filled. */
function strength(core:Core,x:ProfileExtras){
 const items=[['รูปแบบการเล่น / ตำแหน่ง',x.positions.length>0||!!core.positionDetail||core.position==='GK'],['ทักษะ 3 อย่างขึ้นไป',x.skills.length>=3],['เส้นทางฟุตบอล',x.career.length>0||!!core.official],['จังหวัดที่อยู่',!!core.province],['คลิปไฮไลต์',x.clips.length>0||core.videos.length>0],['เกี่ยวกับตัวเอง',!!core.bio],['ส่วนสูงและเท้าถนัด',!!core.heightCm&&!!core.foot],['รางวัลหรือการศึกษา',x.awards.length>0]] as const;
 return {done:items.filter(i=>i[1]).length,total:items.length,missing:items.filter(i=>!i[1]).map(i=>i[0])};
}

export function MeEditor(){
 const {st,load,setLoad}=useMe();
 const [open,setOpen]=useState<Section|null>(null);
 const [draft,setDraft]=useState<ProfileExtras>(emptyExtras());
 const [saving,setSaving]=useState(false),[note,setNote]=useState<{ok:boolean;text:string}|null>(null);
 if(load.state==='loading')return <main className="me-page"><p className="me-muted">กำลังโหลด…</p></main>;
 if(load.state==='off')return <main className="me-page"><section className="me-card"><h1>โปรไฟล์ของฉัน</h1><p className="me-muted">ตอนนี้เว็บนี้ยังเข้าสู่ระบบไม่ได้</p></section></main>;
 if(load.state==='error')return <main className="me-page"><section className="me-card"><h1>โปรไฟล์ของฉัน</h1><p className="me-muted">โหลดไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง</p></section></main>;
 if(load.state==='signin')return <main className="me-page"><JoinCard>{st?<SignIn st={st} next="/me"/>:null}<p>เราเก็บแค่อีเมลกับชื่อ เพื่อให้มีแค่คุณที่แก้โปรไฟล์ได้</p></JoinCard></main>;
 const {core,extras}=load,views=load.views??[];
 if(!core)return <main className="me-page"><section className="me-card me-start"><h1>สร้างโปรไฟล์นักเตะของคุณ</h1>
  <p className="me-muted">เริ่มจากข้อมูลหลัก (ชื่อ วันเกิด ตำแหน่ง ช่องทางติดต่อ) ใช้เวลาประมาณ 2 นาที จากนั้นกลับมาหน้านี้เพื่อเพิ่มคลิป ทักษะ และเส้นทางฟุตบอล</p>
  <div className="me-two"><a className="me-btn" href="/find-team">เริ่มสร้างโปรไฟล์</a></div><p className="me-hint">ผู้ปกครองลงให้ลูกได้ โดยเลือก “ฉันเป็นพ่อแม่ ฝากให้ลูก” ในฟอร์ม</p></section><MyTeams/><AccountLink/></main>;

 // Owner 20 Dec 2026: no extra limits for under-18s (MINOR_PRIVACY off); a child's profile edits like an adult's.
 const minor=core.minor&&MINOR_PRIVACY;
 const s=strength(core,extras);
 const edit=(k:Section)=>{setDraft({...structuredClone(extras),career:extras.career.map(c=>({...c,from:yearTh(c.from),to:yearTh(c.to)})),awards:extras.awards.map(a=>({...a,year:yearTh(a.year)}))});setOpen(k);setNote(null)};
 const save=async()=>{if(saving)return;setSaving(true);setNote(null);
  try{const r=await fetch('/api/network/profile',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({extras:draft})});const j=await r.json().catch(()=>({}));
   if(j.ok){setLoad({...load,extras:{...emptyExtras(),...j.extras}});setOpen(null);setNote({ok:true,text:'บันทึกแล้ว'})}else setNote({ok:false,text:ERR[j.error]??ERR.store})}
  catch{setNote({ok:false,text:ERR.store})}finally{setSaving(false)}};
 const seekAction=async(action:'show'|'stop'|'found')=>{if(saving)return;setSaving(true);setNote(null);
  try{const r=await fetch('/api/seeking/mine',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action})});const j=await r.json().catch(()=>({}));
   if(j.ok&&j.profile){setLoad({...load,core:{...core,status:j.profile.status,expiresAt:j.profile.expiresAt}});setNote({ok:true,text:'บันทึกแล้ว'})}else setNote({ok:false,text:ERR[j.error]??ERR.store})}
  catch{setNote({ok:false,text:ERR.store})}finally{setSaving(false)}};
 const hidden=core.status==='hidden',seeking=core.status==='active'&&core.expiresAt>Date.now();
 const card=(k:Section,title:string,view:ReactNode,form:ReactNode,hint?:string)=><section className="me-card" aria-labelledby={`me-${k}`}>
  <header><h2 id={`me-${k}`}>{title}</h2>{open===k?null:<button type="button" className="me-pencil" onClick={()=>edit(k)} aria-label={`แก้ ${title}`}><Pencil size={16} aria-hidden/></button>}</header>
  {open===k?<div className="me-form">{hint?<p className="me-hint">{hint}</p>:null}{form}<div className="me-actions"><button type="button" className="me-btn" disabled={saving} onClick={()=>void save()}>{saving?'กำลังบันทึก…':'บันทึก'}</button><button type="button" className="me-btn ghost" disabled={saving} onClick={()=>setOpen(null)}>ยกเลิก</button></div></div>:view}
 </section>;
 const set=(p:Partial<ProfileExtras>)=>setDraft(d=>({...d,...p}));
 const empty=<p className="me-muted">ยังไม่ได้ใส่</p>;

 return <main className="me-page">
  <section className="me-card me-top">
   <div><p className="me-kicker">{core.filledBy==='parent'?'โปรไฟล์ที่ผู้ปกครองดูแล':'โปรไฟล์ของฉัน'}</p><h1>{core.name}</h1>
    <p className="me-muted">{[core.age!==null?`${core.age} ปี`:'',core.province,core.official?`${core.official.club} · ${core.official.league}`:''].filter(Boolean).join(' · ')}</p></div>
   <MePhoto name={core.name} initial={load.photo??null} ready={!!load.photoReady} kid={core.filledBy==='parent'||(core.age!==null&&core.age<18)}/>
   <div className="me-two"><a className="me-btn" href={`/p/${core.id}`}><ExternalLink size={15} aria-hidden/>ดูโปรไฟล์ที่คนอื่นเห็น</a><a className="me-btn ghost" href="/find-team"><Pencil size={15} aria-hidden/>แก้ข้อมูลหลักและช่องทางติดต่อ</a></div>
   <div className="me-meter" aria-label={`ความครบของโปรไฟล์ ${s.done} จาก ${s.total}`}><div><b>ความครบของโปรไฟล์</b><span>{s.done}/{s.total}</span></div><i><em style={{width:`${Math.round(s.done/s.total*100)}%`}}/></i>
    {s.missing.length?<p className="me-muted">ยังขาด: {s.missing.join(' · ')}</p>:<p className="me-muted">ครบแล้ว ทีมจะเห็นข้อมูลของคุณเต็มที่</p>}</div>
   <div className="me-stats"><a href="#me-views"><b>{views.length}</b><span>คนดูโปรไฟล์ 30 วัน</span></a><a href="/network"><b>ติดตาม</b><span>คนที่ฉันติดตาม</span></a></div>
   {note?<p className={'me-note'+(note.ok?' ok':'')} role="status">{note.ok?<Check size={15} aria-hidden/>:null}{note.text}</p>:null}
  </section>

  {card('basics','ชื่อเล่นและตำแหน่ง',
   <><p>{extras.nickname?`“${extras.nickname}”`:<span className="me-muted">ไม่มีชื่อเล่น</span>}</p>{extras.positions.length?<ul className="me-chips">{extras.positions.map((p,i)=><li key={p} className={i===0?'on':''}>{sport.positions.find(x=>x.id===p)?.th??p}{i===0?' (หลัก)':''}</li>)}</ul>:core.positionDetail?<ul className="me-chips"><li className="on">{core.positionDetail} (หลัก)</li>{core.secondPosition?<li>{core.secondPosition}</li>:null}</ul>:<p className="me-muted">ยังไม่ได้เลือกตำแหน่งละเอียด (ตอนนี้ใช้ตำแหน่งจากข้อมูลหลัก)</p>}</>,
   <><label className="me-field"><span>ชื่อเล่น</span><input value={draft.nickname} maxLength={30} onChange={e=>set({nickname:e.target.value})} placeholder="เช่น ต้น"/></label>
    <fieldset className="me-field"><legend>ตำแหน่ง เลือกได้ {LIMITS.positions} ตำแหน่ง (อันแรก = ตำแหน่งหลัก)</legend><div className="me-pick">{sport.positions.map(p=>{const i=draft.positions.indexOf(p.id);return <button type="button" key={p.id} aria-pressed={i>=0} className={i===0?'main':''} onClick={()=>set({positions:i>=0?draft.positions.filter(x=>x!==p.id):[...draft.positions,p.id].slice(0,LIMITS.positions)})}>{p.th}</button>})}</div></fieldset></>)}

  {card('skills','ทักษะ',
   extras.skills.length?<ul className="me-chips">{extras.skills.map(x=><li key={x}>{x}</li>)}</ul>:empty,
   <SkillsForm value={draft.skills} onChange={skills=>set({skills})}/>,`เลือกได้ ${LIMITS.skills} อย่าง`)}

  {card('career',minor?'เส้นทางฟุตบอล':'เส้นทางค้าแข้ง',
   extras.career.length?<ol className="me-list">{extras.career.map((c,i)=><li key={i}><b>{c.team}</b><span>{[c.from?`${yearTh(c.from)}–${c.to?yearTh(c.to):'ปัจจุบัน'}`:'',sport.levels.find(l=>l.id===c.level)?.th,c.note].filter(Boolean).join(' · ')}</span></li>)}</ol>:empty,
   <Rows rows={draft.career} max={LIMITS.career} add={()=>set({career:[...draft.career,{team:'',level:'',from:'',to:'',note:''}]})} remove={i=>set({career:draft.career.filter((_,j)=>j!==i)})} addLabel="เพิ่มทีม"
    row={(c,i)=>{const up=(p:Partial<typeof c>)=>set({career:draft.career.map((x,j)=>j===i?{...x,...p}:x)});return <>
     <label className="me-field wide"><span>ทีม / สโมสร / อะคาเดมี</span><input value={c.team} maxLength={60} onChange={e=>up({team:e.target.value})}/></label>
     <label className="me-field"><span>ระดับ</span><select value={c.level} onChange={e=>up({level:e.target.value})}><option value="">—</option>{sport.levels.map(l=><option key={l.id} value={l.id}>{l.th}</option>)}</select></label>
     <label className="me-field small"><span>ปีที่เริ่ม (พ.ศ.)</span><input inputMode="numeric" value={c.from} maxLength={4} placeholder="2565" onChange={e=>up({from:e.target.value.replace(/\D/g,'')})}/></label>
     <label className="me-field small"><span>ปีที่ออก (ว่าง = ปัจจุบัน)</span><input inputMode="numeric" value={c.to} maxLength={4} onChange={e=>up({to:e.target.value.replace(/\D/g,'')})}/></label>
     <label className="me-field wide"><span>หมายเหตุ</span><input value={c.note} maxLength={120} placeholder="เช่น กัปตันทีม, ตัวจริง 20 นัด" onChange={e=>up({note:e.target.value})}/></label></>}}/>,
   minor?'ใส่ชื่อทีมหรืออะคาเดมีได้ แต่ไม่ต้องใส่ชื่อโรงเรียน เพื่อความปลอดภัยของน้อง':'ทีมที่เป็นข้อมูลทางการไทยลีกจะขึ้นให้เองพร้อมป้าย "ทางการ"')}

  {card('awards','รางวัลและการศึกษา',
   extras.awards.length?<ul className="me-list">{extras.awards.map((a,i)=><li key={i}><b>{a.title}</b><span>{yearTh(a.year)}</span></li>)}</ul>:empty,
   <Rows rows={draft.awards} max={LIMITS.awards} add={()=>set({awards:[...draft.awards,{title:'',year:''}]})} remove={i=>set({awards:draft.awards.filter((_,j)=>j!==i)})} addLabel="เพิ่มรางวัล"
    row={(a,i)=>{const up=(p:Partial<typeof a>)=>set({awards:draft.awards.map((x,j)=>j===i?{...x,...p}:x)});return <>
     <label className="me-field wide"><span>รางวัล / ทุน / ใบรับรอง</span><input value={a.title} maxLength={80} placeholder="เช่น ดาวซัลโวรายการ…" onChange={e=>up({title:e.target.value})}/></label>
     <label className="me-field small"><span>ปี (พ.ศ.)</span><input inputMode="numeric" value={a.year} maxLength={4} onChange={e=>up({year:e.target.value.replace(/\D/g,'')})}/></label></>}}/>)}

  {card('clips','คลิปไฮไลต์',
   extras.clips.length?<ol className="me-list">{extras.clips.map((c,i)=><li key={i}><b>{c.title||`คลิปที่ ${i+1}`}{i===0?' (ปักหมุด)':''}</b><span>{c.url}</span></li>)}</ol>:<p className="me-muted">{core.videos.length?`ใช้คลิปจากข้อมูลหลัก ${core.videos.length} คลิป`:'ยังไม่มีคลิป'}</p>,
   <Rows rows={draft.clips} max={LIMITS.clips} add={()=>set({clips:[...draft.clips,{url:'',title:'',note:''}]})} remove={i=>set({clips:draft.clips.filter((_,j)=>j!==i)})} addLabel="เพิ่มคลิป"
    row={(c,i)=>{const up=(p:Partial<typeof c>)=>set({clips:draft.clips.map((x,j)=>j===i?{...x,...p}:x)});return <>
     <label className="me-field wide"><span>ลิงก์คลิป{i===0?' (คลิปแรกจะถูกปักหมุดไว้บนสุด)':''}</span><input type="url" value={c.url} maxLength={300} placeholder="https://youtube.com/…" onChange={e=>up({url:e.target.value})}/></label>
     <label className="me-field"><span>ชื่อคลิป</span><input value={c.title} maxLength={60} placeholder="เช่น ไฮไลต์ฤดูกาล 2569" onChange={e=>up({title:e.target.value})}/></label>
     <label className="me-field"><span>รายละเอียด</span><input value={c.note} maxLength={80} placeholder="เช่น นัดเจอทีม…" onChange={e=>up({note:e.target.value})}/></label></>}}/>,
   `ใส่ได้ ${LIMITS.clips} คลิป จาก YouTube, TikTok หรือ Facebook เว็บเราเปิดคลิปจากที่นั่น ไม่ได้เก็บไฟล์เอง`+(minor?' · คลิปของน้องดูได้เฉพาะคนที่เข้าสู่ระบบ':''))}

  {minor?null:card('links','ช่องทางของนักเตะ',
   extras.links.length?<ul className="me-chips">{extras.links.map(l=><li key={l.url}>{LINK_NAME[l.kind]}</li>)}</ul>:empty,
   <Rows rows={draft.links} max={LIMITS.links} add={()=>set({links:[...draft.links,{kind:'facebook',url:''}]})} remove={i=>set({links:draft.links.filter((_,j)=>j!==i)})} addLabel="เพิ่มช่องทาง"
    row={(l,i)=>{const up=(p:Partial<typeof l>)=>set({links:draft.links.map((x,j)=>j===i?{...x,...p}:x)});return <>
     <label className="me-field small"><span>เว็บ</span><select value={l.kind} onChange={e=>up({kind:e.target.value as typeof l.kind})}>{LINK_KINDS.map(k=><option key={k} value={k}>{LINK_NAME[k]}</option>)}</select></label>
     <label className="me-field wide"><span>ลิงก์หน้าของคุณ</span><input type="url" value={l.url} maxLength={300} onChange={e=>up({url:e.target.value})}/></label></>}}/>,
   'ทุกคนที่เปิดโปรไฟล์จะเห็นลิงก์เหล่านี้ ส่วนเบอร์โทรและ LINE ยังเห็นเฉพาะคนที่เข้าสู่ระบบเหมือนเดิม')}

  <section className="me-card" aria-labelledby="me-privacy"><header><h2 id="me-privacy">การมองเห็นและสถานะหาทีม</h2></header>
   <div className="me-row"><div><b>{seeking?'● กำลังเปิดหาทีม':hidden?'โปรไฟล์ถูกซ่อนอยู่':'ไม่ได้เปิดหาทีม'}</b><p className="me-muted">{seeking?`ทีมเห็นปุ่มติดต่อ ถึง ${new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',year:'numeric'}).format(core.expiresAt)}`:hidden?'คนอื่นเปิดดูโปรไฟล์ไม่ได้ และคุณโพสต์ไม่ได้จนกว่าจะแสดงอีกครั้ง':'โปรไฟล์ยังเปิดดูได้ แต่ไม่มีปุ่มติดต่อและไม่ขึ้นในรายชื่อนักเตะหาทีม'}</p></div>
    {seeking?<div className="me-two"><button type="button" className="me-btn ghost" disabled={saving} onClick={()=>void seekAction('found')}>ได้ทีมแล้ว</button><button type="button" className="me-btn ghost" disabled={saving} onClick={()=>void seekAction('stop')}>ปิดหาทีม</button></div>
     :<button type="button" className="me-btn" disabled={saving} onClick={()=>void seekAction('show')}>{hidden?'แสดงโปรไฟล์และเปิดหาทีม 60 วัน':'เปิดหาทีม 60 วัน'}</button>}</div>
   <div className="me-row"><div><b>แสดงในฟีด</b><p className="me-muted">{extras.inFeed?'การเปิดหาทีมของคุณขึ้นในฟีดนักเตะ':'ไม่ขึ้นในฟีด (คนยังเปิดโปรไฟล์จากลิงก์ได้)'}</p></div>
    <button type="button" className="me-switch" role="switch" aria-checked={extras.inFeed} disabled={saving} onClick={async()=>{if(saving)return;setSaving(true);setNote(null);
     try{const r=await fetch('/api/network/profile',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({extras:{...extras,inFeed:!extras.inFeed}})});const j=await r.json().catch(()=>({}));
      if(j.ok){setLoad({...load,extras:{...emptyExtras(),...j.extras}});setNote({ok:true,text:'บันทึกแล้ว'})}else setNote({ok:false,text:ERR[j.error]??ERR.store})}catch{setNote({ok:false,text:ERR.store})}finally{setSaving(false)}}}><span/></button></div>
   {minor?<p className="me-hint">โปรไฟล์ของน้อง: ไม่แสดงนามสกุลเต็ม ไม่มีรูปหน้า ไม่มีชื่อโรงเรียน และทีมต้องขอผ่านผู้ปกครองทุกครั้ง</p>:null}
  </section>
  {minor?<ParentAsks handle={core.id}/>:null}
  <MyTeams/>
  <section className="me-card" id="me-views" aria-labelledby="me-views-h"><header><h2 id="me-views-h">ใครดูโปรไฟล์ของฉัน <small className="me-muted">30 วัน</small></h2></header>
   {views.length?<ul className="me-list">{views.map((v,i)=><li key={i}><b>{v.handle?<a href={`/p/${v.handle}`}>{v.name}</a>:v.name}</b><span>{new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}).format(v.at)}</span></li>)}</ul>
    :<p className="me-muted">ยังไม่มีใครที่เข้าสู่ระบบเปิดดู (คนที่ไม่ได้เข้าสู่ระบบจะไม่ถูกนับ)</p>}
   {minor?<p className="me-hint">ผู้ปกครองเห็นรายชื่อคนที่เปิดดูโปรไฟล์ของน้องได้ที่นี่ ถ้าเจอคนที่ไม่น่าไว้ใจ แจ้งเราได้ทันที</p>:null}
  </section>
  <AccountLink/>
  <a className="me-back" href="/feed">กลับไปที่ฟีด <ChevronRight size={15} aria-hidden/></a>
 </main>;
}

function SkillsForm({value,onChange}:{value:string[];onChange:(v:string[])=>void}){
 const [own,setOwn]=useState('');
 const toggle=(x:string)=>onChange(value.includes(x)?value.filter(v=>v!==x):[...value,x].slice(0,LIMITS.skills));
 const extra=value.filter(v=>!SKILL_IDEAS.includes(v));
 return <><div className="me-pick">{[...SKILL_IDEAS,...extra].map(x=><button type="button" key={x} aria-pressed={value.includes(x)} onClick={()=>toggle(x)}>{x}</button>)}</div>
  <div className="me-add"><input value={own} maxLength={30} placeholder="ทักษะอื่น พิมพ์เอง" onChange={e=>setOwn(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(own.trim()){toggle(own.trim());setOwn('')}}}}/><button type="button" className="me-btn ghost" onClick={()=>{if(own.trim()){toggle(own.trim());setOwn('')}}}><Plus size={15} aria-hidden/>เพิ่ม</button></div></>;
}

function Rows<T>({rows,row,add,remove,max,addLabel}:{rows:T[];row:(r:T,i:number)=>ReactNode;add:()=>void;remove:(i:number)=>void;max:number;addLabel:string}){
 return <>{rows.map((r,i)=><div key={i} className="me-rowform">{row(r,i)}<button type="button" className="me-del" onClick={()=>remove(i)} aria-label="ลบรายการนี้"><Trash2 size={16} aria-hidden/></button></div>)}
  {rows.length<max?<button type="button" className="me-btn ghost me-addrow" onClick={add}><Plus size={15} aria-hidden/>{addLabel}</button>:null}</>;
}
