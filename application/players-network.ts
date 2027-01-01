/**
 * Players network (ระบบฝากโปรไฟล์นักเตะ, owner 20 Dec 2026): a LinkedIn-style place for players of every level and
 * the people who look for them. One person, one profile per sport, so another sport is a config here, not a rewrite.
 * Schema: supabase/players/0001_players_network.sql. Store: players-network-store.server.ts. Pure code only here.
 *
 * Minors (under 18): no face photo, first name + surname initial in public, no school name, clips only after
 * sign-in, and a team's contact request waits for the parent's approval (owner, 20 Dec 2026).
 */
import { MINOR_PRIVACY, shortName } from "./seeking";

export const ADULT_AGE = 18;

export type SportId = "football" | "futsal";
export type SportConfig = {
  id: SportId; nameTh: string; nameEn: string; enabled: boolean;
  positions: { id: string; th: string; short?: string; x: number; y: number }[]; // x, y: 0–100 on a pitch drawn left (own goal) to right
  levels: { id: string; th: string }[];
};
const FOOTBALL_LEVELS = [
  { id: "student", th: "นักเรียน" }, { id: "university", th: "มหาลัย" }, { id: "street", th: "บอลเดินสาย" },
  { id: "amateur", th: "สมัครเล่น" }, { id: "semi_pro", th: "กึ่งอาชีพ" }, { id: "T3", th: "ไทยลีก 3" },
  { id: "T2", th: "ไทยลีก 2" }, { id: "T1", th: "ไทยลีก 1" }, { id: "abroad", th: "ต่างชาติ / ต่างประเทศ" },
];
export const SPORTS: Record<SportId, SportConfig> = {
  football: {
    id: "football", nameTh: "ฟุตบอล", nameEn: "Football", enabled: true, levels: FOOTBALL_LEVELS,
    positions: [
      { id: "GK", th: "ผู้รักษาประตู", short: "ประตู", x: 6, y: 50 }, { id: "CB", th: "เซ็นเตอร์แบ็ก", short: "เซ็นเตอร์", x: 22, y: 50 },
      { id: "LB", th: "แบ็กซ้าย", x: 26, y: 16 }, { id: "RB", th: "แบ็กขวา", x: 26, y: 84 },
      { id: "CDM", th: "กลางรับ", x: 40, y: 50 }, { id: "CM", th: "กองกลาง", x: 52, y: 50 },
      { id: "CAM", th: "กลางรุก", x: 64, y: 50 }, { id: "LM", th: "กลางซ้าย", x: 56, y: 18 },
      { id: "RM", th: "กลางขวา", x: 56, y: 82 }, { id: "LW", th: "ปีกซ้าย", x: 74, y: 18 },
      { id: "RW", th: "ปีกขวา", x: 74, y: 82 }, { id: "ST", th: "กองหน้า", x: 84, y: 50 },
    ],
  },
  futsal: {
    id: "futsal", nameTh: "ฟุตซอล", nameEn: "Futsal", enabled: false, levels: FOOTBALL_LEVELS.slice(0, 6),
    positions: [
      { id: "GK", th: "ผู้รักษาประตู", x: 8, y: 50 }, { id: "FIXO", th: "ฟิกโซ่", x: 32, y: 50 },
      { id: "ALA", th: "อลา", x: 55, y: 25 }, { id: "PIVO", th: "ปิโว่", x: 80, y: 50 },
    ],
  },
};

export type ClipProvider = "youtube" | "tiktok" | "facebook" | "official";
export type Clip = { provider: ClipProvider; url: string; title: string; note?: string; times?: string; pinned?: boolean };
/** `position`: an id from the sport's list; years are ค.ศ.; no `ended` with a `started` means still there. */
export type CareerEntry = { team: string; position?: string; level?: string; started?: string; ended?: string; note?: string; source: "self" | "official" };
export type Endorsement = { by: string; role: string; verified: boolean; quote: string };
export type SeasonStats = { season: string; apps: number | null; starts: number | null; goals: number | null; minutes: number | null; assists?: number | null; yellow?: number | null; red?: number | null };

export type NetworkProfile = {
  handle: string; sport: SportId; demo?: boolean;
  name: string; nickname?: string; birthYear?: number | null; age: number | null;
  nationality?: string; region?: string; level?: string;
  /** Levels the player wants to play at (หาทีม form): a wish, never shown as the level they play at. */
  wantLevels?: string[];
  filledBy: "self" | "parent"; official: boolean;
  positions: string[]; heightCm?: number | null; weightKg?: number | null; foot?: "right" | "left" | "both" | null; shirt?: number | null;
  bio?: string; skills: string[];
  seeking: boolean; availableFrom?: string | null;
  clips: Clip[]; career: CareerEntry[]; awards: { title: string; year: string }[];
  wishes: { label: string; value: string }[];
  stats?: SeasonStats | null; endorsements: Endorsement[];
  /** The adult player's own pages (Facebook, Instagram, TikTok, YouTube); never for a minor. */
  links?: { kind: "facebook" | "instagram" | "tiktok" | "youtube"; url: string }[];
  views30?: number; updated: string;
  /** Where the player lives; and every region they said they can play in. */
  province?: string; wantRegions?: string[];
  photo?: string | null;
  /** The name is already the public short form of a minor (from "หาทีม"). */
  minorShort?: boolean;
};

export const isMinor = (p: Pick<NetworkProfile, "age">) => p.age !== null && p.age < ADULT_AGE;
/** The word on a small pitch: "ปีกซ้าย", never "LW" (owner 23 Dec 2026: parents may not know the letters). */
export const positionShort = (sport: SportId, id: string) => { const p = SPORTS[sport].positions.find(x => x.id === id); return p?.short ?? p?.th ?? id; };
/** Other words people use for a position, for the หาทีม form's free text of before and for the search box. */
const POSITION_WORDS: Record<string, readonly string[]> = {
  GK: ["โกล", "ประตู", "นายทวาร", "goalkeeper", "keeper"], CB: ["เซ็นเตอร์", "เซนเตอร์", "เซ็นเตอร์แบ็ค", "กองหลังตัวกลาง", "กองหลัง", "centre back", "center back"],
  LB: ["แบ็คซ้าย", "แบคซ้าย", "กองหลัง", "left back"], RB: ["แบ็คขวา", "แบคขวา", "กองหลัง", "right back"], CDM: ["กองกลางตัวรับ", "มิดฟิลด์ตัวรับ", "ห้องเครื่อง", "กองกลาง", "defensive midfielder"],
  CM: ["มิดฟิลด์", "midfielder"], CAM: ["กองกลางตัวรุก", "มิดฟิลด์ตัวรุก", "หน้าต่ำ", "กองกลาง", "attacking midfielder"], LM: ["กองกลางซ้าย", "กองกลาง"], RM: ["กองกลางขวา", "กองกลาง"],
  LW: ["ปีก", "กองหน้า", "left winger"], RW: ["ปีก", "กองหน้า", "right winger"], ST: ["ศูนย์หน้า", "หน้าเป้า", "striker", "forward"],
};
export const positionWords = (sport: SportId, id: string) => [positionLabel(sport, id), ...(POSITION_WORDS[id] ?? [])].join(" ");
/** Free text → a position: "LW", "ปีกซ้าย" or "left winger"; "" when it names none, or could mean several ("ปีก"). */
export function positionId(text: string): string {
  const t = text.trim().toLowerCase(), all = SPORTS.football.positions;
  if (!t) return "";
  const own = all.find(p => p.id.toLowerCase() === t || p.th.toLowerCase() === t || p.short === t);
  if (own) return own.id;
  const hits = all.filter(p => POSITION_WORDS[p.id]?.includes(t));
  return hits.length === 1 ? hits[0].id : "";
}
/** What the public sees as a minor's name: first name and the surname's first letter. */
export function publicName(name: string, minor: boolean) {
  return minor && MINOR_PRIVACY ? shortName(name) : name;
}
export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  // A Thai leading vowel (เ แ โ ใ ไ) is not the word's first sound: "เสือ" → "ส".
  return parts.slice(0, 2).map(p => [...p.replace(/^["'“]/, "").replace(/^[เแโใไ](?=.)/, "")][0] ?? "").join("").toUpperCase();
};
export const levelLabel = (sport: SportId, id?: string) => SPORTS[sport].levels.find(l => l.id === id)?.th ?? id ?? "";
/** The level line on a card: where the player plays now, or else what they are after ("อยากเล่น ไทยลีก 3"). */
export const levelLine = (p: Pick<NetworkProfile, "sport" | "level" | "wantLevels">) => p.level ? levelLabel(p.sport, p.level) : p.wantLevels?.length ? `อยากเล่น ${levelLabel(p.sport, p.wantLevels[0])}` : "";
/**
 * A player's teams the way LinkedIn lists jobs (owner 2 Jan 2027): the current ones first, then by the year left,
 * newest first. Teams without a year keep their own order at the end.
 */
export function newestFirst<T>(rows: readonly T[], years: (r: T) => { from?: string; to?: string }): T[] {
  const rank = (r: T) => { const { from, to } = years(r); return from && !to ? [9999, Number(from)] : [Number(to) || 0, Number(from) || 0]; };
  return rows.map((r, i) => ({ r, i, k: rank(r) })).sort((a, b) => b.k[0] - a.k[0] || b.k[1] - a.k[1] || a.i - b.i).map(x => x.r);
}
/** Whole years at a team, from the years alone: null when unknown or under one. */
export function yearsAt(c: Pick<CareerEntry, "started" | "ended">, thisYear: number): number | null {
  const n = (Number(c.ended) || thisYear) - Number(c.started || NaN);
  return n >= 1 ? n : null;
}
export const positionLabel = (sport: SportId, id: string) => SPORTS[sport].positions.find(p => p.id === id)?.th ?? id;

/** A clip link the profile may embed: the provider's own player, never a copy of the file. */
export function clipEmbed(c: Clip): string | null {
  try {
    const u = new URL(c.url);
    if (c.provider === "youtube" || c.provider === "official") {
      const id = u.hostname.includes("youtu.be") ? u.pathname.slice(1) : u.searchParams.get("v") ?? (u.pathname.startsWith("/shorts/") ? u.pathname.split("/")[2] : null);
      return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
  } catch { /* not a link */ }
  return null;
}

export type FeedPost = {
  id: string; kind: "text" | "clip" | "seeking" | "official_goal" | "trial" | "achievement";
  author: { name: string; sub: string; verified?: boolean; site?: boolean; handle?: string; photo?: string | null; team?: string };
  when: string; body: string; clip?: Clip | null;
  /** A picture with the post (samples only for now: drawings in public/network/samples, marked "ภาพตัวอย่าง"). */
  image?: { src: string; alt: string } | null;
  goal?: { score: string; detail: string; league: string } | null;
  trial?: { title: string; detail: string; tags: string[]; href?: string } | null;
  likes: number; comments: number; demo?: boolean; minorAuthor?: boolean;
  /** Real posts only (sprint 4): what this visitor did and may do. A child's post takes no comments. */
  social?: { liked: boolean; comments: PublicComment[]; commentsOff: boolean; mine: boolean };
};
export type PublicComment = { id: string; at: number; name: string; handle: string | null; body: string; mine: boolean };
