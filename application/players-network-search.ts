/**
 * "หานักเตะ" and "หาทีม" (called หาคน and หางาน until 23 Dec 2026), LinkedIn's two sides (owner 20 Dec 2026: "ออกแบบใหม่ครับ ให้อิงตาม LinkedIn ครับ จะมีหางานกับ
 * หาคนเนอะ"). หาคน (/people) = teams, coaches and scouts search players, like LinkedIn's people search. หางาน (/jobs)
 * = a player looks for a team: trials and teams that want players, like LinkedIn Jobs. Filters come from the address
 * (?pos=…), so the pages work without JavaScript and a search can be shared as a link. Pure code only here.
 */
import { SPORTS, isMinor, levelLine, positionWords, publicName, type NetworkProfile } from "./players-network";
import { REGION_TH, inArea, provinceIn, provinceWords, readArea, type Area } from "./thai-provinces";

export const POS_GROUPS = [
  { id: "GK", th: "ผู้รักษาประตู", ids: ["GK"] },
  { id: "DF", th: "กองหลัง", ids: ["CB", "LB", "RB"] },
  { id: "MF", th: "กองกลาง", ids: ["CDM", "CM", "CAM", "LM", "RM"] },
  { id: "FW", th: "กองหน้า", ids: ["LW", "RW", "ST"] },
] as const;
export const AGE_BANDS = [
  { id: "u15", th: "ต่ำกว่า 15", min: 0, max: 14 }, { id: "15-19", th: "15–19", min: 15, max: 19 },
  { id: "20-25", th: "20–25", min: 20, max: 25 }, { id: "26-34", th: "26–34", min: 26, max: 34 }, { id: "35", th: "35+", min: 35, max: 200 },
] as const;
export const LEVEL_FILTERS = SPORTS.football.levels;

export type PeopleQuery = { q: string; pos: string; age: string; level: string; prov: string; reg: string; open: boolean };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
export function readPeopleQuery(sp: Record<string, string | string[] | undefined>): PeopleQuery {
  const pos = one(sp.pos), age = one(sp.age), level = one(sp.level);
  return {
    q: one(sp.q).replace(/\s+/g, " ").trim().slice(0, 60),
    pos: POS_GROUPS.some(g => g.id === pos) ? pos : "",
    age: AGE_BANDS.some(b => b.id === age) ? age : "",
    level: LEVEL_FILTERS.some(l => l.id === level) ? level : "",
    ...readArea(sp),
    open: one(sp.open) === "1",
  };
}
/** The address of a search with one filter changed (a pill toggles: the same value again clears it). */
export function peopleHref(q: PeopleQuery, change: Partial<PeopleQuery>): string {
  const next = { ...q, ...change };
  for (const k of ["pos", "age", "level"] as const) if (k in change && change[k] === q[k]) next[k] = "";
  if ("open" in change && change.open === q.open) next.open = !q.open;
  const s = new URLSearchParams();
  if (next.q) s.set("q", next.q); if (next.pos) s.set("pos", next.pos); if (next.age) s.set("age", next.age);
  if (next.level) s.set("level", next.level); if (next.prov) s.set("prov", next.prov); else if (next.reg) s.set("reg", next.reg); if (next.open) s.set("open", "1");
  const str = s.toString();
  return `/people${str ? `?${str}` : ""}`;
}

/** LinkedIn's headline under the name: main position, age, level. */
export function headline(p: NetworkProfile): string {
  const cfg = SPORTS[p.sport], main = p.positions[0] ? cfg.positions.find(x => x.id === p.positions[0])?.th ?? p.positions[0] : "";
  return [main, p.age !== null ? `${p.age} ปี` : "", levelLine(p)].filter(Boolean).join(" · ");
}

export function matchesPeople(p: NetworkProfile, q: PeopleQuery): boolean {
  if (q.open && !p.seeking) return false;
  if (q.pos) { const g = POS_GROUPS.find(x => x.id === q.pos)!; if (!p.positions.some(id => (g.ids as readonly string[]).includes(id))) return false; }
  if (q.age) { const b = AGE_BANDS.find(x => x.id === q.age)!; if (p.age === null || p.age < b.min || p.age > b.max) return false; }
  if (q.level && p.level !== q.level && !p.wantLevels?.includes(q.level)) return false; // plays there or wants to
  if (q.prov && p.province !== q.prov) return false;
  // A region: lives there, or said they can play there.
  if (q.reg) { const th = REGION_TH[q.reg as keyof typeof REGION_TH]; if (p.region !== th && !p.wantRegions?.includes(th)) return false; }
  if (q.q) {
    // The public name (MINOR_PRIVACY off since 20 Dec 2026: the full name for everyone).
    const name = publicName(p.name, isMinor(p) && !p.minorShort);
    // The player's own "about" counts too: a province or school typed there is found (21 Dec 2026).
    const hay = [name, p.nickname, p.region, provinceWords(p.province), p.bio, ...p.positions.map(id => positionWords(p.sport, id)), ...p.career.map(c => c.team), ...p.skills, headline(p)].filter(Boolean).join(" ").toLowerCase();
    if (!q.q.toLowerCase().split(" ").every(w => hay.includes(w))) return false;
  }
  return true;
}

/** A trial or a team looking for players (LinkedIn's job post). Real ones come with team accounts (sprint 5). */
export type TeamListing = {
  id: string; demo?: boolean; team: string; teamSub: string; verified: boolean; title: string;
  where: string; when: string; positions: string[]; ages: string; level: string; cost: string; posted: string; interested: number;
  /** Real listings (sprint 5): where it and its team live, its kind, and a cost the player pays (shown in amber). */
  href?: string; teamHref?: string; kind?: string; costWarn?: boolean;
  /** First day, YYYY-MM-DD, for the date block on the card. */
  date?: string;
  province?: string; region?: string;
};
/** Listings in a province or region. One with no known province still shows for its team's region. */
export const listingsIn = (ls: TeamListing[], a: Area) => ls.filter(l => inArea(a, l.province ?? provinceIn(l.where), l.region));
export const DEMO_LISTINGS: TeamListing[] = [
  { id: "demo-l1", demo: true, kind: "trial", team: "สโมสร D", teamSub: "สโมสรไทยลีก 3 · ภาคเหนือ", verified: true, title: "เปิดคัดตัวนักเตะชุดใหญ่", where: "เชียงใหม่", when: "10 ม.ค. 2570", positions: ["ทุกตำแหน่ง"], ages: "18–25 ปี", level: "คัดตัว", cost: "คัดตัวฟรี", posted: "5 ชม.", interested: 41 },
  { id: "demo-l2", demo: true, kind: "recruit", team: "อะคาเดมี F", teamSub: "อะคาเดมีเยาวชน · ภาคกลาง", verified: true, title: "รับสมัครนักเตะ U15 และ U17", where: "นครปฐม", when: "ทุกเสาร์ ม.ค. 2570", positions: ["กองหลัง", "กองกลาง"], ages: "13–16 ปี", level: "รับเข้าทีม", cost: "ไม่มีค่าใช้จ่าย", posted: "1 วัน", interested: 18 },
  { id: "demo-l3", demo: true, kind: "recruit", team: "สโมสร G", teamSub: "สโมสรสมัครเล่น · กรุงเทพฯ", verified: false, title: "หาผู้รักษาประตูลงแข่งลีกสมัครเล่น", where: "กรุงเทพฯ", when: "เริ่มทันที", positions: ["ผู้รักษาประตู"], ages: "18–35 ปี", level: "รับเข้าทีม", cost: "ไม่มีค่าใช้จ่าย", posted: "2 วัน", interested: 7 },
  { id: "demo-l4", demo: true, kind: "trial", team: "มหาวิทยาลัย H", teamSub: "ทีมมหาวิทยาลัย · ภาคอีสาน", verified: true, title: "คัดนักกีฬาโควตาฟุตบอล ปีการศึกษา 2570", where: "ขอนแก่น", when: "1 ก.พ. 2570", positions: ["กองกลาง", "กองหน้า"], ages: "17–19 ปี", level: "คัดตัว", cost: "คัดตัวฟรี", posted: "3 วัน", interested: 25 },
  { id: "demo-l5", demo: true, kind: "guest", team: "ทีม K", teamSub: "ทีมบอลเดินสาย · ภาคกลาง", verified: false, title: "หาผู้รักษาประตูเสริม 1 คน ลงรายการ 7 คน", where: "สนามหญ้าเทียม อ.เมือง สุพรรณบุรี", when: "เสาร์ 9 ม.ค. 2570 · 9:00 น.", positions: ["ผู้รักษาประตู"], ages: "18–40 ปี", level: "หาผู้เล่นเสริม", cost: "ค่าตัว 500 บาท/นัด", posted: "3 ชม.", interested: 4 },
];

/**
 * LinkedIn's "people you may know", for football: same region, same kind of position, a team in common, open to
 * a team. Never the person themself or anyone already followed.
 */
export function suggestPeople(all: NetworkProfile[], me: NetworkProfile | null, following: readonly string[], limit = 12): { p: NetworkProfile; why: string }[] {
  const group = (id: string) => POS_GROUPS.find(g => (g.ids as readonly string[]).includes(id))?.id;
  const myGroups = new Set((me?.positions ?? []).map(group).filter(Boolean));
  const myTeams = new Set((me?.career ?? []).map(c => c.team.trim().toLowerCase()).filter(Boolean));
  return all.filter(p => p.handle !== me?.handle && !following.includes(p.handle)).map((p, i) => {
    const team = p.career.find(c => myTeams.has(c.team.trim().toLowerCase()))?.team;
    const near = !!me?.province && p.province === me.province, region = !!me?.region && p.region === me.region, pos = p.positions.some(x => myGroups.has(group(x)));
    const score = (team ? 4 : 0) + (near ? 1 : 0) + (region ? 2 : 0) + (pos ? 2 : 0) + (p.seeking ? 1 : 0) - i / 1000;
    const why = team ? `เคยอยู่ ${team} เหมือนคุณ` : near ? `อยู่${p.province}เหมือนคุณ` : region && pos ? "ภาคเดียวกัน ตำแหน่งใกล้กัน" : region ? `อยู่${p.region}เหมือนคุณ` : pos ? "เล่นตำแหน่งใกล้กับคุณ" : p.seeking ? "เพิ่งเปิดหาทีม" : "นักเตะในระบบ";
    return { p, why, score };
  }).sort((a, b) => b.score - a.score).slice(0, limit).map(({ p, why }) => ({ p, why }));
}
