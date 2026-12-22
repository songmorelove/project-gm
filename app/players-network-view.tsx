/**
 * Players network pages (owner 20 Dec 2026; mockups in the project files, design-directions/player-profiles/):
 * the public profile /p/<handle> and the feed /feed. Server-rendered, no client state: a clip opens in the
 * provider's own player inside <details>, loaded only when opened. Thai first; English comes with phase 1.
 */
import { NetworkLink as Link } from "./network-link";
import { OwnerBar } from "./network-owner-bar";
import { FollowButton, FollowStat } from "./network-follow";
import { Composer, PostActions } from "./network-social";
import { MINOR_PRIVACY } from "@/application/seeking";
import { ContactButton } from "./network-contact";
import { PitchMark } from "./network-visuals";
import { yearTh } from "@/application/thai-year";
import { Face } from "./network-face";
import { ReportProfile } from "./network-report";
import { clipEmbed, isMinor, levelLine, positionLabel, positionShort, publicName, SPORTS, type Clip, type FeedPost, type NetworkProfile } from "@/application/players-network";

const PROVIDER: Record<Clip["provider"], string> = { youtube: "YouTube", tiktok: "TikTok", facebook: "Facebook", official: "ไฮไลต์ทางการ" };
const FOOT = { right: "ขวา", left: "ซ้าย", both: "สองเท้า" } as const;
const thDate = (d?: string | null) => d ? new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z")) : "";
const SITE = "https://projectgmdata.com";
const LINK_NAME = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" } as const;
const n = (v: number | null | undefined) => v === null || v === undefined ? "—" : v.toLocaleString("en-US");

function ClipCard({ clip, big, locked }: { clip: Clip; big?: boolean; locked?: boolean }) {
  const embed = locked ? null : clipEmbed(clip);
  const still = embed?.match(/embed\/([\w-]+)$/)?.[1];
  const thumb = <span style={still ? { backgroundImage: `url(https://i.ytimg.com/vi/${still}/hqdefault.jpg)` } : undefined} className={`pn-thumb${still ? " still" : ""}${big ? " big" : ""}${locked ? " locked" : ""}`}>
    <span className="pn-src">{PROVIDER[clip.provider]}</span><span className="pn-play" aria-hidden>▶</span>
    {locked ? <span className="pn-lock">เข้าสู่ระบบเพื่อดูคลิป</span> : null}
  </span>;
  const caption = <span className="pn-vt"><b>{clip.title}</b>{clip.note || clip.times ? <span>{[clip.note, clip.times ? `เวลาที่เล่น ${clip.times}` : ""].filter(Boolean).join(" · ")}</span> : null}</span>;
  if (embed) return <details className="pn-vid"><summary>{thumb}{caption}</summary><iframe src={embed} title={clip.title} loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen /></details>;
  // No still to show (TikTok, Facebook): a short row, not an empty picture.
  if (!locked && clip.url.startsWith("https://")) return <a className="pn-vid plain" href={clip.url} target="_blank" rel="noopener noreferrer">{thumb}{caption}</a>;
  return <div className={`pn-vid${locked ? "" : " plain"}`}>{thumb}{caption}</div>;
}

function Pitch({ p }: { p: NetworkProfile }) {
  // Names are wider than letters: one that would cover another moves up or down a step (the main position never moves).
  const placed: { id: string; x: number; y: number }[] = [];
  for (const id of p.positions) {
    const pos = SPORTS[p.sport].positions.find(q => q.id === id);
    if (!pos) continue;
    const y = [0, 24, -24].map(d => pos.y + d).find(t => t > 8 && t < 92 && !placed.some(o => Math.abs(o.x - pos.x) < 26 && Math.abs(o.y - t) < 22)) ?? pos.y;
    placed.push({ id, x: pos.x, y });
  }
  return <div className="pn-pitch" role="img" aria-label={p.positions.map(x => positionLabel(p.sport, x)).join(", ")}>
    {placed.map(({ id, x, y }, i) => <span key={id} className={`pn-dot${i === 0 ? " main" : ""}`} style={{ left: `${Math.max(12, x)}%`, top: `${y}%` }}>{positionShort(p.sport, id)}</span>)}
  </div>;
}

export function ProfileView({ p, followers = 0 }: { p: NetworkProfile; followers?: number }) {
  const minor = isMinor(p) && MINOR_PRIVACY, name = publicName(p.name, minor), kid = isMinor(p) || p.filledBy === "parent";
  const main = p.positions[0] ? positionLabel(p.sport, p.positions[0]) : "";
  const pinned = p.clips.filter(c => c.pinned), rest = p.clips.filter(c => !c.pinned);
  return <article className={`pn-page${kid ? " pn-kid" : ""}`}>
    {p.demo ? null : <OwnerBar handle={p.handle} />}
    <header className="pn-hero">
      <div className="pn-hrow">
        <PitchMark p={p} big />
        <span className="pn-av" aria-hidden><Face name={name} photo={p.photo} /></span>
        <div><h1>{name}</h1>
          <p>{[p.nickname ? `“${p.nickname}”` : "", main, p.age !== null ? `${p.age} ปี` : ""].filter(Boolean).join(" · ")}</p>
          <p>{[levelLine(p), p.province, p.region].filter(Boolean).join(" · ")}</p>
          {p.demo ? null : <p><FollowStat handle={p.handle} count={followers} /></p>}</div>
      </div>
      <div className="pn-badges">
        {p.official ? <span className="pn-b">✓ นักเตะทางการ ไทยลีก</span> : null}
        {p.demo ? <span className="pn-b demo">ตัวอย่าง ข้อมูลสมมติ</span> : null}
        {p.filledBy === "parent" ? <span className="pn-b">ผู้ปกครองลงให้ · ยินยอมแล้ว</span> : null}
        {p.seeking ? <span className="pn-b g">กำลังหาทีม</span> : null}
        {p.availableFrom ? <span className="pn-b o">พร้อมเล่น {thDate(p.availableFrom)}</span> : null}
      </div>
      {p.demo ? <div className="pn-acts"><span className="pn-btn w">{kid ? "ขอติดต่อผู้ปกครอง" : "ติดต่อนักเตะ"}</span><span className="pn-btn t">บันทึก</span><span className="pn-btn t">แชร์</span></div>
        : <div className="pn-acts"><FollowButton handle={p.handle} />{p.seeking ? <ContactButton handle={p.handle} kid={kid} /> : null}
          <a className="pn-btn t" href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(`${SITE}/p/${p.handle}`)}`} target="_blank" rel="noopener noreferrer">แชร์ LINE</a>
          <a className="pn-btn t" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${SITE}/p/${p.handle}`)}`} target="_blank" rel="noopener noreferrer">แชร์ FB</a></div>}
    </header>
    {minor ? <p className="pn-note">🔒 โปรไฟล์เด็กอายุต่ำกว่า 18 ปี: ไม่มีรูปหน้า ไม่มีนามสกุลเต็ม ไม่มีชื่อโรงเรียน และไม่มีเบอร์ของเด็ก ดูคลิปได้เมื่อ login แล้ว ทีมขอติดต่อได้ แล้วผู้ปกครองเป็นคนอนุมัติเอง</p> : null}

    <section className="pn-card pn-body-facts"><h2 className="sr-only">ข้อมูลตัว</h2><dl className="pn-facts">
      <div><dt>ส่วนสูง ซม.</dt><dd>{n(p.heightCm)}</dd></div><div><dt>น้ำหนัก กก.</dt><dd>{n(p.weightKg)}</dd></div>
      <div><dt>เท้าถนัด</dt><dd>{p.foot ? FOOT[p.foot] : "—"}</dd></div>
      {minor ? <div><dt>ปีเกิด</dt><dd>{p.birthYear ? yearTh(p.birthYear) : "—"}</dd></div> : <div><dt>เบอร์เสื้อ</dt><dd>{n(p.shirt)}</dd></div>}
    </dl></section>

    {p.clips.length ? <section className="pn-card"><h2>คลิปไฮไลต์ <small>{p.clips.length} คลิป</small></h2>
      {pinned.map((c, i) => <ClipCard key={"p" + i} clip={c} big locked={minor} />)}
      <div className="pn-mini">{rest.map((c, i) => <ClipCard key={i} clip={c} locked={minor} />)}</div></section> : null}

    {p.positions.length ? <section className="pn-card"><h2>ตำแหน่ง</h2><Pitch p={p} /><p className="pn-legend"><span className="m">●</span> ตำแหน่งหลัก <span className="s">●</span> เล่นได้</p></section> : null}

    {p.bio || p.skills.length ? <section className="pn-card"><h2>{kid ? "เกี่ยวกับน้อง" : "แนะนำตัว"} {p.filledBy === "parent" ? <span className="pn-tag self">ผู้ปกครองเขียน</span> : null}</h2>
      {p.bio ? <p className="pn-bio">{p.bio}</p> : null}
      <ul className="pn-chips">{p.skills.map(s => <li key={s}>{s}</li>)}</ul></section> : null}

    {p.stats ? <section className="pn-card"><h2>ฤดูกาล {p.stats.season} <span className="pn-tag">ข้อมูลทางการ</span></h2><dl className="pn-facts">
      <div><dt>นัด</dt><dd>{n(p.stats.apps)}</dd></div><div><dt>ตัวจริง</dt><dd>{n(p.stats.starts)}</dd></div>
      <div><dt>ประตู</dt><dd>{n(p.stats.goals)}</dd></div><div><dt>นาที</dt><dd>{n(p.stats.minutes)}</dd></div></dl>
      <p className="pn-src-line">ที่มา: รายงานทางการไทยลีก · อัปเดตอัตโนมัติ</p></section> : null}

    {p.career.length ? <section className="pn-card"><h2>{kid ? "เส้นทางฟุตบอล" : "เส้นทางค้าแข้ง"}</h2><ol className="pn-tl">
      {p.career.map((c, i) => <li key={i} className={c.source}><b>{c.team}</b><span>{[c.started ? `${yearTh(c.started)}–${c.ended ? yearTh(c.ended) : "ปัจจุบัน"}` : "", c.note].filter(Boolean).join(" · ")} <span className={`pn-tag${c.source === "self" ? " self" : ""}`}>{c.source === "official" ? "ทางการ" : "แจ้งเอง"}</span></span></li>)}
    </ol></section> : null}

    {p.awards.length ? <section className="pn-card"><h2>รางวัลและการศึกษา</h2><dl className="pn-kv">{p.awards.map((a, i) => <div key={i}><dt>{a.title}</dt><dd>{yearTh(a.year)}</dd></div>)}</dl></section> : null}
    {!minor && p.links?.length ? <section className="pn-card"><h2>ช่องทางของนักเตะ <span className="pn-tag self">แจ้งเอง</span></h2><ul className="pn-chips pn-linkchips">{p.links.map(l => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer nofollow">{LINK_NAME[l.kind]}</a></li>)}</ul></section> : null}
    {p.wishes.length ? <section className="pn-card"><h2>สิ่งที่มองหา</h2><dl className="pn-kv">{p.wishes.map((w, i) => <div key={i}><dt>{w.label}</dt><dd>{w.value}</dd></div>)}</dl></section> : null}
    {p.endorsements.length ? <section className="pn-card"><h2>คนในวงการรับรอง <small>{p.endorsements.length} คน</small></h2>
      {p.endorsements.map((e, i) => <div key={i} className="pn-endo"><span className="pn-av2">✓</span><div><b>{e.by}</b><span>{e.role}{e.verified ? " · ยืนยันแล้ว" : ""}</span><q>{e.quote}</q></div></div>)}</section> : null}

    <p className="pn-foot">{p.filledBy === "parent" ? "ลงโดยผู้ปกครอง · " : ""}อัปเดตล่าสุด {thDate(p.updated)}<br />ทีมและอะคาเดมีจริงไม่เรียกเก็บเงินค่าคัดตัวผ่านการโอน ถ้าเจอให้กดรายงาน</p>
    <ReportProfile handle={p.handle} demo={p.demo} />
  </article>;
}

function FeedColumn({ posts, hasProfile, emptyNote = false, more }: { posts: FeedPost[]; hasProfile: boolean | null; emptyNote?: boolean; more?: string | null }) {
  return <div className="pn-feed">
    {hasProfile ? <div id="compose"><Composer hasProfile={hasProfile} /></div> : null}
    {posts.length || !emptyNote ? null : <div className="pn-post pn-empty"><b>ยังไม่มีโพสต์</b><p>เป็นคนแรกที่แชร์ผลงาน คลิป หรือเปิดหาทีม แล้วทีมและโค้ชจะเห็นที่นี่</p></div>}
    {posts.map(p => <article key={p.id} id={`post-${p.id}`} className={`pn-post k-${p.kind}`}>
      <header><span className={`pn-av2${p.author.site ? " site" : ""}`}>{p.author.site ? "GM" : <Face name={p.author.name} photo={p.author.photo} />}</span>
        <div><b>{p.author.handle ? <Link href={`/p/${p.author.handle}`}>{p.author.name}</Link> : p.author.team ? <Link href={`/o/${p.author.team}`}>{p.author.name}</Link> : p.author.name}{p.author.verified ? " ✓" : ""}</b><span>{p.author.sub} · {p.when}</span></div>{p.demo ? <span className="pn-sample" title="โพสต์ตัวอย่าง ชื่อและข้อมูลสมมติ">ตัวอย่าง</span> : null}{p.author.handle && !p.demo && !p.social?.mine ? <FollowButton handle={p.author.handle} compact /> : null}</header>
      <p className="pn-body">{p.body}</p>
      {p.image ? <img className="pn-img" src={p.image.src} alt={p.image.alt} width={1200} height={675} loading="lazy" /> : null}
      {p.goal ? <div className="pn-goal"><span>✓ ข้อมูลทางการ · {p.goal.league}</span><b>{p.goal.score}</b><small>{p.goal.detail}</small></div> : null}
      {p.trial ? <div className="pn-trial"><b>{p.trial.title}</b><span>{p.trial.detail}</span><div>{p.trial.tags.map(t => <i key={t}>{t}</i>)}</div>{p.trial.href ? <Link className="pn-btn" href={p.trial.href}>ดูประกาศ</Link> : <span className="pn-btn">สนใจ</span>}</div> : null}
      {p.clip ? <ClipCard clip={p.clip} locked={p.minorAuthor && MINOR_PRIVACY} /> : null}
      {p.kind === "seeking" ? <span className="pn-b g">เปิดหาทีมแล้ว</span> : null}
      {p.social ? <PostActions id={p.id} likes={p.likes} liked={p.social.liked} comments={p.social.comments} commentsOff={p.social.commentsOff} mine={p.social.mine} shareUrl={`${SITE}/p/${p.author.handle ?? ""}`} />
        : <footer><span>ถูกใจ {p.likes}</span><span>ความคิดเห็น {p.comments}</span><span>แชร์</span></footer>}
    </article>)}
    {more ? <Link className="pn-moreposts" href={more} scroll={false}>ดูโพสต์เพิ่ม</Link> : null}
  </div>;
}

/** The first thing a visitor without a profile sees: who this is for, and one way in for each side. */
function Welcome() {
  return <section className="nv-welcome"><svg viewBox="0 0 400 260" preserveAspectRatio="xMaxYMid slice" aria-hidden><path d="M250 -10v280M400 60h-70v140h70M400 98h-28v64h28M330 104a34 34 0 0 0 0 52" /><circle cx="250" cy="130" r="52" /></svg>
    <h1>ให้ทีมเจอคุณ</h1><p>โปรไฟล์นักเตะฟรี ทุกระดับ ตั้งแต่บอลโรงเรียนถึงไทยลีก พ่อแม่ลงให้ลูกได้</p>
    <div><Link className="main" href="/me">ฉันเป็นนักเตะ</Link><Link href="/o/new">ทีมหานักเตะ</Link></div></section>;
}

/** Phone and tablet: the newest players looking for a team, in a row to swipe (a computer has them on the right). */
function SeekingRail({ posts }: { posts: FeedPost[] }) {
  const list = posts.filter(p => p.kind === "seeking" && p.author.handle).slice(0, 12);
  if (list.length < 3) return null;
  return <section className="nv-rail" aria-labelledby="nv-rail-h"><header><h2 id="nv-rail-h">กำลังหาทีม</h2><Link href="/people?open=1">ดูทั้งหมด</Link></header>
    <ul>{list.map(p => <li key={p.id}><Link href={`/p/${p.author.handle}`}><span className="nv-photo"><Face name={p.author.name} photo={p.author.photo} /></span><b>{p.author.name}</b><small>{p.author.sub.split(" · ").slice(0, 2).join(" · ")}</small>{p.demo ? <i>ตัวอย่าง</i> : null}</Link></li>)}</ul></section>;
}

/** Left column on a computer (LinkedIn's profile card): who this is for and the way in. */
function FeedIntro({ hasProfile }: { hasProfile: boolean | null }) {
  return <aside className="pn-side pn-left">{hasProfile ? <div className="pn-scard pn-intro">
    <span className="pn-scard-top" aria-hidden /><span className="pn-av3" aria-hidden>GM</span>
    <b>โปรไฟล์นักเตะ ฟรี</b>
    <p>สำหรับนักเตะทุกระดับ ตั้งแต่เด็ก บอลโรงเรียน มหาลัย บอลเดินสาย ถึงไทยลีก ให้ทีมและแมวมองเจอคุณ</p>
    <Link className="pn-sbtn" href="/me">ดูและแก้โปรไฟล์ของฉัน</Link>
  </div> : null}
  <nav className="pn-scard pn-links" aria-label="ทางลัด"><Link href="/network">คนที่ติดตาม</Link><Link href="/people">หานักเตะ</Link><Link href="/jobs">หาทีม: ประกาศคัดตัว</Link><Link href="/o/new">สร้างหน้าทีม / ลงประกาศ</Link><a href="/home">ข้อมูลไทยลีก 1–3</a><a href="/about">เกี่ยวกับ Project GM</a></nav></aside>;
}

/** Right column on a computer (LinkedIn's "add to your feed"): the newest players looking for a team. */
function FeedLatest({ posts }: { posts: FeedPost[] }) {
  const seeking = posts.filter(p => p.kind === "seeking" && p.author.handle).slice(0, 5);
  return <aside className="pn-side pn-right"><div className="pn-scard">
    <h2>นักเตะเปิดหาทีมล่าสุด</h2>
    {seeking.length ? <ul className="pn-who">{seeking.map(p => <li key={p.id}><span className="pn-av2"><Face name={p.author.name} photo={p.author.photo} /></span><div><Link href={`/p/${p.author.handle}`}>{p.author.name}</Link><span>{p.author.sub}</span></div></li>)}</ul> : <p className="pn-muted">ยังไม่มี</p>}
    <Link className="pn-more" href="/people?open=1">ดูทั้งหมด ›</Link>
  </div></aside>;
}

export function FeedView({ posts, side, tab, signedIn = true, hasProfile = null, more = null }: { more?: string | null; posts: FeedPost[]; side?: FeedPost[]; tab: "all" | "following"; signedIn?: boolean; hasProfile?: boolean | null }) {
  const tabs = <nav className="pn-tabs" aria-label="ฟีด"><Link href="/feed" aria-current={tab === "all" ? "page" : undefined}>ทั้งหมด</Link><Link href="/feed?f=following" aria-current={tab === "following" ? "page" : undefined}>ที่ติดตาม</Link></nav>;
  const empty = tab === "following" && !posts.length
    ? <div className="pn-post pn-empty">{signedIn ? <><b>ยังไม่มีโพสต์จากคนที่คุณติดตาม</b><p>ติดตามนักเตะเพิ่ม แล้วการเปิดหาทีมและผลงานของพวกเขาจะขึ้นที่นี่</p><Link className="pn-sbtn" href="/network">หาคนที่จะติดตาม</Link></>
      : <><b>เข้าสู่ระบบเพื่อดูฟีดจากคนที่ติดตาม</b><p>ติดตามนักเตะได้หลังเข้าสู่ระบบด้วย Google</p><a className="pn-sbtn" href="/api/member/google?next=%2Ffeed%3Ff%3Dfollowing">เข้าสู่ระบบ</a></>}</div> : null;
  return <div className="pn-cols pn-cols3"><FeedIntro hasProfile={hasProfile} /><div className="pn-center">{hasProfile ? null : <Welcome />}<SeekingRail posts={side ?? posts} />{tabs}{empty}<FeedColumn more={more} posts={posts} hasProfile={hasProfile} emptyNote={tab === "all"} /></div><FeedLatest posts={side ?? posts} /></div>;
}

/** Profile page with a right column on a computer (LinkedIn's "people also viewed" comes with search, sprint 3). */
export function ProfileLayout({ children }: { children: React.ReactNode }) {
  return <div className="pn-cols pn-cols2">{children}<aside className="pn-side pn-right"><div className="pn-scard">
    <h2>มีโปรไฟล์นักเตะหรือยัง</h2><p className="pn-muted">ลงโปรไฟล์ฟรี ให้ทีม โค้ช และแมวมองเจอคุณ</p>
    <Link className="pn-sbtn" href="/find-team">สร้างโปรไฟล์ของฉัน</Link></div>
    <nav className="pn-scard pn-links" aria-label="ทางลัด"><Link href="/feed">ฟีดนักเตะ</Link><Link href="/people">หานักเตะ</Link><Link href="/jobs">หาทีม: ประกาศคัดตัว</Link><a href="/home">ข้อมูลไทยลีก 1–3</a></nav></aside></div>;
}
