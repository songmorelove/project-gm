import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { freshen } from "@/application/shared-reads.server";
import { cookies } from "next/headers";
import { NetworkLink as Link } from "../../network-link";
import { NetworkShell } from "../../network-shell";
import { DateBlock } from "../../players-network-lists";
import { TeamViewer } from "../../network-teams";
import { SendTo, TeamShield } from "../../network-visuals";
import { initials } from "@/application/players-network";
import { isTeamId, teamWarning } from "@/application/players-network-teams";
import { dayTh, yearTh } from "@/application/thai-year";
import { pictureMeta, teamPicture } from "@/application/players-network-picture";
import { teamPage, teamSub } from "@/application/players-network-jobs.server";

export const dynamic = "force-dynamic";

/**
 * A team page (LinkedIn's company page, players network sprint 5): any kind of team, from a Thai League club to a
 * บอลเดินสาย team. Public: who the team is, open listings, adult players who confirmed they play here, results the
 * team typed ("แจ้งเอง"). Contact after sign-in. The admins' panel (app/network-teams.tsx) shows only to admins.
 */
export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const h = (await params).handle;
  const p = isTeamId(h) ? await teamPage(h).catch(() => null) : null;
  if (!p) return { title: "Project GM" };
  const title = `${p.team.name} · หน้าทีม · Project GM`, pic = teamPicture(p.team, p.listings.length);
  return { title, ...pictureMeta(`/o/${h}`, `/o/${h}/og`, pic, title, p.team.about.slice(0, 160) || teamSub(p.team)), robots: p.team.verified ? undefined : { index: false } };
}

export default async function TeamPageRoute({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const h = (await params).handle, sp = await searchParams;
  if (!isTeamId(h)) notFound();
  await freshen((await cookies()).toString());
  const page = await teamPage(h).catch(() => null);
  if (!page) notFound();
  const { team: t, listings } = page;
  const warn = teamWarning(t);
  const join = typeof sp.join === "string" ? sp.join.slice(0, 40) : null;
  const links = Object.entries(t.links).filter(([, u]) => u);
  return <NetworkShell><div className="pn-cols pn-cols2 tm-page">
    <div className="tm-main">
      <section className="ls-card tm-hero">
        <span className="tm-cover" aria-hidden />
        <TeamShield name={t.name} />
        <h1>{t.name}{t.verified ? <span className="ls-ok" title="ยืนยันแล้วโดย Project GM">✓</span> : null}</h1>
        <p className="tm-sub">{teamSub(t)}{t.founded ? ` · ก่อตั้ง ${yearTh(t.founded)}` : ""}{t.ground ? ` · สนาม ${t.ground}` : ""}</p>
        {page.hidden ? <p className="tm-warn" role="status">หน้าทีมนี้ถูกซ่อนอยู่ คนทั่วไปไม่เห็นในรายชื่อทีม</p> : null}
        {sp.made === "1" ? <p className="tm-okbox" role="status">สร้างหน้าทีมแล้ว ลงประกาศแรกได้ที่ “จัดการทีม” ด้านล่าง และส่งลิงก์เชิญให้โค้ชคนอื่นมาเป็นแอดมินได้</p> : null}
        {warn ? <p className="tm-warn">{warn}</p> : null}
        {t.id.startsWith("t-sim") ? <><p className="pn-demo">ทีมตัวอย่าง (เฉพาะเว็บ dev): ชื่อทีม คน และผลงานสมมติทั้งหมด</p><div className="tm-acts"><span className="ls-btn" aria-disabled="true" title="ตัวอย่าง">ติดต่อทีม</span></div></>
          : <TeamViewer id={t.id} name={t.name} hasContact={t.hasContact} join={join} />}
        {page.hidden || t.id.startsWith("t-sim") ? null : <SendTo path={`/o/${t.id}`} />}
      </section>
      <section className="ls-card" aria-labelledby="tm-about"><h2 id="tm-about">เกี่ยวกับทีม</h2>
        {t.about ? <p className="tm-pre">{t.about}</p> : <p className="ls-empty">ทีมยังไม่ได้เขียนแนะนำ</p>}
        {links.length ? <p className="tm-links">{links.map(([k, u]) => <a key={k} href={u} target="_blank" rel="noopener noreferrer nofollow">{k === "website" ? "เว็บไซต์" : k[0].toUpperCase() + k.slice(1)}</a>)}</p> : null}
        {t.admins.length ? <p className="tm-small">ดูแลหน้าโดย {t.admins.map(a => `${a.name} (${a.role})`).join(", ")}</p> : null}
      </section>
      <section className="ls-card" aria-labelledby="tm-jobs"><h2 id="tm-jobs">ประกาศที่เปิดรับ <small>{listings.length}</small></h2>
        {listings.length ? <ul className="ls-jobs">{listings.map(l => <li key={l.id}>{l.date ? <DateBlock date={l.date} /> : null}<div className="ls-job"><Link className="ls-title" href={l.href!}>{l.title}</Link>
          <span className="ls-sub">{l.where} · {l.when}</span>
          <span className="ls-tags"><i className={l.kind === "guest" ? "k" : ""}>{l.level}</i><i>{l.positions.join(", ")}</i><i>อายุ {l.ages}</i><i className={l.costWarn ? "w" : "g"}>{l.cost}</i></span>
          <span className="ls-meta">{l.interested} คนสนใจ</span></div></li>)}</ul>
          : <p className="ls-empty">ตอนนี้ยังไม่มีประกาศเปิดรับ</p>}
      </section>
      <section className="ls-card" aria-labelledby="tm-roster"><h2 id="tm-roster">นักเตะในทีม <small>{t.roster.length}</small></h2>
        {t.roster.length ? <ul className="tm-roster">{t.roster.map(r => <li key={r.handle}><Link href={`/p/${r.handle}`}><span className="ls-av" aria-hidden>{initials(r.name)}</span><b>{r.name}</b><small>{r.role}</small></Link></li>)}</ul>
          : <p className="ls-empty">ยังไม่มีนักเตะยืนยันว่าเล่นให้ทีมนี้</p>}
        <p className="tm-small">แสดงนักเตะที่กด “ฉันเล่นให้ทีมนี้” และแอดมินทีมอนุมัติแล้ว</p>
      </section>
      <section className="ls-card" aria-labelledby="tm-results"><h2 id="tm-results">ผลงาน <span className="tm-self">แจ้งเอง</span></h2>
        {t.results.length ? <ul className="tm-results">{t.results.map(r => <li key={r.id}><span>{dayTh(r.date)}</span><b>{[r.event, r.opponent ? `พบ ${r.opponent}` : ""].filter(Boolean).join(" · ")}</b><i>{r.score}</i></li>)}</ul>
          : <p className="ls-empty">ทีมยังไม่ได้ใส่ผลงาน</p>}
        {t.type === "thai-league" ? <p className="tm-small">ผลการแข่งขันและสถิติทางการของไทยลีก ดูได้ที่ <Link href="/home">ข้อมูลไทยลีก</Link></p> : <p className="tm-small">ผลงานในส่วนนี้ทีมใส่เอง Project GM ไม่ได้ตรวจสอบ</p>}
      </section>
    </div>
    <aside className="pn-side pn-right">
      <div className="pn-scard"><h2>{t.verified ? "✓ ทีมยืนยันแล้ว" : "ทีมยังไม่ยืนยัน"}</h2><p>{t.verified ? "Project GM ตรวจแล้วว่าทีมนี้มีอยู่จริง และคนที่ดูแลหน้าเป็นคนของทีม" : "ยังไม่ได้ตรวจสอบ ไปคัดตัวกับผู้ปกครองหรือเพื่อน นัดที่สนามที่เปิดเผย และอย่าโอนเงินให้ใคร"}</p></div>
      <div className="pn-scard"><h2>มีทีมเหมือนกัน?</h2><p>สร้างหน้าทีมฟรี ลงประกาศคัดตัวหรือหาผู้เล่นเสริมได้ทันที</p><Link className="pn-sbtn" href="/o/new">สร้างหน้าทีม</Link></div>
      <div className="pn-scard"><Link className="pn-more" href="/teams">ดูทีมทั้งหมด ›</Link></div>
    </aside>
  </div></NetworkShell>;
}
