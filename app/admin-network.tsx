"use client";
// Back office › Players network (sprint 5, 20 Dec 2026): team pages (blue tick requests first) and every report about
// posts, comments, team pages and listings. Thai, like the network itself.
import { useState } from "react";
import { AdminHeader } from "./admin-shell";
import type { NetworkAdminReport } from "@/application/players-network-admin.server";

const when = (ms: number) => new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(ms);

export function AdminNetworkView({ initial, error }: { initial: NetworkAdminReport | null; error: string | null }) {
  const [report, setReport] = useState(initial), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(error);
  const act = async (id: string, action: string, comment?: string) => {
    if (action.startsWith("delete") && !window.confirm("ลบรายการนี้? ย้อนกลับไม่ได้")) return;
    setBusy(true); setProblem(null);
    const r = await fetch("/api/admin/network", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action, comment }) }).catch(() => null);
    const d = r ? await r.json().catch(() => null) as { ok?: boolean; report?: NetworkAdminReport } | null : null;
    setBusy(false);
    if (!d?.ok || !d.report) { setProblem("บันทึกไม่สำเร็จ ลองอีกครั้ง"); return; }
    setReport(d.report);
  };
  const head = <AdminHeader title="Players network" note="หน้าทีม (ติ๊กฟ้า) และรายงานจากผู้ใช้ ทีมไทยลีกและประกาศรับเด็กอายุต่ำกว่า 18 ปีจะขึ้นหน้าหางานหลังกดยืนยันทีมเท่านั้น" />;
  if (!report) return <div className="adm-page">{head}<section className="adm-card"><p role="alert">{problem ?? "โหลดไม่สำเร็จ"}</p></section></div>;
  return <div className="adm-page">{head}
    {problem ? <p role="alert">{problem}</p> : null}
    <section className="adm-card"><h2>ทีม <small>{report.teams.length} ทีม · ขอติ๊กฟ้า {report.asks}</small></h2>
      {!report.teams.length ? <p className="adm-foot">ยังไม่มีหน้าทีม</p> :
        <div className="adm-scroll"><table className="adm-table"><thead><tr><th>ทีม</th><th>สถานะ</th><th>คำขอติ๊กฟ้า / หลักฐาน</th><th>แอดมิน · ติดต่อ</th><th>ประกาศ · นักเตะ · รายงาน</th><th /></tr></thead>
          <tbody>{report.teams.map(t => <tr key={t.id}>
            <th><a href={`/o/${t.id}`} target="_blank" rel="noreferrer">{t.name}</a>{t.verified ? " ✓" : ""}<small>{t.type} · {t.region} · สร้าง {when(t.createdAt)}</small></th>
            <td>{t.status === "active" ? "แสดง" : t.status === "hidden" ? "ซ่อน" : t.status}{t.verified ? " · ยืนยันแล้ว" : " · ยังไม่ยืนยัน"}</td>
            <td>{t.ask && !t.verified ? <>{when(t.ask.at)}<br />{t.ask.note || "—"}</> : "—"}</td>
            <td>{t.admins.map(a => `${a.name} (${a.role})`).join(", ") || "ไม่มีแอดมิน"}<br /><small>{t.contact}</small></td>
            <td>{t.listings} · {t.roster} · {t.reports}</td>
            <td><div className="adm-actions">
              {t.verified ? <button type="button" disabled={busy} onClick={() => act(t.id, "unverify")}>เอาติ๊กออก</button> : <button type="button" disabled={busy} onClick={() => act(t.id, "verify")}>ยืนยัน ✓</button>}
              {t.ask && !t.verified ? <button type="button" disabled={busy} onClick={() => act(t.id, "noask")}>ปฏิเสธคำขอ</button> : null}
              {t.status === "active" ? <button type="button" disabled={busy} onClick={() => act(t.id, "hide")}>ซ่อน</button> : <button type="button" disabled={busy} onClick={() => act(t.id, "show")}>แสดง</button>}
              {t.reports ? <button type="button" disabled={busy} onClick={() => act(t.id, "keep")}>เก็บไว้ (ล้างรายงาน)</button> : null}
              <button type="button" disabled={busy} onClick={() => act(t.id, "delete")}>ลบ</button>
            </div></td></tr>)}</tbody></table></div>}
    </section>
    <section className="adm-card"><h2>รายงานจากผู้ใช้ <small>{report.reports.length} รายการ</small></h2>
      {!report.reports.length ? <p className="adm-foot">ไม่มีรายงาน</p> :
        <div className="adm-scroll"><table className="adm-table"><thead><tr><th>สิ่งที่ถูกรายงาน</th><th>เหตุผล</th><th>จำนวน · ล่าสุด</th><th /></tr></thead>
          <tbody>{report.reports.map(r => <tr key={r.target + (r.comment ?? "")}>
            <th>{r.href ? <a href={r.href} target="_blank" rel="noreferrer">{r.label}</a> : r.label}</th>
            <td>{r.reasons.join(" · ") || "—"}</td><td>{r.count} · {when(r.last)}</td>
            <td><div className="adm-actions">
              <button type="button" disabled={busy} onClick={() => act(r.target, "keep")}>เก็บไว้ (ล้างรายงาน)</button>
              {r.kind === "post" ? <button type="button" disabled={busy} onClick={() => act(r.target, "deletepost", r.comment)}>{r.comment ? "ลบความเห็น" : "ลบโพสต์"}</button> : null}
              {r.kind === "listing" ? <button type="button" disabled={busy} onClick={() => act(r.target, "deletelisting")}>ลบประกาศ</button> : null}
              {r.kind === "team" ? <button type="button" disabled={busy} onClick={() => act(r.target, "hide")}>ซ่อนทีม</button> : null}
              {r.kind === "seek" ? <a href="/admin/seeking">จัดการใน หาทีม</a> : null}
            </div></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
