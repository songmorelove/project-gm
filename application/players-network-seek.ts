/**
 * Every live "หาทีม" profile (application/seeking.ts, 16 Dec 2026) is also a players-network profile at
 * /p/<profile id>, so the network starts with real people and the /find-team form is its "create my profile" form
 * until the network's own forms come (owner 20 Dec 2026). Built from the public view only: a minor's short name, no
 * date of birth, no contact details, no fee.
 */
import { MINOR_PRIVACY, type SeekPublic } from "./seeking";
import { positionId, positionLabel, type Clip, type FeedPost, type NetworkProfile } from "./players-network";
import { REGION_TH, regionOfProvince } from "./thai-provinces";
import { dayTh } from "./thai-year";

const GROUP_POS: Record<SeekPublic["position"], string> = { GK: "GK", DF: "CB", MF: "CM", FW: "ST" };
const LEVEL: Partial<Record<string, string>> = { T1: "T1", T2: "T2", T3: "T3", abroad: "abroad", amateur: "amateur", youth: "student", futsal: "amateur", veterans: "amateur" };
const LEAGUE_TH: Record<string, string> = { T1: "ไทยลีก 1", T2: "ไทยลีก 2", T3: "ไทยลีก 3", abroad: "ต่างประเทศ", futsal: "ฟุตซอล", amateur: "สมัครเล่น", youth: "เยาวชน / อะคาเดมี", veterans: "รุ่นอาวุโส 35+" };
const CONTRACT_TH: Record<SeekPublic["contract"], string> = { free: "ไม่มีสัญญา พร้อมย้าย", until: "ติดสัญญา", wants: "อยากย้ายทีม" };

/** A clip link's provider, from its host. */
export function clipProvider(url: string): Clip["provider"] | null {
  try {
    const h = new URL(url).hostname.replace(/^www\.|^m\./, "");
    if (h === "youtube.com" || h === "youtu.be") return "youtube";
    if (h.endsWith("tiktok.com")) return "tiktok";
    if (h.endsWith("facebook.com") || h === "fb.watch") return "facebook";
  } catch { /* not a link */ }
  return null;
}

export function seekToNetwork(p: SeekPublic, updated: string): NetworkProfile {
  const positions = [positionId(p.positionDetail) || GROUP_POS[p.position], positionId(p.secondPosition)].filter((x, i, a) => x && a.indexOf(x) === i);
  const clips: Clip[] = [];
  for (const [i, url] of p.videos.entries()) { const provider = clipProvider(url); if (provider) clips.push({ provider, url, title: `คลิปที่ ${i + 1}`, pinned: i === 0 }); }
  const home = p.province ? regionOfProvince(p.province) : null, region = home ?? p.regions[0];
  const wishes = [
    { label: "สัญญา", value: p.contract === "until" && p.contractUntil ? `${CONTRACT_TH.until} ถึง ${dayTh(p.contractUntil)}` : CONTRACT_TH[p.contract] },
    p.leagues.length ? { label: "ระดับที่อยากเล่น", value: p.leagues.map(l => LEAGUE_TH[l] ?? l).join(", ") } : null,
    p.regions.length ? { label: "ไปเล่นได้ที่", value: p.regions.map(r => REGION_TH[r] ?? r).join(", ") } : null,
    p.fee ? { label: "ค่าตัว", value: p.fee } : null,
  ].filter((w): w is { label: string; value: string } => !!w);
  return {
    handle: p.id, sport: "football", name: p.name, age: p.age, nationality: p.nationality || undefined, province: p.province || undefined, region: region ? REGION_TH[region] : undefined,
    wantRegions: p.regions.map(r => REGION_TH[r] ?? r),
    level: p.official?.league, wantLevels: [...new Set(p.leagues.map(l => LEVEL[l]).filter((l): l is string => !!l))], filledBy: p.filledBy, official: !!p.official,
    positions, heightCm: p.heightCm, weightKg: p.weightKg, foot: p.foot, shirt: p.shirt,
    bio: [p.bio, p.history].filter(Boolean).join("\n\n") || undefined, skills: [],
    seeking: p.status === "active", availableFrom: p.availableFrom, clips,
    career: p.official ? [{ team: p.official.club, level: p.official.league, source: "official" }] : [],
    awards: [], wishes, stats: null, endorsements: [], updated, minorShort: p.minor && MINOR_PRIVACY,
  };
}

/** A "เปิดหาทีม" post for the feed, made from a live profile. */
export function seekPost(p: SeekPublic, when: string): FeedPost {
  const n = seekToNetwork(p, "");
  return {
    id: `seek-${p.id}`, kind: "seeking", when, likes: 0, comments: 0, minorAuthor: p.minor,
    author: { name: p.name, sub: [p.official ? `${p.official.club} · ${p.official.league}` : "", p.minor ? "ผู้ปกครองลงให้" : ""].filter(Boolean).join(" · ") || "นักเตะ", handle: p.id },
    body: `เปิดหาทีมแล้ว${n.positions[0] ? ` · เล่น${positionLabel(n.sport, n.positions[0])}` : ""}${p.age !== null ? ` · ${p.age} ปี` : ""}${p.province ? ` · อยู่${p.province}` : p.regions.length ? ` · ${p.regions.map(r => REGION_TH[r] ?? r).join(", ")}` : ""}`,
    clip: p.minor && MINOR_PRIVACY ? null : n.clips[0] ?? null,
  };
}
