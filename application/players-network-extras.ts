/**
 * The LinkedIn-style parts of a player profile (sprint 2, owner 20 Dec 2026): nickname, exact positions, skills,
 * team history, awards, clips with titles, personal links and who sees the profile in the feed. They sit beside
 * the "หาทีม" profile (application/seeking.ts), which keeps the core facts (name, birth date, contact, what the
 * player wants), so every existing หาทีม profile is already a network profile and nothing has to be moved.
 * Everything here is what the player (or parent) says: it shows with the "แจ้งเอง" tag, never as official data.
 * Minors: no personal links are kept, clips show only to signed-in visitors (app/players-network-view.tsx).
 */
import { MINOR_PRIVACY, cleanUrl } from "./seeking";
import { SPORTS, newestFirst, type CareerEntry, type Clip, type NetworkProfile } from "./players-network";
import { clipProvider } from "./players-network-seek";
import { yearCe, yearTh } from "./thai-year";

export const LINK_KINDS = ["facebook", "instagram", "tiktok", "youtube"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export const LIMITS = { positions: 3, skills: 10, career: 15, awards: 10, clips: 8, links: 4 } as const;
export const EXTRAS_MAX_BYTES = 12000;

/** Suggested skills (a player may type others). */
export const SKILL_IDEAS = ["เลี้ยงบอล", "จ่ายบอลไกล", "จ่ายสั้น", "ยิงไกล", "จบสกอร์", "โหม่ง", "ความเร็ว", "อึด วิ่งทั้งเกม", "แย่งบอล", "อ่านเกม", "ลูกตั้งเตะ", "เปิดบอล", "ใช้ได้สองเท้า", "เซฟลูกยิง", "ออกบอลด้วยเท้า", "ผู้นำในสนาม"];

export type ExtraCareer = { team: string; position: string; level: string; from: string; to: string; note: string };
export type ExtraClip = { url: string; title: string; note: string };
export type ProfileExtras = {
  nickname: string;
  positions: string[];
  skills: string[];
  career: ExtraCareer[];
  awards: { title: string; year: string }[];
  clips: ExtraClip[];
  links: { kind: LinkKind; url: string }[];
  /** Show the profile's posts in the feed ("เปิดหาทีม" and later ones). The profile page itself stays reachable. */
  inFeed: boolean;
  updatedAt: number;
};

export const emptyExtras = (): ProfileExtras => ({ nickname: "", positions: [], skills: [], career: [], awards: [], clips: [], links: [], inFeed: true, updatedAt: 0 });

const str = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const year = (v: unknown) => { const s = yearCe(str(v, 4)); return /^(19[5-9]\d|20\d\d)$/.test(s) ? s : ""; };
const list = (v: unknown) => Array.isArray(v) ? v : [];
const LINK_HOST: Record<LinkKind, RegExp> = {
  facebook: /(^|\.)(facebook\.com|fb\.com|fb\.watch)$/, instagram: /(^|\.)instagram\.com$/,
  tiktok: /(^|\.)tiktok\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/,
};
const hostOf = (url: string) => { try { return new URL(url).hostname.toLowerCase(); } catch { return ""; } };

export const emptyCareer = (): ExtraCareer => ({ team: "", position: "", level: "", from: "", to: "", note: "" });
/** The teams as the form shows them: years in พ.ศ. */
export const careerForForm = (rows: readonly ExtraCareer[]): ExtraCareer[] => rows.map(c => ({ ...c, from: yearTh(c.from), to: yearTh(c.to) }));
/** The teams a person sent, cleaned and newest first. /me and the sign-up form (/find-team) both save them through here. */
export function parseCareer(v: unknown): ExtraCareer[] {
  const sport = SPORTS.football;
  const rows = list(v).map(x => { const c = (x ?? {}) as Record<string, unknown>; const lv = str(c.level, 12), pos = str(c.position, 6), from = year(c.from), to = year(c.to);
    // Years typed the wrong way round are turned, not refused.
    const turned = !!from && !!to && to < from;
    return { team: str(c.team, 60), position: sport.positions.some(p => p.id === pos) ? pos : "", level: sport.levels.some(l => l.id === lv) ? lv : "",
      from: turned ? to : from, to: turned ? from : to, note: str(c.note, 120) }; }).filter(c => c.team).slice(0, LIMITS.career);
  return newestFirst(rows, c => c);
}
export const careerEntries = (rows: readonly ExtraCareer[]): CareerEntry[] =>
  rows.map(c => ({ team: c.team, position: c.position || undefined, level: c.level || undefined, started: c.from || undefined, ended: c.to || undefined, note: c.note || undefined, source: "self" }));

/**
 * What a person sent, cleaned: unknown fields dropped, lengths and counts capped, links only to the sites named,
 * levels and positions only from the sport's list. A minor keeps no personal links.
 */
export function parseExtras(body: unknown, minor: boolean, now = Date.now()): ProfileExtras {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const sport = SPORTS.football;
  const positions = list(b.positions).map(x => str(x, 6).toUpperCase()).filter((x, i, a) => sport.positions.some(p => p.id === x) && a.indexOf(x) === i).slice(0, LIMITS.positions);
  const skills = list(b.skills).map(x => str(x, 30)).filter((x, i, a) => x && a.indexOf(x) === i).slice(0, LIMITS.skills);
  const career = parseCareer(b.career);
  const awards = list(b.awards).map(x => { const a = (x ?? {}) as Record<string, unknown>; return { title: str(a.title, 80), year: year(a.year) }; }).filter(a => a.title).slice(0, LIMITS.awards);
  const clips = list(b.clips).map(x => { const c = (x ?? {}) as Record<string, unknown>; const url = cleanUrl(c.url) ?? "";
    return { url: url && clipProvider(url) ? url : "", title: str(c.title, 60), note: str(c.note, 80) }; }).filter(c => c.url).slice(0, LIMITS.clips);
  const links = minor && MINOR_PRIVACY ? [] : list(b.links).map(x => { const l = (x ?? {}) as Record<string, unknown>; const kind = LINK_KINDS.find(k => k === l.kind); const url = cleanUrl(l.url) ?? "";
    return kind && url && LINK_HOST[kind].test(hostOf(url)) ? { kind, url } : null; }).filter((l): l is { kind: LinkKind; url: string } => !!l).slice(0, LIMITS.links);
  return { nickname: str(b.nickname, 30), positions, skills, career, awards, clips, links, inFeed: b.inFeed !== false, updatedAt: now };
}

export function readExtras(json: unknown): ProfileExtras | null {
  if (typeof json !== "string") return null;
  try { const o = JSON.parse(json); return o && typeof o === "object" ? { ...emptyExtras(), ...parseExtras(o, false, Number(o.updatedAt) || 0) } : null; } catch { return null; }
}

/** The network profile with the person's own parts on top (they win over what came from the หาทีม form). */
export function withExtras(p: NetworkProfile, x: ProfileExtras | null, minor: boolean): NetworkProfile {
  if (!x) return p;
  const official = p.career.filter(c => c.source === "official");
  const own = careerEntries(newestFirst(x.career, c => c));
  const clips: Clip[] = x.clips.length
    ? x.clips.map((c, i) => ({ provider: clipProvider(c.url) ?? "youtube", url: c.url, title: c.title || `คลิปที่ ${i + 1}`, note: c.note || undefined, pinned: i === 0 }))
    : p.clips;
  return {
    ...p,
    nickname: x.nickname || p.nickname,
    // The level played at now: the official club's, or the player's own team with no end year.
    level: p.level ?? own.find(c => c.level && !c.ended)?.level,
    positions: x.positions.length ? x.positions : p.positions,
    skills: x.skills,
    career: [...official, ...own.filter(o => !official.some(f => f.team === o.team && !o.started))],
    awards: x.awards,
    clips,
    links: minor && MINOR_PRIVACY ? [] : x.links,
  };
}
