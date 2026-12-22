import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { freshen } from "@/application/shared-reads.server";
import { cookies } from "next/headers";
import { NetworkLink as Link } from "../../network-link";
import { NetworkShell } from "../../network-shell";
import { Applicants, InterestButton } from "../../network-teams";
import { SendTo, TeamShield } from "../../network-visuals";
import { LISTING_KINDS, isListingId, teamWarning } from "@/application/players-network-teams";
import { listingPicture, pictureMeta } from "@/application/players-network-picture";
import { listingPage } from "@/application/players-network-jobs.server";

export const dynamic = "force-dynamic";

/** One listing (LinkedIn's job page, sprint 5): the details, "สนใจ", and for the team's admins who pressed it. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const id = (await params).id;
  const p = isListingId(id) ? await listingPage(id).catch(() => null) : null;
  if (!p) return { title: "Project GM" };
  const title = `${p.listing.title} · ${p.team.name} · Project GM`, pic = listingPicture(p.card, p.open);
  return { title, ...pictureMeta(`/jobs/${id}`, `/jobs/${id}/og`, pic, title, [...pic.lines, p.card.cost].join(" · ")), robots: { index: false } };
}

export default async function ListingRoute({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (!isListingId(id)) notFound();
  await freshen((await cookies()).toString());
  const p = await listingPage(id).catch(() => null);
  if (!p) notFound();
  const { listing: l, team: t, card: c } = p;
  const warn = teamWarning(t);
  return <NetworkShell><div className="pn-cols pn-cols2 tm-page">
    <div className="tm-main">
      <section className="ls-card tm-job">
        <Link className="tm-jteam" href={`/o/${t.id}`}><TeamShield name={t.name} /><span><b>{t.name}{t.verified ? <span className="ls-ok" title="ทีมยืนยันแล้ว">✓</span> : null}</b><small>{c.teamSub}</small></span></Link>
        <h1>{l.title}</h1>
        <p className="tm-sub">{LISTING_KINDS.find(k => k.id === l.kind)?.th} · ลงประกาศ {c.posted} ที่แล้ว · {c.interested} คนสนใจ</p>
        {p.held ? <p className="tm-warn">ประกาศนี้ยังไม่ขึ้นในหน้าหาทีม รอ Project GM ยืนยันทีมก่อน</p> : null}
        {!p.open ? <p className="tm-warn">ประกาศนี้ปิดรับแล้ว</p> : null}
        <dl className="tm-facts">
          <div><dt>วันที่</dt><dd>{c.when}</dd></div><div><dt>สนาม / สถานที่</dt><dd>{c.where}</dd></div>
          <div><dt>ตำแหน่ง</dt><dd>{c.positions.join(", ")}</dd></div><div><dt>อายุ</dt><dd>{c.ages}</dd></div>
          {l.slots ? <div><dt>รับ</dt><dd>{l.slots} คน</dd></div> : null}
          <div><dt>{l.kind === "guest" ? "ค่าตัว" : "ค่าใช้จ่าย"}</dt><dd className={c.costWarn ? "w" : ""}>{c.costWarn ? "⚠️ " : ""}{c.cost}</dd></div>
        </dl>
        {l.details ? <p className="tm-pre">{l.details}</p> : null}
        {warn ? <p className="tm-warn">⚠️ {warn}</p> : null}
        {c.costWarn ? <p className="tm-warn">ประกาศนี้มีค่าใช้จ่าย ถามให้ชัดว่าจ่ายค่าอะไร จ่ายที่สนามและขอใบเสร็จ อย่าโอนล่วงหน้า</p> : null}
        {l.id.startsWith("j-sim") ? <><p className="pn-demo">ประกาศตัวอย่าง (เฉพาะเว็บ dev): ทีมและรายละเอียดสมมติ กดสนใจไม่ได้</p><div className="tm-acts"><span className="ls-btn" aria-disabled="true" title="ตัวอย่าง">สนใจ</span></div></>
          : <div className="tm-acts"><InterestButton id={l.id} initial={c.interested} closed={!p.open || p.held} block={null} /></div>}
        <p className="tm-small">กด “สนใจ” แล้วทีมจะได้รับแจ้งเตือนพร้อมลิงก์โปรไฟล์ของคุณ {l.kind === "guest" ? "" : "นักเตะอายุต่ำกว่า 18 ปี ช่องทางติดต่อเป็นของผู้ปกครอง"}</p>
        {p.open && !p.held && !l.id.startsWith("j-sim") ? <SendTo path={`/jobs/${l.id}`} /> : null}
      </section>
      {l.id.startsWith("j-sim") ? null : <Applicants id={l.id} />}
    </div>
    <aside className="pn-side pn-right">
      <div className="pn-scard"><h2>{t.name}</h2><p>{t.about ? t.about.slice(0, 160) : c.teamSub}</p><Link className="pn-sbtn" href={`/o/${t.id}`}>ดูหน้าทีม</Link></div>
      <div className="pn-scard ls-warn"><h2>⚠️ ระวังมิจฉาชีพ</h2><p>ไปคัดตัวกับผู้ปกครองหรือเพื่อน นัดที่สนามที่เปิดเผย ถ้ามีคนขอเงินโอน อย่าโอน และกดรายงานในหน้าทีม</p></div>
      <div className="pn-scard"><Link className="pn-more" href="/jobs">ประกาศทั้งหมด ›</Link></div>
    </aside>
  </div></NetworkShell>;
}
