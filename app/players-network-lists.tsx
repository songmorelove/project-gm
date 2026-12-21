/**
 * หาคน (/people) and หางาน (/jobs), LinkedIn's people search and Jobs (owner 20 Dec 2026). Server-rendered: every
 * filter is a link or a GET form (application/players-network-search.ts), so it works before any script loads.
 */
import Link from "next/link";
import { FollowButton } from "./network-follow";
import { Face } from "./network-face";
import { initials, isMinor, publicName, type NetworkProfile } from "@/application/players-network";
import { AGE_BANDS, LEVEL_FILTERS, POS_GROUPS, REGION_FILTERS, headline, peopleHref, type PeopleQuery, type TeamListing } from "@/application/players-network-search";

function Pill({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
  return <Link className={`ls-pill${on ? " on" : ""}`} href={href} aria-current={on ? "true" : undefined}>{children}</Link>;
}
function Drop({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return <details className={`ls-drop${value ? " on" : ""}`}><summary>{value || label} ▾</summary><div>{children}</div></details>;
}

function pageHref(q: PeopleQuery, n: number) { const h = peopleHref(q, {}); return n <= 1 ? h : `${h}${h.includes("?") ? "&" : "?"}n=${n}`; }
export function PeopleView({ q, results, demo, total = results.length, page = 1, pages = 1, sim = false }: { q: PeopleQuery; results: NetworkProfile[]; demo: boolean; total?: number; page?: number; pages?: number; sim?: boolean }) {
  const pos = POS_GROUPS.find(g => g.id === q.pos), age = AGE_BANDS.find(b => b.id === q.age), level = LEVEL_FILTERS.find(l => l.id === q.level), reg = REGION_FILTERS.find(r => r.id === q.reg);
  const any = q.q || q.pos || q.age || q.level || q.reg || q.open;
  return <div className="ls-wrap">
    <div className="ls-bar">
      <form action="/people" className="ls-q" role="search">
        {q.pos ? <input type="hidden" name="pos" value={q.pos} /> : null}{q.age ? <input type="hidden" name="age" value={q.age} /> : null}
        {q.level ? <input type="hidden" name="level" value={q.level} /> : null}{q.reg ? <input type="hidden" name="reg" value={q.reg} /> : null}{q.open ? <input type="hidden" name="open" value="1" /> : null}
        <input name="q" type="search" defaultValue={q.q} placeholder="ชื่อ จังหวัด โรงเรียน ทีมเก่า หรือทักษะ" aria-label="ค้นหานักเตะ" /><button type="submit">ค้นหา</button>
      </form>
      <div className="ls-pills">
        <Link className="ls-pill ls-net" href="/network">เครือข่ายของฉัน ›</Link>
        <Link className="ls-pill ls-net" href="/teams">ค้นหาทีม ›</Link>
        <Pill href={peopleHref(q, { open: true })} on={q.open}>● เปิดหาทีม</Pill>
        <Drop label="ตำแหน่ง" value={pos?.th ?? ""}>{POS_GROUPS.map(g => <Pill key={g.id} href={peopleHref(q, { pos: g.id })} on={q.pos === g.id}>{g.th}</Pill>)}</Drop>
        <Drop label="อายุ" value={age ? `${age.th} ปี` : ""}>{AGE_BANDS.map(b => <Pill key={b.id} href={peopleHref(q, { age: b.id })} on={q.age === b.id}>{b.th}</Pill>)}</Drop>
        <Drop label="ภาค" value={reg?.th ?? ""}>{REGION_FILTERS.map(r => <Pill key={r.id} href={peopleHref(q, { reg: r.id })} on={q.reg === r.id}>{r.th}</Pill>)}</Drop>
        <Drop label="ระดับ" value={level?.th ?? ""}>{LEVEL_FILTERS.map(l => <Pill key={l.id} href={peopleHref(q, { level: l.id })} on={q.level === l.id}>{l.th}</Pill>)}</Drop>
        {any ? <Link className="ls-clear" href="/people">ล้างตัวกรอง</Link> : null}
      </div>
    </div>
    <div className="pn-cols pn-cols2">
      <section className="ls-card" aria-labelledby="ls-people-h">
        <h1 id="ls-people-h">หาคน <small>{demo ? "ตัวอย่าง" : `${total.toLocaleString("en-US")} คน`}</small></h1>
        <Link className="tm-cta" href="/o/new">ทีมหานักเตะ? <b>สร้างหน้าทีม / ลงประกาศฟรี ›</b></Link>
        {sim && !demo ? <p className="pn-demo">โหมดตัวอย่าง: รายชื่อส่วนใหญ่เป็นคนสมมติ ชื่อ ทีม และรูป (สร้างด้วย AI) ไม่ใช่คนจริง</p> : null}
        {demo ? <p className="pn-demo">ยังไม่มีโปรไฟล์ที่ตรงกับการค้นหา รายชื่อด้านล่างเป็นตัวอย่าง ชื่อและทีมสมมติทั้งหมด</p> : null}
        {results.length ? <ul className="ls-people">{results.map(p => { const minor = isMinor(p), name = publicName(p.name, minor && !p.minorShort);
          const team = p.career.find(c => c.source === "official")?.team ?? p.career[p.career.length - 1]?.team;
          return <li key={p.handle}>
            <Link href={`/p/${p.handle}`} className={`ls-av${p.seeking ? " open" : ""}`} aria-hidden tabIndex={-1}><Face name={name} photo={p.photo} />{p.seeking ? <i>หาทีม</i> : null}</Link>
            <div className="ls-who"><Link href={`/p/${p.handle}`} className="ls-name">{name}{p.demo ? <span className="pn-sample">ตัวอย่าง</span> : null}{p.official ? <span className="ls-ok" title="นักเตะทางการ ไทยลีก">✓</span> : null}</Link>
              <span className="ls-head">{headline(p)}</span>
              <span className="ls-sub">{[p.province ? `${p.province} · ${p.region}` : p.region, team ? `ทีม: ${team}` : "", minor ? "ผู้ปกครองดูแล" : ""].filter(Boolean).join(" · ")}</span>
              {p.skills.length ? <span className="ls-skills">{p.skills.slice(0, 3).join(" · ")}</span> : null}</div>
            <div className="ls-acts">{p.demo ? null : <FollowButton handle={p.handle} compact />}<Link className="ls-btn" href={`/p/${p.handle}`}>ดูโปรไฟล์</Link></div>
          </li>; })}</ul>
          : any ? <p className="ls-empty">ไม่พบนักเตะที่ตรงกับตัวกรอง ลองล้างตัวกรองบางอัน</p>
          : <p className="ls-empty">ยังไม่มีโปรไฟล์นักเตะ เป็นคนแรกได้เลย <Link href="/find-team">สร้างโปรไฟล์ฟรี</Link></p>}
        {pages > 1 && !demo ? <nav className="ls-pager" aria-label="หน้า">{page > 1 ? <Link href={pageHref(q, page - 1)}>‹ ก่อนหน้า</Link> : <span />}<span>หน้า {page} จาก {pages}</span>{page < pages ? <Link href={pageHref(q, page + 1)}>ถัดไป ›</Link> : <span />}</nav> : null}
      </section>
      <aside className="pn-side pn-right">
        <div className="pn-scard"><h2>คุณเป็นนักเตะ?</h2><p>ลงโปรไฟล์ฟรี ให้ทีม โค้ช และแมวมองค้นเจอคุณในหน้านี้</p><Link className="pn-sbtn" href="/me">สร้างหรือแก้โปรไฟล์</Link></div>
        <div className="pn-scard"><h2>สำหรับทีมและโค้ช</h2><p>เปิดโปรไฟล์เพื่อดูคลิปและสถิติ ช่องทางติดต่อเห็นได้หลังเข้าสู่ระบบ ส่วนนักเตะอายุต่ำกว่า 18 ปี ติดต่อผ่านผู้ปกครอง</p><Link className="pn-sbtn" href="/o/new">สร้างหน้าทีม / ลงประกาศ</Link></div>
      </aside>
    </div>
  </div>;
}

const JOB_TABS = [["", "ทั้งหมด"], ["trial", "คัดตัว"], ["recruit", "รับเข้าทีม"], ["guest", "หาผู้เล่นเสริม"], ["mine", "ที่ฉันกดสนใจ"]] as const;
export function JobsView({ listings, kind = "", signedIn = false, sim = false }: { listings: TeamListing[]; kind?: string; signedIn?: boolean; sim?: boolean }) {
  const demo = !sim && listings.some(l => l.demo);
  return <div className="pn-cols pn-cols3">
    <aside className="pn-side pn-left">
      <div className="pn-scard"><h2>การหาทีมของฉัน</h2><p>เปิดสถานะ “กำลังหาทีม” ให้ทีมเห็นปุ่มติดต่อในโปรไฟล์ของคุณ เปิดได้ครั้งละ 60 วัน</p><Link className="pn-sbtn" href="/me">ตั้งค่าการหาทีม</Link></div>
      <nav className="pn-scard pn-links" aria-label="ทางลัด"><Link href="/jobs?k=mine">ประกาศที่ฉันกดสนใจ</Link><Link href="/teams">ทีมทั้งหมด</Link><Link href="/people">หาคน: ค้นหานักเตะ</Link></nav>
    </aside>
    <section className="ls-card" aria-labelledby="ls-jobs-h">
      <h1 id="ls-jobs-h">หางาน <small>ประกาศคัดตัวและทีมที่หานักเตะ</small></h1>
      <nav className="ls-pills ls-tabs" aria-label="ประเภทประกาศ">{JOB_TABS.map(([k, th]) => <Link key={k} className={`ls-pill${kind === k ? " on" : ""}`} aria-current={kind === k ? "page" : undefined} href={k ? `/jobs?k=${k}` : "/jobs"}>{th}</Link>)}</nav>
      <Link className="tm-cta wide" href="/o/new">เป็นโค้ชหรือผู้จัดการทีม? <b>สร้างหน้าทีม / ลงประกาศฟรี ›</b></Link>
      {sim ? <p className="pn-demo">โหมดตัวอย่าง: {listings.length.toLocaleString("en-US")} ประกาศ ส่วนใหญ่เป็นทีมสมมติ กดเข้าไปดูได้ แต่กดสนใจไม่ได้</p> : null}
      {demo ? <p className="pn-demo">ยังไม่มีทีมลงประกาศ{kind && kind !== "mine" ? "ประเภทนี้" : ""} ประกาศด้านล่างเป็นตัวอย่าง ชื่อทีมสมมติ ใช้ดูหน้าตาเท่านั้น</p> : null}
      {kind === "mine" && !signedIn ? <p className="ls-empty">เข้าสู่ระบบเพื่อดูประกาศที่คุณกดสนใจ <a href="/api/member/google?next=%2Fjobs%3Fk%3Dmine">เข้าสู่ระบบด้วย Google</a></p>
        : !listings.length ? <p className="ls-empty">{kind === "mine" ? "ยังไม่ได้กดสนใจประกาศไหน" : kind ? "ยังไม่มีประกาศประเภทนี้" : "ยังไม่มีทีมลงประกาศ ทีมของคุณลงเป็นทีมแรกได้ฟรี"}</p> : null}
      <ul className="ls-jobs">{listings.map(l => <li key={l.id}>
        <span className="ls-logo" aria-hidden>{initials(l.team)}</span>
        <div className="ls-job">{l.href ? <Link className="ls-title" href={l.href}>{l.title}</Link> : <b className="ls-title">{l.title}</b>}
          <span className="ls-team">{l.teamHref ? <Link href={l.teamHref}>{l.team}</Link> : l.team}{l.demo ? <span className="pn-sample">ตัวอย่าง</span> : null}{l.verified ? <span className="ls-ok" title="ทีมยืนยันแล้ว">✓</span> : <span className="ls-unv" title="ทีมยังไม่ได้รับการยืนยัน">ยังไม่ยืนยัน</span>} · {l.teamSub}</span>
          <span className="ls-sub">{l.where} · {l.when}</span>
          <span className="ls-tags"><i className={l.kind === "guest" ? "k" : ""}>{l.level}</i><i>{l.positions.join(", ")}</i><i>อายุ {l.ages}</i><i className={l.costWarn ? "w" : "g"}>{l.costWarn ? "⚠️ " : ""}{l.cost}</i></span>
          <span className="ls-meta">ลงประกาศ {l.posted} ที่แล้ว · {l.interested} คนสนใจ</span></div>
        {l.href ? <Link className="ls-btn" href={l.href}>ดูประกาศ</Link> : <span className="ls-btn" aria-disabled="true" title="ตัวอย่าง">✋ สนใจ</span>}
      </li>)}</ul>
    </section>
    <aside className="pn-side pn-right">
      <div className="pn-scard"><h2>ทีม อะคาเดมี โรงเรียน บอลเดินสาย</h2><p>สร้างหน้าทีมฟรี แล้วลงประกาศคัดตัว รับนักเตะเข้าทีม หรือหาผู้เล่นเสริมรายนัด คนที่กดสนใจจะแจ้งเตือนไปที่แอดมินทีม</p><Link className="pn-sbtn" href="/o/new">สร้างหน้าทีม / ลงประกาศ</Link></div>
      <div className="pn-scard ls-warn"><h2>⚠️ ระวังมิจฉาชีพ</h2><p>ดูติ๊กฟ้า ✓ ก่อนไปคัดตัว ทีมที่ยังไม่ยืนยันมีป้ายเตือน ทีมจริงส่วนใหญ่ไม่เก็บค่าคัดตัว ถ้ามีคนขอให้โอนเงิน อย่าโอน และกดรายงาน</p></div>
    </aside>
  </div>;
}

function PersonCard({ p, why, followers }: { p: NetworkProfile; why?: string; followers: number }) {
  const name = publicName(p.name, isMinor(p) && !p.minorShort);
  return <li className="nw-card">
    <span className="nw-top" aria-hidden />
    <Link href={`/p/${p.handle}`} className={`ls-av${p.seeking ? " open" : ""}`} aria-hidden tabIndex={-1}><Face name={name} photo={p.photo} />{p.seeking ? <i>หาทีม</i> : null}</Link>
    <Link href={`/p/${p.handle}`} className="ls-name">{name}</Link>
    <span className="ls-head">{headline(p)}</span>
    <span className="ls-sub">{why ?? p.region ?? ""}</span>
    <span className="ls-sub">ผู้ติดตาม {followers.toLocaleString("en-US")} คน</span>
    {p.demo ? <span className="pn-sample">ตัวอย่าง</span> : <FollowButton handle={p.handle} />}
  </li>;
}

export function NetworkView({ signedIn, hasProfile, followed, suggestions, counts }: { signedIn: boolean; hasProfile: boolean; followed: NetworkProfile[]; suggestions: { p: NetworkProfile; why: string }[]; counts: Map<string, number> }) {
  return <div className="pn-cols pn-cols3">
    <aside className="pn-side pn-left">
      <nav className="pn-scard pn-links" aria-label="เครือข่าย"><b className="nw-h">จัดการเครือข่าย</b><a href="#following">กำลังติดตาม <span>{followed.length}</span></a><a href="#suggest">คนที่คุณอาจรู้จัก</a><Link href="/feed?f=following">ฟีดจากคนที่ติดตาม</Link><Link href="/people">หาคน: ค้นหานักเตะ</Link></nav>
    </aside>
    <div className="nw-main">
      {!signedIn ? <section className="ls-card nw-note"><h1>เครือข่ายของฉัน</h1><p>เข้าสู่ระบบเพื่อติดตามนักเตะ แล้วผลงานและการเปิดหาทีมของพวกเขาจะขึ้นในฟีดของคุณ</p><a className="me-btn" href="/api/member/google?next=%2Fnetwork">เข้าสู่ระบบด้วย Google</a></section>
        : !hasProfile ? <section className="ls-card nw-note"><h1>เครือข่ายของฉัน</h1><p>ใส่โปรไฟล์ของคุณก่อน ระบบจะแนะนำคนจากภาคเดียวกัน ตำแหน่งใกล้กัน และทีมเก่าเดียวกันได้แม่นขึ้น</p><Link className="me-btn" href="/me">สร้างโปรไฟล์</Link></section> : null}
      {signedIn ? <section className="ls-card" id="following" aria-labelledby="nw-f"><h1 id="nw-f">กำลังติดตาม <small>{followed.length} คน</small></h1>
        {followed.length ? <ul className="nw-grid">{followed.map(p => <PersonCard key={p.handle} p={p} followers={counts.get(p.handle) ?? 0} />)}</ul> : <p className="ls-empty">ยังไม่ได้ติดตามใคร เริ่มจากคนที่แนะนำด้านล่าง</p>}</section> : null}
      <section className="ls-card" id="suggest" aria-labelledby="nw-s"><h1 id="nw-s">คนที่คุณอาจรู้จัก</h1>
        {suggestions.length ? <ul className="nw-grid">{suggestions.map(({ p, why }) => <PersonCard key={p.handle} p={p} why={why} followers={counts.get(p.handle) ?? 0} />)}</ul> : <p className="ls-empty">ยังไม่มีนักเตะให้แนะนำเพิ่ม</p>}</section>
    </div>
    <aside className="pn-side pn-right"><div className="pn-scard"><h2>ติดตามแล้วได้อะไร</h2><p>เมื่อคนที่คุณติดตามเปิดหาทีม ลงคลิป หรือมีผลงานในข้อมูลทางการ จะขึ้นในฟีดแท็บ “ที่ติดตาม”</p><Link className="pn-sbtn" href="/feed?f=following">ดูฟีดที่ติดตาม</Link></div></aside>
  </div>;
}
