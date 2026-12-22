"use client";
// Back office › Players network (22 Dec 2026): the queue of what is waiting, how the network grows, and every player,
// team, listing and post with the buttons to act on it. Thai, like the network itself. Rows are cards, not a wide
// table, so the owner can clear the queue on a phone.
import { useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, CircleCheck, Flag, Hourglass, Search } from "lucide-react";
import { AdminHeader } from "./admin-shell";
import { NETWORK_TABS, type Act, type ListingState, type NetworkConsole, type NetworkTab, type PlayerRow, type Target } from "@/application/players-network-admin";
import type { SeekFlag } from "@/application/seeking";

const PAGE = 30;
const when = (ms: number) => new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(ms);
const n = (v: number) => v.toLocaleString("en-US");
const PLAYER_STATUS: Record<PlayerRow["status"], string> = { live: "เปิดหาทีม", ended: "หมด 60 วัน", found: "ได้ทีมแล้ว", hidden: "ซ่อนอยู่", removed: "ถูกระงับ" };
const LISTING_STATE: Record<ListingState, string> = { open: "เปิดรับ", held: "รอยืนยันทีม", closed: "ทีมปิดเอง", past: "เลยวันแล้ว", removed: "ถอดแล้ว" };
const FLAG_TH: Record<SeekFlag, string> = { reported: "ถูกรายงาน", duplicate: "อ้างตัวซ้ำ", dob: "วันเกิดไม่ตรง", self: "กรอกเอง", minor: "ต่ำกว่า 18", expired: "หมด 60 วัน" };
const QUEUE_ICON = { report: Flag, tick: BadgeCheck, held: Hourglass }, QUEUE_TH = { report: "ถูกรายงาน", tick: "ขอติ๊กฟ้า", held: "ประกาศรอยืนยันทีม" };
const has = (q: string, ...fields: (string | null)[]) => { const hay = fields.join(" ").toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w)); };
type Go = (target: Target, act: Act) => void;
type Chip<T> = { id: string; label: string; test: (row: T) => boolean };

export function AdminNetworkView({ initial, tab: first, sample, canSample }: { initial: NetworkConsole | null; tab: NetworkTab; sample: boolean; canSample: boolean }) {
  const [data, setData] = useState(initial), [tab, setTab] = useState(first), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null);
  // On a phone the tabs run past the edge: keep the open one in sight.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => { const bar = tabs.current, on = bar?.querySelector<HTMLElement>("[aria-current]"); if (bar && on) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }, [tab]);
  const open = (id: NetworkTab) => { setTab(id); setProblem(null); window.history.replaceState(null, "", `/admin/network?tab=${id}${sample ? "&sample=1" : ""}`); };
  const go: Go = async (target, act) => {
    if (act.danger && !window.confirm(act.danger)) return;
    setBusy(true); setProblem(null);
    const r = await fetch("/api/admin/network", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...target, action: act.action }) }).catch(() => null);
    const d = r ? await r.json().catch(() => null) as { ok?: boolean; data?: NetworkConsole } | null : null;
    setBusy(false);
    if (!d?.ok || !d.data) { setProblem(r?.status === 404 ? "รายการนี้ไม่มีแล้ว รีเฟรชหน้าเพื่อดูล่าสุด" : r?.status === 401 ? "หมดเวลาเข้าสู่ระบบหลังบ้าน เข้าสู่ระบบใหม่แล้วลองอีกครั้ง" : "บันทึกไม่สำเร็จ ลองอีกครั้ง"); return; }
    setData(d.data);
  };
  const head = <AdminHeader title="Players network">{canSample && <a className="adm-btn" href={`/admin/network?tab=${tab}${sample ? "" : "&sample=1"}`}>{sample ? "กลับไปข้อมูลจริงของ dev" : "ดูด้วยข้อมูลตัวอย่าง"}</a>}</AdminHeader>;
  if (!data) return <div className="adm-page adm-net">{head}<section className="adm-card"><p role="alert">โหลดไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง</p></section></div>;
  const count: Partial<Record<NetworkTab, number>> = { queue: data.queue.length, players: data.players.length, teams: data.teams.length, listings: data.listings.length, posts: data.posts.length };
  const off = busy || sample;
  return <div className="adm-page adm-net">{head}
    {sample && <p className="adm-n-sample">ข้อมูลตัวอย่างทั้งหมด ไว้ดูหน้าตาเท่านั้น ปุ่มกดไม่ได้</p>}
    <nav ref={tabs} className="adm-n-tabs" aria-label="ส่วนของหน้านี้">{NETWORK_TABS.map(t => <button type="button" key={t.id} aria-current={tab === t.id ? "page" : undefined} data-hot={t.id === "queue" && data.queue.length ? "" : undefined} onClick={() => open(t.id)}>{t.th}{count[t.id] !== undefined && <b>{n(count[t.id]!)}</b>}</button>)}</nav>
    {problem && <p role="alert" className="adm-k-problem">{problem}</p>}
    {tab === "queue" && <Queue data={data} off={off} go={go} />}
    {tab === "growth" && <Growth data={data} />}
    {tab === "players" && <Players data={data} off={off} go={go} />}
    {tab === "teams" && <Teams data={data} off={off} go={go} />}
    {tab === "listings" && <Listings data={data} off={off} go={go} />}
    {tab === "posts" && <Posts data={data} off={off} go={go} />}
  </div>;
}

function Buttons({ target, acts, off, go }: { target: Target; acts: Act[]; off: boolean; go: Go }) {
  return <div className="adm-n-acts">{acts.map(a => <button type="button" key={a.action + a.label} data-danger={a.danger ? "" : undefined} disabled={off} onClick={() => go(a.target ?? target, a)}>{a.label}</button>)}</div>;
}

function Queue({ data, off, go }: { data: NetworkConsole; off: boolean; go: Go }) {
  if (!data.queue.length) return <section className="adm-card adm-n-clear"><CircleCheck size={28} aria-hidden /><h2>ไม่มีอะไรค้าง</h2><p>รายงานจากผู้ใช้และคำขอติ๊กฟ้าจะขึ้นที่นี่</p></section>;
  return <ul className="adm-n-list">{data.queue.map(q => { const Icon = QUEUE_ICON[q.type];
    return <li key={q.key} data-type={q.type}><div className="adm-n-main">
      <p className="adm-n-kind"><Icon size={14} aria-hidden />{QUEUE_TH[q.type]} · {when(q.at)}</p>
      <h3>{q.href ? <a href={q.href} target="_blank" rel="noreferrer">{q.title}</a> : q.title}</h3>
      {q.body && <blockquote>{q.body}</blockquote>}
      {q.lines.map(l => <p key={l}>{l}</p>)}
    </div><Buttons target={q.target} acts={q.actions} off={off} go={go} /></li>; })}</ul>;
}

function Growth({ data }: { data: NetworkConsole }) {
  const of = (id: string) => data.growth.find(g => g.id === id)?.all ?? 0;
  const open = data.listings.filter(l => l.state === "open"), interested = open.filter(l => l.interested).length;
  return <><section className="adm-card"><h2>คนใหม่และกิจกรรม</h2>
    <table className="adm-table adm-n-growth"><thead><tr><th /><th className="num">วันนี้</th><th className="num">7 วัน</th><th className="num">ทั้งหมด</th></tr></thead>
      <tbody>{data.growth.map(g => <tr key={g.id}><th>{g.label}</th><td className="num">{n(g.today)}</td><td className="num">{n(g.week)}</td><td className="num">{n(g.all)}</td></tr>)}</tbody></table>
    <p className="adm-foot">นับเฉพาะที่ยังอยู่ในระบบ (ที่ลบไปแล้วไม่นับ) ประกาศและโพสต์นับจาก 500 รายการล่าสุด</p></section>
    <section className="adm-card"><h2>ตอนนี้</h2><dl className="adm-facts">
      <div><dt>เปิดหาทีมอยู่</dt><dd>{n(data.players.filter(p => p.status === "live").length)} จาก {n(of("players"))} โปรไฟล์</dd></div>
      <div><dt>มีรูปโปรไฟล์</dt><dd>{n(data.players.filter(p => p.photo).length)} จาก {n(of("players"))} โปรไฟล์</dd></div>
      <div><dt>ทีมที่ได้ติ๊กฟ้า</dt><dd>{n(data.teams.filter(t => t.verified).length)} จาก {n(of("teams"))} ทีม</dd></div>
      <div><dt>ประกาศที่เปิดรับและมีคนสนใจ</dt><dd>{n(interested)} จาก {n(open.length)} ประกาศ</dd></div>
    </dl></section></>;
}

/** Search, filter chips and "show more" over one kind of row. */
function List<T extends { id: string }>({ rows, search, placeholder, chips, empty, children }: { rows: T[]; search: (row: T) => (string | null)[]; placeholder: string; chips: Chip<T>[]; empty: string; children: (row: T) => React.ReactNode }) {
  const [q, setQ] = useState(""), [chip, setChip] = useState("all"), [shown, setShown] = useState(PAGE);
  const found = useMemo(() => { const c = chips.find(x => x.id === chip); return rows.filter(r => (!c || c.test(r)) && (!q || has(q, ...search(r)))); }, [rows, q, chip, chips, search]);
  if (!rows.length) return <section className="adm-card"><p className="adm-foot">{empty}</p></section>;
  return <>
    <div className="adm-n-find"><label><Search size={16} aria-hidden /><input type="search" value={q} placeholder={placeholder} aria-label={placeholder} onChange={e => { setQ(e.target.value); setShown(PAGE); }} /></label>
      <div className="adm-chips" role="group" aria-label="กรอง">{[{ id: "all", label: "ทั้งหมด", test: () => true }, ...chips].map(c => { const k = c.id === "all" ? rows.length : rows.filter(c.test).length;
        return k || c.id === chip ? <button type="button" key={c.id} aria-pressed={chip === c.id} onClick={() => { setChip(c.id); setShown(PAGE); }}>{c.label} {n(k)}</button> : null; })}</div></div>
    {found.length ? <ul className="adm-n-list">{found.slice(0, shown).map(r => <li key={r.id}>{children(r)}</li>)}</ul> : <section className="adm-card"><p className="adm-foot">ไม่พบรายการที่ตรงกับที่ค้น</p></section>}
    {found.length > shown && <button type="button" className="adm-n-more" onClick={() => setShown(shown + PAGE)}>แสดงเพิ่ม (เหลือ {n(found.length - shown)})</button>}
  </>;
}
const Tag = ({ tone, children }: { tone?: "ok" | "warn" | "bad"; children: React.ReactNode }) => <span className="adm-n-tag" data-tone={tone}>{children}</span>;
type Row = { data: NetworkConsole; off: boolean; go: Go };

const PLAYER_CHIPS: Chip<PlayerRow>[] = [
  { id: "live", label: "เปิดหาทีม", test: p => p.status === "live" }, { id: "photo", label: "มีรูป", test: p => !!p.photo },
  ...(["reported", "duplicate", "dob", "minor"] as const).map(f => ({ id: f, label: FLAG_TH[f], test: (p: PlayerRow) => p.flags.includes(f) })),
  { id: "hidden", label: "ซ่อนอยู่", test: p => p.status === "hidden" }, { id: "removed", label: "ถูกระงับ", test: p => p.status === "removed" }];
const playerText = (p: PlayerRow) => [p.name, p.club, p.position, p.contact];
function Players({ data, off, go }: Row) {
  return <><p className="adm-foot">ซ่อน: เจ้าของกดแสดงเองได้อีก · ระงับบัญชี: กลับมาลงโปรไฟล์ โพสต์ หรือสร้างทีมไม่ได้จนกว่าจะยกเลิก</p>
    <List rows={data.players} search={playerText} placeholder="ค้นหาชื่อ สโมสร หรือช่องทางติดต่อ" chips={PLAYER_CHIPS} empty="ยังไม่มีโปรไฟล์นักเตะ">{p => <>
    {p.photo ? <a className="adm-n-photo" href={p.photo} target="_blank" rel="noreferrer"><img src={p.photo} alt={`รูปโปรไฟล์ของ ${p.name}`} width={56} height={56} loading="lazy" /></a> : <span className="adm-n-photo" aria-hidden>{p.name.slice(0, 1)}</span>}
    <div className="adm-n-main"><h3><a href={`/p/${p.id}`} target="_blank" rel="noreferrer">{p.name}</a></h3>
      <p>{[p.age !== null ? `${p.age} ปี` : "", p.position, p.club].filter(Boolean).join(" · ")}</p>
      <p>{p.contact || "ไม่มีช่องทางติดต่อ"}</p>
      <p className="adm-n-meta"><Tag tone={p.status === "live" || p.status === "found" ? "ok" : p.status === "removed" ? "bad" : undefined}>{PLAYER_STATUS[p.status]}</Tag>
        {p.flags.filter(f => f !== "self" && f !== "expired").map(f => <Tag key={f} tone={f === "reported" ? "bad" : "warn"}>{FLAG_TH[f]}</Tag>)}<span>ลงเมื่อ {when(p.createdAt)}</span><span>มีคนเปิดดูเบอร์ {n(p.looks)} ครั้ง</span></p></div>
    <Buttons target={{ kind: "player", id: p.id }} off={off} go={go} acts={[
      ...(p.status === "removed" ? [{ action: "unban", label: "ยกเลิกระงับ" }] : p.status === "hidden" ? [{ action: "show", label: "แสดง" }] : [{ action: "hide", label: "ซ่อน" }]),
      ...(p.photo ? [{ action: "removephoto", label: "ลบรูป", danger: `ลบรูปโปรไฟล์ของ ${p.name}? ย้อนกลับไม่ได้` }] : []),
      ...(p.status !== "removed" ? [{ action: "ban", label: "ระงับบัญชี", danger: `ระงับบัญชีของ ${p.name} และถอดโปรไฟล์ออก?` }] : []),
      { action: "delete", label: "ลบโปรไฟล์", danger: `ลบโปรไฟล์และโพสต์ทั้งหมดของ ${p.name}? ย้อนกลับไม่ได้` }]} />
  </>}</List>
    {data.banned.length > 0 && <section className="adm-card"><h2>บัญชีที่ระงับและไม่มีโปรไฟล์</h2><ul className="adm-n-list">{data.banned.map(b => <li key={b.id}><div className="adm-n-main"><h3>{b.name}</h3><p>ระงับเมื่อ {when(b.at)}</p></div><Buttons target={{ kind: "member", id: b.id }} acts={[{ action: "unban", label: "ยกเลิกระงับ" }]} off={off} go={go} /></li>)}</ul></section>}</>;
}

type TeamRow = NetworkConsole["teams"][number];
const TEAM_CHIPS: Chip<TeamRow>[] = [{ id: "ask", label: "ขอติ๊กฟ้า", test: t => !!t.ask }, { id: "verified", label: "มีติ๊กฟ้า", test: t => t.verified }, { id: "not", label: "ยังไม่ยืนยัน", test: t => !t.verified },
  { id: "open", label: "มีประกาศเปิดรับ", test: t => t.open > 0 }, { id: "reported", label: "ถูกรายงาน", test: t => t.reports > 0 }, { id: "hidden", label: "ซ่อนอยู่", test: t => t.status !== "active" }];
const teamText = (t: TeamRow) => [t.name, t.type, t.where, t.admins, t.contact];
function Teams({ data, off, go }: Row) {
  return <List rows={data.teams} search={teamText} placeholder="ค้นหาชื่อทีม จังหวัด หรือคนดูแล" chips={TEAM_CHIPS} empty="ยังไม่มีหน้าทีม">{t => <>
    <div className="adm-n-main"><h3><a href={`/o/${t.id}`} target="_blank" rel="noreferrer">{t.name}</a>{t.verified && <BadgeCheck size={16} className="adm-n-tick" aria-label="มีติ๊กฟ้า" />}</h3>
      <p>{t.type} · {t.where}</p><p>คนดูแล: {t.admins || "ไม่มีแล้ว"} · ติดต่อ: {t.contact || "—"}</p>
      {t.ask && <blockquote>ขอติ๊กฟ้า: {t.ask}</blockquote>}
      <p className="adm-n-meta">{t.status !== "active" && <Tag>ซ่อนอยู่</Tag>}{t.reports > 0 && <Tag tone="bad">ถูกรายงาน {t.reports}</Tag>}{t.held > 0 && <Tag tone="warn">ประกาศรอยืนยัน {t.held}</Tag>}<span>ประกาศเปิดรับ {t.open}</span><span>นักเตะในทีม {t.roster}</span><span>สร้าง {when(t.createdAt)}</span></p></div>
    <Buttons target={{ kind: "team", id: t.id }} off={off} go={go} acts={[
      t.verified ? { action: "unverify", label: "เอาติ๊กฟ้าออก" } : { action: "verify", label: "ให้ติ๊กฟ้า" }, ...(t.ask ? [{ action: "noask", label: "ไม่ให้ติ๊ก" }] : []),
      t.status === "active" ? { action: "hide", label: "ซ่อน" } : { action: "show", label: "แสดง" }, { action: "delete", label: "ลบทีม", danger: `ลบทีม ${t.name} พร้อมประกาศทั้งหมดของทีม? ย้อนกลับไม่ได้` }]} />
  </>}</List>;
}

type ListingRow = NetworkConsole["listings"][number];
const LISTING_CHIPS: Chip<ListingRow>[] = [...(["open", "held", "past", "closed", "removed"] as const).map(s => ({ id: s, label: LISTING_STATE[s], test: (l: ListingRow) => l.state === s })),
  { id: "fee", label: "เก็บเงินผู้เล่น", test: l => l.warn }, { id: "none", label: "เปิดรับแต่ยังไม่มีคนสนใจ", test: l => l.state === "open" && !l.interested }, { id: "reported", label: "ถูกรายงาน", test: l => l.reports > 0 }];
const listingText = (l: ListingRow) => [l.title, l.team, l.kind, l.where];
function Listings({ data, off, go }: Row) {
  return <List rows={data.listings} search={listingText} placeholder="ค้นหาชื่อประกาศ ทีม หรือสนาม" chips={LISTING_CHIPS} empty="ยังไม่มีประกาศหานักเตะ">{l => <>
    <div className="adm-n-main"><h3>{l.state === "removed" ? l.title : <a href={`/jobs/${l.id}`} target="_blank" rel="noreferrer">{l.title}</a>}</h3>
      <p>{l.kind} · {l.team}</p><p>{l.when} · {l.where}</p>
      <p className="adm-n-meta"><Tag tone={l.state === "open" ? "ok" : l.state === "held" ? "warn" : undefined}>{LISTING_STATE[l.state]}</Tag>{l.warn ? <Tag tone="warn">{l.money}</Tag> : <span>{l.money}</span>}{l.reports > 0 && <Tag tone="bad">ถูกรายงาน {l.reports}</Tag>}<span>สนใจ {n(l.interested)} คน</span><span>ลงเมื่อ {when(l.createdAt)}</span></p></div>
    <Buttons target={{ kind: "listing", id: l.id }} off={off} go={go} acts={[l.state === "removed" ? { action: "show", label: "นำกลับขึ้นเว็บ" } : { action: "hide", label: "ถอดออกจากเว็บ" },
      { action: "delete", label: "ลบประกาศ", danger: `ลบประกาศ "${l.title}"? ย้อนกลับไม่ได้` }]} />
  </>}</List>;
}

type PostRow = NetworkConsole["posts"][number];
const POST_CHIPS: Chip<PostRow>[] = [{ id: "clip", label: "มีคลิป", test: p => !!p.clip }, { id: "comments", label: "มีความเห็น", test: p => p.comments.length > 0 }, { id: "reported", label: "ถูกรายงาน", test: p => p.reports > 0 }];
const postText = (p: PostRow) => [p.name, p.body, ...p.comments.flatMap(c => [c.name, c.body])];
function Posts({ data, off, go }: Row) {
  return <List rows={data.posts} search={postText} placeholder="ค้นหาคำในโพสต์ ความเห็น หรือชื่อคน" chips={POST_CHIPS} empty="ยังไม่มีโพสต์">{p => <>
    <div className="adm-n-main"><h3>{p.handle ? <a href={`/p/${p.handle}`} target="_blank" rel="noreferrer">{p.name}</a> : p.name}</h3>
      <p className="adm-n-body">{p.body}</p>{p.clip && <p><a href={p.clip} target="_blank" rel="noreferrer nofollow">เปิดคลิป</a></p>}
      <p className="adm-n-meta">{p.reports > 0 && <Tag tone="bad">ถูกรายงาน {p.reports}</Tag>}{p.banned && <Tag tone="bad">คนโพสต์ถูกระงับ</Tag>}<span>{when(p.at)}</span><span>ถูกใจ {n(p.likes)}</span></p>
      {p.comments.length > 0 && <details><summary>ความเห็น {p.comments.length}</summary><ul className="adm-n-comments">{p.comments.map(c => <li key={c.id}><p><b>{c.name}</b> {c.body}</p>
        <Buttons target={{ kind: "post", id: p.id, comment: c.id }} acts={[{ action: "delete", label: "ลบ", danger: "ลบความเห็นนี้? ย้อนกลับไม่ได้" }]} off={off} go={go} /></li>)}</ul></details>}</div>
    <Buttons target={{ kind: "post", id: p.id }} off={off} go={go} acts={[{ action: "delete", label: "ลบโพสต์", danger: "ลบโพสต์นี้? ย้อนกลับไม่ได้" },
      ...(p.banned ? [] : [{ action: "ban", label: "ลบและระงับคนโพสต์", danger: `ลบโพสต์นี้และระงับบัญชีของ ${p.name}? โปรไฟล์จะถูกถอดออก และจะโพสต์ไม่ได้อีก` }])]} />
  </>}</List>;
}
