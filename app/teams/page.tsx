import type { Metadata } from "next";
import { freshen } from "@/application/shared-reads.server";
import { networkMeta } from "@/application/players-network-picture";
import { NetworkLink as Link } from "../network-link";
import { NetworkShell } from "../network-shell";
import { FindTabs } from "../players-network-lists";
import { EmptyStart, TeamShield } from "../network-visuals";
import { TEAM_TYPES } from "@/application/players-network-teams";
import { publicTeams, simTeams, teamSub } from "@/application/players-network-jobs.server";
import { areaLabel, areaParams, inArea, provinceIn, readArea } from "@/application/thai-provinces";
import { AreaSelect } from "../network-area";
import { cookies } from "next/headers";
import { simActive } from "@/application/players-network-sim";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...networkMeta("/teams", "ทีมทั้งหมด · Project GM"), title: "ทีมทั้งหมด · Project GM", robots: { index: false } };

// Every team page (sprint 5), verified first; ?type= one kind, ?q= words in the name or place.
export default async function TeamsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const type = typeof sp.type === "string" && TEAM_TYPES.some(t => t.id === sp.type) ? sp.type : "";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const area = readArea(sp);
  const header = (await cookies()).toString(), sim = simActive(header);
  await freshen(header);
  // Dev only: the made-up crowd's teams after the real ones (players-network-sim.ts), marked "ตัวอย่าง".
  const teams = [...await publicTeams(type, q).catch(() => []), ...(sim ? simTeams(type, q) : [])].filter(t => inArea(area, provinceIn(t.province), t.region));
  const href = (t: string) => { const s = new URLSearchParams(); if (t) s.set("type", t); if (q) s.set("q", q); areaParams(area, s); const x = s.toString(); return `/teams${x ? `?${x}` : ""}`; };
  return <NetworkShell><div className="ls-wrap ls-find"><FindTabs on="teams" /><div className="pn-cols pn-cols2">
    <section className="ls-card" aria-labelledby="tm-all">
      <h1 id="tm-all">ทีม <small>{teams.length} ทีม</small></h1>
      <form action="/teams" className="ls-q" role="search">{type ? <input type="hidden" name="type" value={type} /> : null}{area.prov ? <input type="hidden" name="prov" value={area.prov} /> : null}{area.reg ? <input type="hidden" name="reg" value={area.reg} /> : null}<input name="q" type="search" defaultValue={q} placeholder="ชื่อทีม จังหวัด" aria-label="ค้นหาทีม" /><button type="submit">ค้นหา</button></form>
      <nav className="ls-pills ls-tabs" aria-label="ประเภททีม"><AreaSelect action="/teams" area={area} keep={{ type, q }} /><Link className={`ls-pill${!type ? " on" : ""}`} href={href("")}>ทั้งหมด</Link>{TEAM_TYPES.map(t => <Link key={t.id} className={`ls-pill${type === t.id ? " on" : ""}`} href={href(t.id)}>{t.th}</Link>)}</nav>
      {teams.length ? <ul className="ls-people">{teams.map(t => <li key={t.id}>
        <Link href={`/o/${t.id}`} className="nv-link" aria-hidden tabIndex={-1}><TeamShield name={t.name} /></Link>
        <div className="ls-who"><Link href={`/o/${t.id}`} className="ls-name">{t.name}{t.id.startsWith("t-sim") ? <span className="pn-sample">ตัวอย่าง</span> : null}{t.verified ? <span className="ls-ok" title="ยืนยันแล้ว">✓</span> : <span className="ls-unv">ยังไม่ยืนยัน</span>}</Link>
          <span className="ls-head">{teamSub(t)}</span>{t.about ? <span className="ls-sub">{t.about.slice(0, 90)}</span> : null}</div></li>)}</ul>
        : q || type || areaLabel(area) ? <p className="ls-empty">ไม่พบทีมที่ตรงกับการค้นหา{areaLabel(area) ? ` ใน${areaLabel(area)}` : ""} <Link href="/teams">ดูทีมทั้งหมด</Link></p>
        : <EmptyStart title="ยังไม่มีหน้าทีม" text="สโมสร อะคาเดมี ทีมโรงเรียน ทีมสมัครเล่น และบอลเดินสาย สร้างได้ฟรี" href="/o/new" action="สร้างหน้าทีมแรก" />}
    </section>
    <aside className="pn-side pn-right"><div className="pn-scard"><h2>สร้างหน้าทีมฟรี</h2><p>สโมสร อะคาเดมี ทีมโรงเรียน ทีมมหาลัย ทีมสมัครเล่น และทีมบอลเดินสาย</p><Link className="pn-sbtn" href="/o/new">สร้างหน้าทีม</Link></div></aside>
  </div></div></NetworkShell>;
}
