"use client";
// Back office › Overview (22 Dec 2026): the players network at a glance, in Thai like the network itself. League data
// has its own page (/admin/league).
import { useState, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { AdminHeader } from "./admin-shell";
import { readNoTrack, setNoTrack, subscribeNoTrack } from "./no-track";
import { useI18n } from "./i18n";
import { QUOTA_WARN } from "@/application/usage";
import type { GrowthRow, LatestRow, NetworkVisits } from "@/application/players-network-admin";

export type HomeData = {
  /** null = could not be read */ todo: { report: number | null; tick: number | null; held: number | null; feedback: number | null };
  growth: GrowthRow[] | null; latest: LatestRow[] | null; visits: NetworkVisits | null; now: number;
  ready: { alerts: boolean; signIn: boolean; photos: boolean; mail: { on: boolean; today: number; cap: number } | null; quota: { commands: number | null; bytes: number | null } | null };
};
const num = (n: number) => n.toLocaleString("en");
const when = (ms: number) => new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);

export function AdminHome({ data, live, sample, canSample }: { data: HomeData; live: boolean; sample: boolean; canSample: boolean }) {
  const { t } = useI18n(), { todo, growth, latest, visits, ready } = data;
  const all = (id: string) => growth?.find(g => g.id === id);
  const empty = !!growth && ["players", "teams", "listings"].every(id => !all(id)?.all);
  const todos = [["report", "รายงานจากผู้ใช้", "/admin/network?tab=queue"], ["tick", "ทีมขอติ๊กฟ้า", "/admin/network?tab=queue"], ["held", "ประกาศรอยืนยันทีม", "/admin/network?tab=queue"], ["feedback", "ความเห็นที่ยังไม่ได้จัดการ", "/admin/feedback"]] as const;
  const nothing = todos.every(([id]) => todo[id] === 0), unread = todos.some(([id]) => todo[id] === null);
  return <div className="adm-page adm-h">
    <AdminHeader title="Overview" note="เว็บหาทีมวันนี้: งานที่รอ คนเข้า การสมัคร และความพร้อมของระบบ">
      {canSample && <a className="adm-btn" href={sample ? "/admin" : "/admin?sample=1"}>{sample ? "กลับไปข้อมูลจริง" : "ดูด้วยข้อมูลตัวอย่าง"}</a>}
    </AdminHeader>
    {sample && <p className="adm-n-sample">ข้อมูลตัวอย่างจากนักเตะสมมติ 1,000 คน มีเฉพาะเว็บทดลอง (ความเห็นและความพร้อมของระบบเป็นของจริง)</p>}

    <section className="adm-h-col" aria-label="รอจัดการ">
      <div className="adm-h-todo">{todos.map(([id, label, href]) => <a key={id} href={href + (sample && id !== "feedback" ? "&sample=1" : "")} data-hot={todo[id] ? "" : undefined}><strong>{todo[id] === null ? "—" : num(todo[id]!)}</strong>{label}</a>)}</div>
      {nothing && <p className="adm-h-note">ตอนนี้ไม่มีอะไรรอจัดการ</p>}
      {unread && <p className="adm-h-note">ช่องที่เป็น — คืออ่านจากฐานข้อมูลไม่ได้ในตอนนี้ ลองเปิดหน้านี้ใหม่</p>}
    </section>

    {empty && <section className="adm-card adm-h-empty"><h2>ยังไม่มีใครลงโปรไฟล์ ทีม หรือประกาศ</h2>
      <p>ตัวเลขด้านล่างจึงเป็น 0 เมื่อมีคนสมัครจะขึ้นที่นี่เอง ลิงก์ที่ใช้ชวนคน: นักเตะและผู้ปกครองส่ง <a href="/find-team">/find-team</a> ทีมส่ง <a href="/o/new">/o/new</a></p></section>}

    <div className="adm-h-cols">
      <div className="adm-h-col">
        <section className="adm-card"><div className="adm-h-head"><h2>การสมัครและการใช้งาน</h2><a href="/admin/network?tab=growth">ดูทั้งหมด</a></div>
          {growth ? <table className="adm-table adm-n-growth"><thead><tr><th /><th className="num">วันนี้</th><th className="num">7 วัน</th><th className="num">ทั้งหมด</th></tr></thead>
            <tbody>{growth.map(g => <tr key={g.id}><th scope="row">{g.label}</th><td className="num">{num(g.today)}</td><td className="num">{num(g.week)}</td><td className="num">{num(g.all)}</td></tr>)}</tbody></table> : <p>อ่านข้อมูลไม่ได้ในตอนนี้ ลองเปิดหน้านี้ใหม่</p>}
        </section>
        <section className="adm-card"><div className="adm-h-head"><h2>เข้ามาใหม่ล่าสุด</h2><a href="/admin/network?tab=players">นักเตะทั้งหมด</a></div>
          {latest?.length ? <ul className="adm-h-new">{latest.map(r => <li key={r.key}><span className="adm-n-tag">{r.kind}</span><div>{r.href && !sample ? <a href={r.href} target="_blank" rel="noreferrer">{r.title}</a> : r.title}<small>{r.sub}</small></div><time>{when(r.at)}</time></li>)}</ul> : <p className="adm-h-note">{latest ? "ยังไม่มี" : "อ่านข้อมูลไม่ได้ในตอนนี้"}</p>}
        </section>
      </div>
      <div className="adm-h-col">
        <Visits visits={visits} newPlayers={live || sample ? all("players")?.week ?? null : null} live={live || sample} section={s => t(s)} />
        <Ready ready={ready} live={live} />
      </div>
    </div>
  </div>;
}

function Visits({ visits: v, newPlayers, live, section }: { visits: NetworkVisits | null; newPlayers: number | null; live: boolean; section: (s: string) => string }) {
  if (!v) return <section className="adm-card"><h2>คนเข้าเว็บหาทีม</h2><p className="adm-h-note">ยังอ่านจำนวนคนเข้าไม่ได้ในตอนนี้</p></section>;
  const steps: [string, number, string][] = [["เปิดเว็บหาทีม", v.week.visitors, `วันนี้ ${num(v.today.visitors)}`], ["ไปถึงหน้าโปรไฟล์ฉันหรือฟอร์ม", v.week.profile, `วันนี้ ${num(v.today.profile)}`], ...(newPlayers === null ? [] : [["ลงโปรไฟล์สำเร็จ", newPlayers, ""] as [string, number, string]])];
  return <section className="adm-card"><div className="adm-h-head"><h2>คนเข้าเว็บหาทีม <small>7 วัน</small></h2><a href="/admin/usage?days=7">ดูละเอียด</a></div>
    {!live && <p className="adm-h-note">ตัวเลขคนเข้าเป็นของเว็บจริง เว็บทดลองไม่นับคนเข้า</p>}
    <ol className="adm-h-steps">{steps.map(([label, n, sub]) => <li key={label}><span>{label} {sub && <small>({sub})</small>}</span><b>{num(n)} คน</b><span className="adm-h-bar" aria-hidden><i style={{ width: `${v.week.visitors ? Math.min(100, n / v.week.visitors * 100) : 0}%` }} /></span></li>)}</ol>
    {v.pages.length > 0 && <table className="adm-table"><thead><tr><th>หน้า</th><th className="num">เปิด</th><th className="num">คน</th></tr></thead><tbody>{v.pages.slice(0, 8).map(p => <tr key={p.section}><td>{section(p.section)}</td><td className="num">{num(p.views)}</td><td className="num">{num(p.visitors)}</td></tr>)}</tbody></table>}
    <p className="adm-h-note">นับเป็นเบราว์เซอร์ ไม่ใช่ชื่อคน{v.phone === null ? "" : ` · ทั้งเว็บใช้มือถือ ${v.phone}%`}{v.bots ? ` · ตัดบอตออกแล้ว ${num(v.bots)}` : ""}</p>
  </section>;
}

function Ready({ ready, live }: { ready: HomeData["ready"]; live: boolean }) {
  const noTrack = useSyncExternalStore(subscribeNoTrack, readNoTrack, () => null);
  const [test, setTest] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const send = async () => { setTest("sending"); const r = await fetch("/api/admin/alert-test", { method: "POST" }).catch(() => null); setTest(r?.ok ? "sent" : "failed"); };
  const [mailTest, setMailTest] = useState<"idle" | "sending" | "sent" | "signin" | "failed">("idle");
  const sendMail = async () => { setMailTest("sending"); const r = await fetch("/api/admin/mail-test", { method: "POST" }).catch(() => null); setMailTest(r?.ok ? "sent" : r?.status === 401 ? "signin" : "failed"); };
  const mail = ready.mail;
  const q = ready.quota, share = q ? Math.max(q.commands ?? 0, q.bytes ?? 0) : null, known = q && (q.commands !== null || q.bytes !== null);
  return <section className="adm-card"><h2>ความพร้อมของระบบ <small>{live ? "เว็บจริง" : "เว็บทดลอง (เว็บจริงตั้งค่าแยกกัน)"}</small></h2>
    <ul className="adm-h-ready">
      <Row ok={ready.alerts} title="แจ้งเตือนเข้ามือถือ" note={test === "sent" ? "ส่งแล้ว ดูที่มือถือได้เลย" : test === "failed" ? "ส่งไม่สำเร็จ ลองใหม่ หรือตรวจชื่อหัวข้อใน Vercel" : ready.alerts ? "รายงาน ขอติ๊กฟ้า นักเตะ ทีม และประกาศใหม่" : "ยังไม่ได้ตั้งค่า ต้องเปิดหลังบ้านดูเองว่ามีอะไรใหม่"}
        action={ready.alerts && <button type="button" disabled={test === "sending"} onClick={send}>ส่งทดสอบ</button>}>
        {!ready.alerts && <details><summary>วิธีเปิดแจ้งเตือน</summary><ol>
          <li>ลงแอป ntfy ในมือถือ (ฟรี มีทั้ง iPhone และ Android)</li>
          <li>กด + ในแอป แล้วตั้งชื่อหัวข้อที่เดายาก เช่น ตัวอักษรกับตัวเลขปนกัน 20 ตัว ใครรู้ชื่อก็อ่านได้</li>
          <li>ใน Vercel เปิด Settings › Environment Variables เพิ่ม NTFY_TOPIC ใส่ชื่อหัวข้อเดียวกัน เลือก Production</li>
          <li>กด Redeploy แล้วกลับมาหน้านี้ กดส่งทดสอบ</li></ol></details>}</Row>
      <Row ok={!!mail?.on} title="อีเมลแจ้งเตือนสมาชิก" note={mailTest === "sent" ? "ส่งแล้ว ดูใน Gmail ของคุณ (ถ้าไม่เจอ ดูในสแปม)" : mailTest === "signin" ? "เข้าสู่ระบบด้วย Google ในหน้าเว็บก่อน แล้วกลับมากดใหม่" : mailTest === "failed" ? "ส่งไม่สำเร็จ ตรวจว่าโดเมนใน Resend ขึ้น Verified แล้ว" : mail?.on ? `วันนี้ส่ง ${num(mail.today)} จาก ${num(mail.cap)} ฉบับ${mail.today >= mail.cap ? " เต็มแล้ว ที่เหลือส่งพรุ่งนี้เช้า" : ""}` : mail ? "ยังไม่ได้ตั้งค่า นักเตะและทีมจะรู้ว่ามีคนสนใจเมื่อเปิดเว็บเองเท่านั้น" : "ยังอ่านไม่ได้"}
        action={mail?.on && <button type="button" disabled={mailTest === "sending"} onClick={sendMail}>ส่งทดสอบ</button>}>
        {mail && !mail.on && <details><summary>วิธีเปิดอีเมลแจ้งเตือน</summary><ol>
          <li>ใน Vercel เปิด Marketplace ค้นหา Resend แล้วกด Install เลือกแพ็กฟรี (ส่งได้วันละ 100 ฉบับ)</li>
          <li>ต่อกับโปรเจกต์ project-gm แล้วเพิ่มโดเมน projectgmdata.com ใน Resend รอจนขึ้น Verified</li>
          <li>ตรวจใน Settings › Environment Variables ว่ามี RESEND_API_KEY แล้วกด Redeploy</li>
          <li>กลับมาหน้านี้ กดส่งทดสอบ อีเมลจะเข้า Gmail ที่คุณใช้เข้าสู่ระบบ</li></ol></details>}</Row>
      <Row ok={ready.signIn} title="เข้าสู่ระบบด้วย Google" note={ready.signIn ? "ตั้งค่าแล้ว" : "ยังไม่ได้ตั้งค่า คนจะลงโปรไฟล์ไม่ได้"} />
      <Row ok={ready.photos} title="อัปโหลดรูปนักเตะ" note={ready.photos ? "ตั้งค่าแล้ว" : "ยังไม่ได้ต่อที่เก็บรูป"} />
      <Row ok={!!known && share! < QUOTA_WARN} title="ฐานข้อมูลฟรีเดือนนี้" note={known ? `ใช้ไป ${share}%` : "ยังอ่านไม่ได้"} />
      <Row ok={noTrack !== false} title="เบราว์เซอร์นี้" note={noTrack === false ? "การเข้าเว็บของคุณถูกนับรวมกับคนอื่นอยู่" : "ไม่นับการเข้าเว็บของคุณ"}
        action={noTrack !== null && <button type="button" onClick={() => setNoTrack(!noTrack)}>{noTrack ? "กลับมานับ" : "ไม่ต้องนับ"}</button>} />
    </ul></section>;
}

function Row({ ok, title, note, action, children }: { ok: boolean; title: string; note: string; action?: React.ReactNode; children?: React.ReactNode }) {
  return <li data-bad={ok ? undefined : ""}>{ok ? <CircleCheck size={18} aria-label="พร้อม" /> : <CircleAlert size={18} aria-label="ต้องดู" />}<div><b>{title}</b><small role="status">{note}</small></div>{action || <span />}{children}</li>;
}
