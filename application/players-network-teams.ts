/**
 * Team pages and team listings, players network sprint 5 (owner 20 Dec 2026: "หน้าโปรไฟล์ทีมมียังครับ … ถ้าเป็นทีม
 * โรงเรียน หรือ บอลเดินสายอะครับ" and "คุณต้องคิด flow ทุกระดับนะครับเผื่อทุกอย่าง"). LinkedIn's company page and job
 * post, for every kind of team: Thai League clubs, academies, schools, universities, amateur clubs and บอลเดินสาย.
 * Pure code only (checks and the rules every page and route share); the store is players-network-teams.server.ts.
 *
 * The rules, in one place:
 *  - Anyone signed in can make a team page (at most 3), with up to 5 admins who join by an invite link.
 *  - Every team starts unverified (yellow warning). The back office gives the blue tick after checking.
 *  - A Thai League team, or a listing for players under 18, is held off the public lists until the team is verified,
 *    because those are the ones someone would fake to reach players or children.
 *  - No player under 18 is ever shown on any team page (school team pages included), so a child's profile never
 *    leads to a school.
 *  - "หาผู้เล่นเสริม" (a guest player for one match or one tournament, the บอลเดินสาย way) is for 18+ only.
 *  - Results a team types are marked "แจ้งเอง"; official Thai League figures stay in the data part of the site.
 */
import { REGIONS, type Region } from "./seeking";

export const TEAM_TYPES = [
  { id: "thai-league", th: "สโมสรไทยลีก", hint: "ไทยลีก 1–3 (ต้องยืนยันก่อนประกาศจะขึ้น)" },
  { id: "academy", th: "อะคาเดมี / ทีมเยาวชน", hint: "สโมสรเยาวชน โรงเรียนสอนฟุตบอล" },
  { id: "school", th: "ทีมโรงเรียน", hint: "ไม่แสดงนักเรียนอายุต่ำกว่า 18 ปีในหน้าทีม" },
  { id: "university", th: "ทีมมหาวิทยาลัย", hint: "ทีมมหาลัย โควตานักกีฬา" },
  { id: "amateur", th: "ทีมสมัครเล่น / ลีกท้องถิ่น", hint: "ลีกสมัครเล่น ทีมอำเภอ ทีมจังหวัด" },
  { id: "street", th: "ทีมบอลเดินสาย", hint: "ลงรายการตามสนาม หาผู้เล่นเสริมรายนัด" },
  { id: "futsal", th: "ทีมฟุตซอล", hint: "ฟุตซอลทุกระดับ" },
] as const;
export type TeamType = (typeof TEAM_TYPES)[number]["id"];
export const teamTypeTh = (t: TeamType) => TEAM_TYPES.find(x => x.id === t)?.th ?? t;
export const REGION_TH: Record<Region, string> = { BKK: "กรุงเทพฯ และปริมณฑล", CENTRAL: "ภาคกลาง", EAST: "ภาคตะวันออก", NORTH: "ภาคเหนือ", NORTHEAST: "ภาคอีสาน", SOUTH: "ภาคใต้", WEST: "ภาคตะวันตก" };

export const TEAM_LIMITS = { perMember: 3, admins: 5, roster: 60, results: 20, listingsOpen: 5, interest: 300, about: 600, name: 60 } as const;
export const TEAM_STATUSES = ["active", "hidden", "removed"] as const;
export type TeamStatus = (typeof TEAM_STATUSES)[number];

export type TeamAdmin = { member: string; name: string; role: string; at: number };
export type RosterEntry = { handle: string; name: string; role: string; at: number };
export type TeamResult = { id: string; date: string; event: string; opponent: string; score: string; note: string };
export type Team = {
  id: string; type: TeamType; name: string; region: Region; province: string; about: string; ground: string; founded: string;
  contact: string; // how players reach the team; shown only to signed-in members
  links: { facebook?: string; instagram?: string; tiktok?: string; youtube?: string; website?: string };
  admins: TeamAdmin[]; invite: string; // admins join by /o/<id>?join=<invite>
  roster: RosterEntry[]; pending: RosterEntry[]; // players ask to be listed; an admin approves (adults only)
  results: TeamResult[];
  verified: boolean; verifyAsk: { at: number; note: string } | null; status: TeamStatus;
  createdAt: number; updatedAt: number; createdBy: string;
};
/** What anyone may see: no admin member ids, no invite code, no contact (that needs sign-in). */
export type PublicTeam = Omit<Team, "admins" | "invite" | "contact" | "pending" | "createdBy" | "verifyAsk"> & {
  admins: { name: string; role: string }[]; hasContact: boolean; asked: boolean;
};
export const publicTeam = (t: Team): PublicTeam => {
  const { admins, invite: _i, contact, pending: _p, createdBy: _c, verifyAsk, ...rest } = t;
  return { ...rest, admins: admins.map(a => ({ name: a.name, role: a.role })), hasContact: !!contact, asked: !!verifyAsk };
};
export const isTeamId = (v: unknown): v is string => typeof v === "string" && /^t-[a-z0-9]{6,12}$/.test(v);
export const isAdmin = (t: Pick<Team, "admins">, member: string | null | undefined) => !!member && t.admins.some(a => a.member === member);

const str = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const text = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "";
const SOCIAL_HOSTS: Record<string, RegExp> = {
  facebook: /(^|\.)(facebook\.com|fb\.com|fb\.watch)$/, instagram: /(^|\.)instagram\.com$/, tiktok: /(^|\.)tiktok\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/, website: /./,
};
export function cleanLink(kind: string, v: unknown): string | undefined {
  if (typeof v !== "string" || !v.trim()) return undefined;
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    if (!SOCIAL_HOSTS[kind]?.test(u.hostname.replace(/^www\./, "").toLowerCase())) return undefined;
    return u.toString().slice(0, 200);
  } catch { return undefined; }
}

export type TeamInput = Pick<Team, "type" | "name" | "region" | "province" | "about" | "ground" | "founded" | "contact" | "links">;
export type TeamError = "type" | "name" | "region" | "contact";
/** A team's own details from a form. A name, a type and a region are needed; contact so players can reach the team. */
export function parseTeamInput(b: unknown): { ok: true; input: TeamInput } | { ok: false; error: TeamError } {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  const type = TEAM_TYPES.find(t => t.id === o.type)?.id;
  if (!type) return { ok: false, error: "type" };
  const name = str(o.name, TEAM_LIMITS.name);
  if (name.length < 2) return { ok: false, error: "name" };
  const region = REGIONS.find(r => r === o.region);
  if (!region) return { ok: false, error: "region" };
  const contact = str(o.contact, 160);
  if (contact.length < 3) return { ok: false, error: "contact" };
  const l = (o.links && typeof o.links === "object" ? o.links : {}) as Record<string, unknown>;
  const links: Team["links"] = {};
  for (const k of ["facebook", "instagram", "tiktok", "youtube", "website"] as const) { const u = cleanLink(k, l[k]); if (u) links[k] = u; }
  const founded = /^\d{4}$/.test(String(o.founded ?? "")) ? String(o.founded) : "";
  return { ok: true, input: { type, name, region, province: str(o.province, 40), about: text(o.about, TEAM_LIMITS.about), ground: str(o.ground, 80), founded, contact, links } };
}
export function parseResult(b: unknown, id: string): TeamResult | null {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  const date = typeof o.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : "";
  const event = str(o.event, 80), opponent = str(o.opponent, 60), score = str(o.score, 20), note = str(o.note, 120);
  if (!date || !(event || opponent)) return null;
  return { id, date, event, opponent, score, note };
}
/** Who sees the yellow box on a team page and its listings. */
export function teamWarning(t: Pick<Team, "verified" | "type">): string | null {
  if (t.verified) return null;
  return t.type === "thai-league"
    ? "ทีมนี้ยังไม่ได้รับการยืนยันว่าเป็นสโมสรจริง ประกาศของทีมจะยังไม่ขึ้นในหน้าหางานจนกว่า Project GM จะตรวจสอบ"
    : "ทีมนี้ยังไม่ได้รับการยืนยันจาก Project GM ตรวจสอบให้แน่ใจก่อนไปคัดตัว และอย่าโอนเงินให้ใคร";
}

// ---- Listings (LinkedIn's job post) ----
export const LISTING_KINDS = [
  { id: "trial", th: "คัดตัว", hint: "เปิดคัดตัวนักเตะ วันและสนามชัดเจน" },
  { id: "recruit", th: "รับนักเตะเข้าทีม", hint: "หานักเตะประจำทีม ทั้งฤดูกาล" },
  { id: "guest", th: "หาผู้เล่นเสริม", hint: "บอลเดินสาย รายนัดหรือรายรายการ มีค่าตัวต่อนัด อายุ 18 ปีขึ้นไป" },
] as const;
export type ListingKind = (typeof LISTING_KINDS)[number]["id"];
export const LISTING_POS = [
  { id: "ALL", th: "ทุกตำแหน่ง" }, { id: "GK", th: "ผู้รักษาประตู" }, { id: "DF", th: "กองหลัง" }, { id: "MF", th: "กองกลาง" }, { id: "FW", th: "กองหน้า" },
] as const;
export type ListingStatus = "open" | "closed" | "removed";
export type Listing = {
  id: string; team: string; kind: ListingKind; title: string; details: string; where: string;
  date: string; dateEnd: string; time: string; positions: string[]; ageMin: number; ageMax: number; slots: number | null;
  fee: number | null;  // คัดตัว / รับเข้าทีม: what the player pays (0 = free). Anything above 0 shows a warning.
  pay: number | null;  // หาผู้เล่นเสริม: what the team pays the player per match (blank = to talk).
  status: ListingStatus; createdAt: number; updatedAt: number; by: string;
};
export type Interest = { member: string; handle: string | null; name: string; minor: boolean; age: number | null; note: string; at: number };
export const isListingId = (v: unknown): v is string => typeof v === "string" && /^j-[a-z0-9]{6,12}$/.test(v);
export type ListingError = "kind" | "title" | "where" | "date" | "age" | "positions";

/** A listing from the team's form. `today` is Bangkok's date (YYYY-MM-DD). */
export function parseListingInput(b: unknown, today: string): { ok: true; input: Omit<Listing, "id" | "team" | "status" | "createdAt" | "updatedAt" | "by"> } | { ok: false; error: ListingError } {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  const kind = LISTING_KINDS.find(k => k.id === o.kind)?.id;
  if (!kind) return { ok: false, error: "kind" };
  const title = str(o.title, 80);
  if (title.length < 4) return { ok: false, error: "title" };
  const where = str(o.where, 80);
  if (where.length < 2) return { ok: false, error: "where" };
  const day = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) ? v : "";
  const date = day(o.date);
  // A listing needs a first day that is today or later, at most a year ahead. Recruiting all season: the start day.
  if (!date || date < today || date > addDays(today, 366)) return { ok: false, error: "date" };
  let dateEnd = day(o.dateEnd);
  if (dateEnd && (dateEnd < date || dateEnd > addDays(date, 120))) return { ok: false, error: "date" };
  if (!dateEnd) dateEnd = date;
  let ageMin = Math.round(Number(o.ageMin)), ageMax = Math.round(Number(o.ageMax));
  if (!Number.isFinite(ageMin) || !Number.isFinite(ageMax) || ageMin < 6 || ageMax > 70 || ageMin > ageMax) return { ok: false, error: "age" };
  if (kind === "guest" && ageMin < 18) ageMin = 18; // บอลเดินสาย guest players: adults only
  if (ageMin > ageMax) return { ok: false, error: "age" };
  const positions = Array.isArray(o.positions) ? [...new Set(o.positions.filter((p): p is string => LISTING_POS.some(x => x.id === p)))] : [];
  if (!positions.length) return { ok: false, error: "positions" };
  const money = (v: unknown) => { if (v === null || v === undefined || v === "") return null; const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : null; };
  const slots = money(o.slots);
  return { ok: true, input: {
    kind, title, details: text(o.details, 800), where, date, dateEnd, time: str(o.time, 40),
    positions: positions.includes("ALL") ? ["ALL"] : positions, ageMin, ageMax, slots: slots && slots <= 200 ? slots : null,
    fee: kind === "guest" ? null : money(o.fee), pay: kind === "guest" ? money(o.pay) : null,
  } };
}
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(day + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
}
/** Open to players: open, not past its last day, and its team up. */
export const listingOpen = (l: Pick<Listing, "status" | "dateEnd">, today: string) => l.status === "open" && l.dateEnd >= today;
/** Held back from public lists until the team is verified (see the rules at the top). */
export const listingHeld = (l: Pick<Listing, "ageMin">, t: Pick<Team, "verified" | "type">) => !t.verified && (t.type === "thai-league" || l.ageMin < 18);
/** Whether this player may press "สนใจ"; null = yes, otherwise why not (Thai, shown on the button). */
export function interestBlock(l: Pick<Listing, "kind" | "ageMin" | "ageMax">, age: number | null): string | null {
  if (l.kind === "guest" && (age === null || age < 18)) return "ผู้เล่นเสริมต้องอายุ 18 ปีขึ้นไป";
  if (age !== null && (age < l.ageMin - 1 || age > l.ageMax + 1)) return `ประกาศนี้รับอายุ ${l.ageMin}–${l.ageMax} ปี`;
  return null;
}
export const posTh = (ids: string[]) => ids.map(id => LISTING_POS.find(p => p.id === id)?.th ?? id).join(", ");
export const baht = (n: number) => `${n.toLocaleString("en-US")} บาท`;
export function moneyLine(l: Pick<Listing, "kind" | "fee" | "pay">): { text: string; warn: boolean } {
  if (l.kind === "guest") return { text: l.pay ? `ค่าตัว ${baht(l.pay)}/นัด` : "ค่าตัวคุยกันเอง", warn: false };
  if (l.fee === null || l.fee === 0) return { text: l.kind === "trial" ? "คัดตัวฟรี" : "ไม่มีค่าใช้จ่าย", warn: false };
  return { text: `มีค่าใช้จ่าย ${baht(l.fee)}`, warn: true };
}
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export function dayTh(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return y && m && d ? `${d} ${TH_MONTHS[m - 1]} ${y}` : day;
}
export const whenTh = (l: Pick<Listing, "date" | "dateEnd" | "time">) =>
  [l.dateEnd && l.dateEnd !== l.date ? `${dayTh(l.date)} – ${dayTh(l.dateEnd)}` : dayTh(l.date), l.time].filter(Boolean).join(" · ");
