/**
 * Back office › Players network (22 Dec 2026, owner: "ระหว่างนี้ดูหน้า admin ทีครับ dev เพิ่มส่วนนี้ที"): one page to run
 * the network from. Pure code only: raw records in, what the page shows out (players-network-admin.server.ts reads them).
 *
 * The queue holds only things the owner can finish: reports, blue tick requests, and Thai League teams whose listings
 * are held until the team is checked. Everything else (claimed twice, under 18 …) is a filter on the lists, so an
 * empty queue really means nothing is waiting.
 */
import { POSITIONS, REPORT_REASONS, ageOn, flagsOf, type SeekFlag, type SeekProfile, type SeekReport } from "./seeking";
import { REGION_TH, listingHeld, listingOpen, moneyLine, teamTypeTh, whenTh, LISTING_KINDS, type Listing, type Team } from "./players-network-teams";
import type { Comment, Report, StoredPost } from "./players-network-social.server";

/** The page's parts, in order; ?tab= opens one. Here, not in the client view, because the server page reads it too. */
export const NETWORK_TABS = [{ id: "queue", th: "รอจัดการ" }, { id: "growth", th: "การเติบโต" }, { id: "players", th: "นักเตะ" }, { id: "teams", th: "ทีม" }, { id: "listings", th: "ประกาศ" }, { id: "posts", th: "โพสต์" }] as const;
export type NetworkTab = (typeof NETWORK_TABS)[number]["id"];

export type ConsoleInput = {
  now: number; profiles: SeekProfile[]; seekReports: SeekReport[]; looks: Map<string, number>; photos: Map<string, string>;
  teams: Team[]; listings: Listing[]; interest: Map<string, { at: number }[]>;
  posts: StoredPost[]; likes: Map<string, string[]>; comments: Map<string, Comment[]>; reports: Report[];
  members: { id: string; name: string; email: string; createdAt: number }[]; banned: Map<string, number>;
};

/** What a button does: the route (app/api/admin/network) checks every one again. */
export type Target = { kind: "player" | "team" | "listing" | "post" | "member"; id: string; comment?: string };
export type Act = { action: string; label: string; danger?: string; target?: Target };
export type Count = { today: number; week: number; all: number };
export type GrowthRow = { id: string; label: string } & Count;
export type QueueItem = { key: string; type: "report" | "tick" | "held"; title: string; body: string; lines: string[]; at: number; href: string | null; target: Target; actions: Act[] };
export type PlayerRow = { id: string; name: string; age: number | null; position: string; club: string; status: "live" | "ended" | "found" | "hidden" | "removed"; flags: SeekFlag[]; reports: number;
  contact: string; looks: number; photo: string | null; createdAt: number; updatedAt: number };
export type TeamRow = { id: string; name: string; type: string; where: string; status: string; verified: boolean; ask: string | null; admins: string; contact: string; open: number; held: number; roster: number; reports: number; createdAt: number };
export type ListingState = "open" | "held" | "closed" | "past" | "removed";
export type ListingRow = { id: string; title: string; kind: string; team: string; teamId: string; where: string; when: string; money: string; warn: boolean; state: ListingState; interested: number; reports: number; createdAt: number };
export type PostRow = { id: string; name: string; handle: string | null; body: string; clip: string | null; likes: number; comments: { id: string; name: string; body: string; at: number }[]; reports: number; banned: boolean; at: number };
export type BannedRow = { id: string; name: string; at: number };
export type NetworkConsole = { now: number; growth: GrowthRow[]; queue: QueueItem[]; players: PlayerRow[]; teams: TeamRow[]; listings: ListingRow[]; posts: PostRow[]; banned: BannedRow[] };

/** The network's visits on the overview (players-network-admin.server.ts takes them from the Usage numbers). */
export type NetworkVisits = { today: { visitors: number; profile: number; views: number }; week: { visitors: number; profile: number; views: number }; /** % of all visitors on a phone */ phone: number | null; bots: number;
  pages: { section: string; views: number; visitors: number }[] };
export type LatestRow = { key: string; kind: "นักเตะ" | "ทีม" | "ประกาศ" | "โพสต์"; title: string; sub: string; at: number; href: string | null };
/** What was put on the site last, of every kind, newest first: the overview's list. */
export function latestOf(c: Pick<NetworkConsole, "players" | "teams" | "listings" | "posts">, n = 8): LatestRow[] {
  return [
    ...c.players.slice(0, n).map((p): LatestRow => ({ key: `p${p.id}`, kind: "นักเตะ", title: p.name, sub: [p.position, p.age === null ? "" : `อายุ ${p.age}`].filter(Boolean).join(" · "), at: p.createdAt, href: p.status === "removed" || p.status === "hidden" ? null : `/p/${p.id}` })),
    ...c.teams.slice(0, n).map((t): LatestRow => ({ key: t.id, kind: "ทีม", title: t.name, sub: [t.type, t.where].filter(Boolean).join(" · "), at: t.createdAt, href: t.status === "active" ? `/o/${t.id}` : null })),
    ...c.listings.slice(0, n).map((l): LatestRow => ({ key: l.id, kind: "ประกาศ", title: l.title, sub: l.team, at: l.createdAt, href: l.state === "open" || l.state === "closed" || l.state === "past" ? `/jobs/${l.id}` : null })),
    ...c.posts.slice(0, n).map((p): LatestRow => ({ key: p.id, kind: "โพสต์", title: cut(p.body, 80) || "คลิป", sub: p.name, at: p.at, href: p.handle ? `/p/${p.handle}` : null })),
  ].sort((a, b) => b.at - a.at).slice(0, n);
}

const DAY = 86_400_000;
export const bangkokDayOf = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);
/** Today = Bangkok's calendar day; week = today and the six days before it. */
export function countNew(times: number[], now: number): Count {
  const today = bangkokDayOf(now), from = bangkokDayOf(now - 6 * DAY);
  let t = 0, w = 0;
  for (const ms of times) { const d = bangkokDayOf(ms); if (d > today || d < from) continue; w++; if (d === today) t++; }
  return { today: t, week: w, all: times.length };
}

const POSITION_TH: Record<(typeof POSITIONS)[number], string> = { GK: "ผู้รักษาประตู", DF: "กองหลัง", MF: "กองกลาง", FW: "กองหน้า" };
const REASON_TH: Record<(typeof REPORT_REASONS)[number], string> = { fee: "เรียกเก็บเงิน", fake: "ไม่ใช่ตัวจริง", wrong: "ข้อมูลผิด", other: "อื่นๆ" };
const CONTACT_TH: Record<string, string> = { phone: "โทร", line: "LINE", email: "อีเมล", facebook: "Facebook", instagram: "Instagram" };
/** "fake: he is not this player" → "ไม่ใช่ตัวจริง: he is not this player" (profile reports keep the reason's code). */
export function reasonTh(reason: string): string {
  const [code, ...rest] = reason.split(": "), th = REASON_TH[code as keyof typeof REASON_TH];
  return th ? [th, rest.join(": ")].filter(Boolean).join(": ") : reason;
}
const cut = (s: string, n: number) => s.length > n ? s.slice(0, n).trimEnd() + "…" : s;

function playerStatus(p: SeekProfile, now: number): PlayerRow["status"] {
  if (p.status !== "active") return p.status;
  return p.expiresAt > now ? "live" : "ended";
}
function contactOf(p: SeekProfile): string {
  if (p.guardian) return `ผู้ปกครอง ${p.guardian.name} ${p.guardian.contact}`.trim();
  return Object.entries(p.contacts).filter(([, c]) => c.value).map(([k, c]) => `${CONTACT_TH[k] ?? k} ${c.value}${c.show ? "" : " (ไม่โชว์)"}`).join(" · ");
}
export function listingState(l: Listing, t: Team | undefined, today: string): ListingState {
  if (l.status === "removed") return "removed";
  if (l.status === "closed") return "closed";
  if (!listingOpen(l, today)) return "past";
  return t && listingHeld(l, t) ? "held" : "open";
}

export function buildConsole(x: ConsoleInput): NetworkConsole {
  const { now } = x, today = bangkokDayOf(now);
  const teamById = new Map(x.teams.map(t => [t.id, t])), postById = new Map(x.posts.map(p => [p.id, p]));
  const listingById = new Map(x.listings.map(l => [l.id, l])), profileById = new Map(x.profiles.map(p => [p.id, p]));
  const seekReportsOf = Map.groupBy(x.seekReports, r => r.id), netReportsOf = Map.groupBy(x.reports, r => r.post);
  const reportCount = (id: string) => netReportsOf.get(id)?.length ?? 0;

  // Reports on a profile come from two buttons: the profile's own, and the one on its "เปิดหาทีม" post in the feed.
  const players: PlayerRow[] = x.profiles.map(p => {
    const reports = (seekReportsOf.get(p.id)?.length ?? 0) + (netReportsOf.get(`seek-${p.id}`)?.filter(r => !r.comment).length ?? 0);
    return { id: p.id, name: p.name, age: ageOn(p.dob, today), position: POSITION_TH[p.position] ?? p.position, club: p.official ? `${p.official.club} (${p.official.league})` : "",
      status: playerStatus(p, now), flags: flagsOf(p, x.profiles, reports, today, now), reports, contact: contactOf(p), looks: x.looks.get(p.id) ?? 0,
      photo: x.photos.get(p.id) ?? null, createdAt: p.createdAt, updatedAt: p.updatedAt };
  }).sort((a, b) => b.createdAt - a.createdAt);

  const listings: ListingRow[] = x.listings.map(l => { const t = teamById.get(l.team), m = moneyLine(l);
    return { id: l.id, title: l.title, kind: LISTING_KINDS.find(k => k.id === l.kind)?.th ?? l.kind, team: t?.name ?? "ทีมที่ลบแล้ว", teamId: l.team, where: l.where, when: whenTh(l),
      money: m.text, warn: m.warn, state: listingState(l, t, today), interested: x.interest.get(l.id)?.length ?? 0, reports: reportCount(l.id), createdAt: l.createdAt }; })
    .sort((a, b) => b.createdAt - a.createdAt);
  const listingsOf = Map.groupBy(listings, l => l.teamId);

  const teams: TeamRow[] = x.teams.map(t => { const ls = listingsOf.get(t.id) ?? [];
    return { id: t.id, name: t.name, type: teamTypeTh(t.type), where: t.province || REGION_TH[t.region], status: t.status, verified: t.verified, ask: t.verifyAsk && !t.verified ? t.verifyAsk.note || "ไม่ได้แนบหลักฐาน" : null,
      admins: t.admins.map(a => [a.name, a.role].filter(Boolean).join(" · ")).join(", "), contact: t.contact, open: ls.filter(l => l.state === "open").length, held: ls.filter(l => l.state === "held").length,
      roster: t.roster.length, reports: reportCount(t.id), createdAt: t.createdAt }; })
    .sort((a, b) => b.createdAt - a.createdAt);

  const posts: PostRow[] = x.posts.map(p => ({ id: p.id, name: p.author.name, handle: p.author.handle || null, body: p.body, clip: p.clip?.url ?? null, likes: x.likes.get(p.id)?.length ?? 0,
    comments: (x.comments.get(p.id) ?? []).map(c => ({ id: c.id, name: c.name, body: c.body, at: c.at })), reports: reportCount(p.id), banned: x.banned.has(p.owner), at: p.at }))
    .sort((a, b) => b.at - a.at);

  // ---- The queue ----
  const queue: QueueItem[] = [];
  const keep: Act = { action: "keep", label: "ไม่ผิด ปิดรายงาน" };
  const reported = (key: string, rs: { at: number; reason: string }[], item: Pick<QueueItem, "title" | "body" | "href" | "target" | "actions">) => queue.push({ key, type: "report", at: Math.max(...rs.map(r => r.at)),
    lines: [`${rs.length} รายงาน: ${[...new Set(rs.map(r => reasonTh(r.reason)).filter(Boolean))].slice(0, 5).join(" / ") || "ไม่ได้บอกเหตุผล"}`], ...item });

  const profileReports = new Map<string, { at: number; reason: string }[]>();
  for (const r of x.seekReports) profileReports.set(r.id, [...(profileReports.get(r.id) ?? []), r]);
  for (const r of x.reports) if (r.post.startsWith("seek-") && !r.comment) profileReports.set(r.post.slice(5), [...(profileReports.get(r.post.slice(5)) ?? []), r]);
  for (const [id, rs] of profileReports) { const p = profileById.get(id), target: Target = { kind: "player", id };
    reported(`player:${id}`, rs, { title: p ? `โปรไฟล์: ${p.name}` : "โปรไฟล์ที่ลบแล้ว", body: p ? cut(p.bio, 160) : "", href: p ? `/p/${id}` : null, target,
      actions: p ? [keep, ...(p.status === "active" || p.status === "found" ? [{ action: "hide", label: "ซ่อนโปรไฟล์" }] : []), { action: "ban", label: "ระงับบัญชี", danger: `ระงับบัญชีของ ${p.name} และถอดโปรไฟล์ออก?` }] : [keep] }); }

  for (const [key, rs] of Map.groupBy(x.reports.filter(r => !(r.post.startsWith("seek-") && !r.comment)), r => `${r.post}#${r.comment ?? ""}`)) {
    const { post: id, comment } = rs[0];
    if (comment) {
      const c = x.comments.get(id)?.find(y => y.id === comment), handle = id.startsWith("seek-") ? id.slice(5) : postById.get(id)?.author.handle;
      reported(key, rs, { title: c ? `ความเห็นของ ${c.name}` : "ความเห็นที่ลบแล้ว", body: c ? cut(c.body, 200) : "", href: c && handle ? `/p/${handle}` : null, target: { kind: "post", id, comment },
        actions: c ? [keep, { action: "delete", label: "ลบความเห็น", danger: "ลบความเห็นนี้? ย้อนกลับไม่ได้" }, { action: "ban", label: "ลบและระงับคนเขียน", danger: `ลบความเห็นนี้และระงับบัญชีของ ${c.name}? โปรไฟล์จะถูกถอดออก และจะโพสต์ไม่ได้อีก` }] : [keep] });
    } else if (id.startsWith("t-")) { const t = teamById.get(id);
      reported(key, rs, { title: t ? `ทีม: ${t.name}` : "ทีมที่ลบแล้ว", body: t ? cut(t.about, 160) : "", href: t ? `/o/${id}` : null, target: { kind: "team", id },
        actions: t ? [keep, ...(t.status === "active" ? [{ action: "hide", label: "ซ่อนทีม" }] : [])] : [keep] });
    } else if (id.startsWith("j-")) { const l = listingById.get(id);
      reported(key, rs, { title: l ? `ประกาศ: ${l.title}` : "ประกาศที่ลบแล้ว", body: l ? cut([teamById.get(l.team)?.name, moneyLine(l).text, l.details].filter(Boolean).join(" · "), 200) : "", href: l && l.status !== "removed" ? `/jobs/${id}` : null, target: { kind: "listing", id },
        actions: l ? [keep, ...(l.status !== "removed" ? [{ action: "hide", label: "ถอดประกาศ" }] : [])] : [keep] });
    } else { const p = postById.get(id);
      reported(key, rs, { title: p ? `โพสต์ของ ${p.author.name}` : "โพสต์ที่ลบแล้ว", body: p ? cut(p.body, 200) : "", href: p?.author.handle ? `/p/${p.author.handle}` : null, target: { kind: "post", id },
        actions: p ? [keep, { action: "delete", label: "ลบโพสต์", danger: "ลบโพสต์นี้? ย้อนกลับไม่ได้" }, { action: "ban", label: "ลบและระงับคนโพสต์", danger: `ลบโพสต์นี้และระงับบัญชีของ ${p.author.name}? โปรไฟล์จะถูกถอดออก และจะโพสต์ไม่ได้อีก` }] : [keep] });
    }
  }
  for (const t of x.teams) {
    if (t.verified || t.status !== "active") continue;
    const held = (listingsOf.get(t.id) ?? []).filter(l => l.state === "held");
    if (!t.verifyAsk && !held.length) continue;
    queue.push({ key: `tick:${t.id}`, type: t.verifyAsk ? "tick" : "held", title: t.name, body: t.verifyAsk ? t.verifyAsk.note || "ไม่ได้แนบหลักฐาน" : "",
      lines: [[teamTypeTh(t.type), t.province || REGION_TH[t.region]].join(" · "), `ติดต่อ: ${t.contact || "—"}`, ...(held.length ? [`มีประกาศรอขึ้น ${held.length} รายการ จะขึ้นเมื่อยืนยันทีม`] : [])],
      at: t.verifyAsk?.at ?? Math.max(...held.map(l => l.createdAt)), href: `/o/${t.id}`, target: { kind: "team", id: t.id },
      actions: [{ action: "verify", label: "ยืนยันทีม ให้ติ๊กฟ้า" }, ...(t.verifyAsk ? [{ action: "noask", label: "ไม่ให้ติ๊ก" }] : []), { action: "hide", label: "ซ่อนทีม" }] });
  }
  queue.sort((a, b) => Number(b.type === "report") - Number(a.type === "report") || b.at - a.at);

  const flat = <T extends { at: number }>(m: Map<string, T[]>) => [...m.values()].flat().map(v => v.at);
  const growth: GrowthRow[] = [
    { id: "members", label: "สมาชิกที่เข้าสู่ระบบ (ทั้งเว็บ)", ...countNew(x.members.map(m => m.createdAt), now) },
    { id: "players", label: "โปรไฟล์นักเตะ", ...countNew(x.profiles.map(p => p.createdAt), now) },
    { id: "teams", label: "หน้าทีม", ...countNew(x.teams.map(t => t.createdAt), now) },
    { id: "listings", label: "ประกาศหานักเตะ", ...countNew(x.listings.map(l => l.createdAt), now) },
    { id: "interest", label: "กดสนใจประกาศ", ...countNew(flat(x.interest), now) },
    { id: "posts", label: "โพสต์", ...countNew(x.posts.map(p => p.at), now) },
    { id: "comments", label: "ความเห็น", ...countNew(flat(x.comments), now) },
  ];
  // Banned accounts whose profile is on the players list are lifted there; the rest would have nowhere to be found.
  const owners = new Set(x.profiles.filter(p => p.status === "removed").map(p => p.owner)), member = new Map(x.members.map(m => [m.id, m]));
  const banned = [...x.banned].filter(([id]) => !owners.has(id)).map(([id, at]) => ({ id, at, name: member.get(id) ? [member.get(id)!.name, member.get(id)!.email].filter(Boolean).join(" · ") : "บัญชีที่ลบแล้ว" }));
  return { now, growth, queue, players, teams, listings, posts, banned };
}
