/**
 * "หาทีม" / "นักเตะหาทีม" (owner, 16 Dec 2026; spec: claude/player-profiles-spec-2026-12-16.md in the project).
 * A footballer signs in with Google and leaves a profile saying they are looking for a club; anyone can browse the
 * profiles, and a signed-in visitor can see the contact details. No approval: a profile is live at once and the owner
 * clears doubtful ones later in Back office › Players seeking a team. Under-18s are listed only through a parent or
 * club (no own phone, LINE or social, no face, no fee). Pure functions here; the store is seeking-store.server.ts.
 */

import { exactProvince } from "./thai-provinces";

export const SEEK_DAYS = 60;
export const SEEK_MAX_BYTES = 14000;
export const ADULT_AGE = 18;
/**
 * Extra privacy for players under 18 (short name, no expected pay, locked clips, no personal links, no comments,
 * parent approval before contact, kept off team pages). Owner, 20 Dec 2026: "ไม่ต้องสนใจข้อมูลเด็กอายุต่ำกว่า 18 แล้ว
 * ครับ เสรีครับ … โชว์หมดครับ" — off: a child's profile shows like an adult's. What stays: a parent (or, for a teen
 * filling in alone, a parent or club) gives consent and is the contact. Set true to bring every limit back at once.
 */
export const MINOR_PRIVACY = false;
/** Youngest and oldest age a profile may have (owner 16 Dec: parents may list children; veterans welcome). */
export const MIN_AGE = 6;
export const MAX_AGE = 70;
export const FILLED_BY = ["self", "parent"] as const;
export type FilledBy = (typeof FILLED_BY)[number];

export const POSITIONS = ["GK", "DF", "MF", "FW"] as const;
export type PositionGroup = (typeof POSITIONS)[number];
export const LEAGUES = ["T1", "T2", "T3", "abroad", "futsal", "amateur", "youth", "veterans"] as const;
export type LeagueWish = (typeof LEAGUES)[number];
export const REGIONS = ["BKK", "CENTRAL", "EAST", "NORTH", "NORTHEAST", "SOUTH", "WEST"] as const;
export type Region = (typeof REGIONS)[number];
export const CONTRACTS = ["free", "until", "wants"] as const;
export type Contract = (typeof CONTRACTS)[number];
export const FEET = ["right", "left", "both"] as const;
export type Foot = (typeof FEET)[number];
export const CONTACT_KINDS = ["phone", "line", "facebook", "instagram", "email", "agent"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];
export type ContactField = { value: string; show: boolean };

/** What the person fills in (and may change). */
export type SeekInput = {
  /** Who filled it in: the player, or a parent for their child. */
  filledBy: FilledBy;
  official: { personId: number; club: string; league: "T1" | "T2" | "T3" } | null;
  /** The person's own answer to "is this date of birth yours" against the official record (null: not an official player). */
  dobMatches: boolean | null;
  name: string;
  dob: string;
  nationality: string;
  position: PositionGroup;
  positionDetail: string;
  secondPosition: string;
  foot: Foot | null;
  heightCm: number | null;
  weightKg: number | null;
  contract: Contract;
  contractUntil: string | null;
  availableFrom: string | null;
  leagues: LeagueWish[];
  /** Where the player lives (application/thai-provinces.ts); "" on profiles made before 23 Dec 2026. */
  province: string;
  regions: Region[];
  fee: string;
  bio: string;
  history: string;
  shirt: number | null;
  videos: string[];
  contacts: Record<ContactKind, ContactField>;
  guardian: { name: string; relation: string; contact: string; consent: boolean } | null;
  consent: boolean;
};

export type SeekStatus = "active" | "hidden" | "found" | "removed";
export type SeekProfile = SeekInput & {
  id: string;
  owner: string;
  status: SeekStatus;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
};

/** What anyone may see: no owner, no contact details, no date of birth (age only). */
export type SeekPublic = Omit<SeekProfile, "owner" | "contacts" | "guardian" | "dob" | "dobMatches" | "consent"> & {
  age: number | null;
  minor: boolean;
  contactKinds: ContactKind[];
};

const str = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const text = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "";
const num = (v: unknown, lo: number, hi: number) => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n) : null; };
const pick = <T extends string>(v: unknown, list: readonly T[]): T | null => (list as readonly string[]).includes(v as string) ? v as T : null;
const pickMany = <T extends string>(v: unknown, list: readonly T[]): T[] => Array.isArray(v) ? [...new Set(v.map(x => pick(x, list)).filter((x): x is T => !!x))] : [];
export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v; // 2000-02-31 is not a day

/** A link a scout can open: http(s) only, no credentials in it. */
export function cleanUrl(v: unknown): string | null {
  const s = str(v, 300);
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch { return null; }
}

/** Age in whole years on a Bangkok day (YYYY-MM-DD). */
export function ageOn(dob: string | null | undefined, today: string): number | null {
  if (!isDay(dob) || !isDay(today)) return null;
  const [y, m, d] = dob.split("-").map(Number), [ty, tm, td] = today.split("-").map(Number);
  const age = ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
  return age >= 0 && age < 100 ? age : null;
}

export const emptyContacts = (): Record<ContactKind, ContactField> =>
  Object.fromEntries(CONTACT_KINDS.map(k => [k, { value: "", show: true }])) as Record<ContactKind, ContactField>;

export function emptyInput(): SeekInput {
  return { filledBy: "self", official: null, dobMatches: null, name: "", dob: "", nationality: "", position: "MF", positionDetail: "", secondPosition: "", foot: null,
    heightCm: null, weightKg: null, contract: "free", contractUntil: null, availableFrom: null, leagues: [], province: "", regions: [], fee: "", bio: "",
    history: "", shirt: null, videos: [], contacts: emptyContacts(), guardian: null, consent: false };
}

export type SeekError = "name" | "dob" | "position" | "contact" | "guardian" | "consent" | "size";

/** Clean what the browser sent; refuse what a profile must have. `today` decides whether the guardian part applies. */
export function parseInput(body: unknown, today: string): { ok: true; input: SeekInput } | { ok: false; error: SeekError } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const name = str(b.name, 80);
  if (name.length < 2) return { ok: false, error: "name" };
  const dob = isDay(b.dob) ? b.dob as string : "";
  const age = ageOn(dob, today);
  if (age === null || age < MIN_AGE || age > MAX_AGE) return { ok: false, error: "dob" };
  const position = pick(b.position, POSITIONS);
  if (!position) return { ok: false, error: "position" };
  const o = b.official as Record<string, unknown> | null | undefined;
  const official = o && typeof o === "object" && num(o.personId, 1, 1e9) !== null && pick(o.league, ["T1", "T2", "T3"] as const)
    ? { personId: num(o.personId, 1, 1e9)!, club: str(o.club, 80), league: pick(o.league, ["T1", "T2", "T3"] as const)! } : null;
  const c = (b.contacts && typeof b.contacts === "object" ? b.contacts : {}) as Record<string, unknown>;
  const contacts = emptyContacts();
  for (const k of CONTACT_KINDS) {
    const f = (c[k] && typeof c[k] === "object" ? c[k] : {}) as Record<string, unknown>;
    contacts[k] = { value: str(f.value, 120), show: f.show !== false };
  }
  const minor = age < ADULT_AGE;
  const g = b.guardian as Record<string, unknown> | null | undefined;
  const guardian = g && typeof g === "object" ? { name: str(g.name, 80), relation: str(g.relation, 40), contact: str(g.contact, 120), consent: g.consent === true } : null;
  if (minor) {
    if (!guardian || guardian.name.length < 2 || guardian.contact.length < 3 || !guardian.consent) return { ok: false, error: "guardian" };
  } else if (!CONTACT_KINDS.some(k => contacts[k].show && contacts[k].value)) return { ok: false, error: "contact" };
  if (b.consent !== true) return { ok: false, error: "consent" };
  const contract = pick(b.contract, CONTRACTS) ?? "free";
  const input: SeekInput = {
    filledBy: pick(b.filledBy, FILLED_BY) ?? "self",
    official,
    dobMatches: official ? (b.dobMatches === true ? true : b.dobMatches === false ? false : null) : null,
    name, dob, nationality: str(b.nationality, 40), position,
    positionDetail: str(b.positionDetail, 40), secondPosition: str(b.secondPosition, 40), foot: pick(b.foot, FEET),
    heightCm: num(b.heightCm, 120, 220), weightKg: num(b.weightKg, 30, 150),
    contract, contractUntil: contract === "until" && isDay(b.contractUntil) ? b.contractUntil as string : null,
    availableFrom: isDay(b.availableFrom) ? b.availableFrom as string : null,
    leagues: pickMany(b.leagues, LEAGUES), province: exactProvince(b.province), regions: pickMany(b.regions, REGIONS),
    fee: minor && MINOR_PRIVACY ? "" : str(b.fee, 60), bio: text(b.bio, 400), history: text(b.history, 400), shirt: num(b.shirt, 0, 99),
    videos: (Array.isArray(b.videos) ? b.videos : []).map(cleanUrl).filter((u): u is string => !!u).slice(0, 5),
    // A minor's own phone, LINE and social are never kept: contact goes through the parent or club.
    contacts: minor ? emptyContacts() : contacts,
    guardian: minor ? guardian : null,
    consent: true,
  };
  return { ok: true, input };
}

export function publicView(p: SeekProfile, today: string): SeekPublic {
  const age = ageOn(p.dob, today), minor = age !== null && age < ADULT_AGE;
  const { owner: _o, contacts, guardian, dob: _d, dobMatches: _m, consent: _c, ...rest } = p;
  void _o; void _d; void _m; void _c;
  const contactKinds = minor ? (guardian ? ["phone" as ContactKind] : []) : CONTACT_KINDS.filter(k => contacts[k].show && contacts[k].value);
  return { ...rest, name: minor && MINOR_PRIVACY ? shortName(rest.name) : rest.name, fee: minor && MINOR_PRIVACY ? "" : rest.fee, age, minor, contactKinds };
}

/** Under 18 the public list shows the first name and the surname's first letter only ("ภูมิ ส."); the full name comes with the contact details after sign-in. */
export function shortName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.join(" ");
  // A Thai surname may start with a vowel sign written before its consonant (เ แ โ ใ ไ): take the first consonant.
  const initial = Array.from(last).find(ch => /[ก-ฮ\p{L}]/u.test(ch) && !/[เแโใไ]/.test(ch)) ?? Array.from(last)[0];
  return last ? `${first} ${initial}.` : first ?? "";
}

/** The details a signed-in visitor sees after pressing "see contact details". */
export function contactView(p: SeekProfile, today: string): { minor: boolean; name: string; items: { kind: ContactKind | "guardian"; label: string; value: string }[] } {
  const age = ageOn(p.dob, today), minor = age !== null && age < ADULT_AGE;
  if (minor) return { minor, name: p.name, items: p.guardian ? [{ kind: "guardian", label: [p.guardian.name, p.guardian.relation].filter(Boolean).join(" · "), value: p.guardian.contact }] : [] };
  return { minor, name: p.name, items: CONTACT_KINDS.filter(k => p.contacts[k].show && p.contacts[k].value).map(k => ({ kind: k, label: k, value: p.contacts[k].value })) };
}

/** Live on the list: active and not past its 60 days. */
export const isListed = (p: Pick<SeekProfile, "status" | "expiresAt">, now: number) => p.status === "active" && p.expiresAt > now;

export function parseProfile(json: unknown): SeekProfile | null {
  try {
    const p = (typeof json === "string" ? JSON.parse(json) : json) as SeekProfile;
    return p && typeof p.id === "string" && typeof p.owner === "string" && typeof p.name === "string" ? { ...emptyInput(), ...p, contacts: { ...emptyContacts(), ...(p.contacts ?? {}) } } : null;
  } catch { return null; }
}

export type SeekFlag = "reported" | "duplicate" | "dob" | "self" | "minor" | "expired";
/** Why a profile may need the owner's look (Back office): reports, two people claiming one official player, a date of birth they said is not theirs, no official record, under 18. */
export function flagsOf(p: SeekProfile, all: readonly SeekProfile[], reports: number, today: string, now: number): SeekFlag[] {
  const f: SeekFlag[] = [];
  if (reports > 0) f.push("reported");
  if (p.official && all.some(o => o.id !== p.id && o.status !== "removed" && o.official?.personId === p.official!.personId)) f.push("duplicate");
  if (p.official && p.dobMatches === false) f.push("dob");
  if (!p.official) f.push("self");
  const age = ageOn(p.dob, today);
  if (age !== null && age < ADULT_AGE) f.push("minor");
  if (p.expiresAt <= now) f.push("expired");
  return f;
}

export type SeekReport = { id: string; reason: string; at: number; by: string | null };
export const REPORT_REASONS = ["fee", "fake", "wrong", "other"] as const;
export function parseReport(body: unknown): { id: string; reason: string } | null {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const id = typeof b.id === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(b.id) ? b.id : null;
  const kind = pick(b.kind, REPORT_REASONS);
  if (!id || !kind) return null;
  return { id, reason: `${kind}${str(b.note, 300) ? ": " + str(b.note, 300) : ""}` };
}
export const isSeekId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(v);
