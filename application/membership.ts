/**
 * Membership, phase 1 (owner, 9 Nov 2026: "3 จัดได้เลย … ให้รองรับสมัครด้วย gmail อย่างเดียวก่อน"). The fallback plan in
 * the WingZab project (claude/fallback-membership-plan.md): a free 30-minute trial of the members-only views, then a
 * prepaid pass (7 days 29 baht, 30 days 99 baht). Phase 1 runs on the dev site only, behind the demo password, with
 * Google sign-in and a pretend payment (no money moves).
 *
 * - Off unless the host sets MEMBERSHIP=on (the owner, Vercel › Preview only). Off = the site is exactly as before.
 * - Sign-in with a Google account only (OAuth code flow with PKCE). No password is ever asked for or kept.
 * - The trial clock runs on the server: the page sends a beat about once a minute while a members-only view is open
 *   in a visible tab; the time between two beats counts (gaps over 75 s do not, so a tab left open in the background
 *   or a closed laptop costs nothing). Two tabs share one clock.
 * - The owner (back-office sign-in) and anyone who came through a personal link use everything free.
 * - Data are kept per host environment (gm:member:preview:… on the dev site), never mixed with a later live site.
 *
 * Pure helpers (no storage, no Next imports) so they can be tested on their own.
 */
export const MEMBER_COOKIE = "gm_member";
export const OAUTH_COOKIE = "gm_member_oauth";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
export const OAUTH_MAX_AGE = 600;
export const TRIAL_SECONDS = 30 * 60;
export const BEAT_MS = 60_000;
/** A beat counts the time since the previous one only if it came within this. */
export const BEAT_GAP_MS = 75_000;
const DAY = 86_400_000;

export const PLANS = [
  { id: "7d", days: 7, price: 29 },
  { id: "30d", days: 30, price: 99 },
] as const;
export type PlanId = (typeof PLANS)[number]["id"];
export const planOf = (id: unknown) => PLANS.find(p => p.id === id) ?? null;

export type Member = {
  id: string;
  provider: "google" | "local";
  email: string;
  name: string;
  createdAt: number;
  lastSeen: number;
  /** Trial time used, in milliseconds. */
  trialUsedMs: number;
  /** Time of the last beat that was counted or started a stretch. */
  lastBeat: number | null;
  /** A pass is active until this time (ms), or null. */
  paidUntil: number | null;
  plan: PlanId | null;
};

export type Payment = { id: string; member: string; email: string; plan: PlanId; amount: number; at: number; until: number; kind: "mock" | "admin" };

export type MemberState = "off" | "vip" | "member" | "trial" | "expired" | "guest";
export type Vip = { kind: "owner" | "link"; name: string | null };

export type MemberStatus = {
  enabled: boolean;
  /** "free" (launch, 1 Dec 2026): everything open, signing in only keeps a person's things; "paid": trial and passes. */
  mode: MembershipMode;
  state: MemberState;
  /** Google sign-in is set up on this host. */
  signIn: boolean;
  /** Local laptop only: a test sign-in by email, for trying the flow without Google. */
  testSignIn: boolean;
  /** Pretend payments (phase 1; never on a production host). */
  mockPayments: boolean;
  email: string | null;
  name: string | null;
  trial: { limit: number; used: number; left: number };
  paidUntil: number | null;
  plan: PlanId | null;
  vip: Vip | null;
  plans: { id: PlanId; days: number; price: number }[];
  now: number;
};

type Env = Record<string, string | undefined>;

/**
 * MEMBERSHIP=free (owner, 17 Nov 2026: "เปิดให้ใช้ฟรีเลย … login google อย่างเดียว … ไม่ login ก็สามารถใช้งานได้"):
 * every page open to everyone, Google sign-in optional and only keeps a person's dream teams, favourite club and
 * followed schools (application/member-data.ts). MEMBERSHIP=on is the earlier paid plan (trial, passes), kept for later.
 */
export type MembershipMode = "off" | "free" | "paid";
export const membershipMode = (env: Env = process.env): MembershipMode => env.MEMBERSHIP === "on" ? "paid" : env.MEMBERSHIP === "free" ? "free" : "off";
export const membershipEnabled = (env: Env = process.env) => membershipMode(env) !== "off";
/** Where member records live: one space per host environment (production, preview) or "local" on a laptop. */
export const memberSpace = (env: Env = process.env) => (env.VERCEL ? env.VERCEL_ENV || "unknown" : "local");
/** The trial length in seconds; a laptop may shorten it (MEMBER_TRIAL_SECONDS) to try the end of the trial. */
export function trialSeconds(env: Env = process.env) {
  const local = Number(env.MEMBER_TRIAL_SECONDS);
  return !env.VERCEL && Number.isFinite(local) && local >= 10 ? Math.floor(local) : TRIAL_SECONDS;
}
export function googleConfig(env: Env = process.env) {
  const clientId = env.GOOGLE_CLIENT_ID?.trim(), clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}
/** The key that signs member sessions: MEMBER_SECRET, else one made from the Google client secret, else (laptop only) a fixed one. */
export function sessionSecret(env: Env = process.env): string | null {
  if (env.MEMBER_SECRET && env.MEMBER_SECRET.length >= 16) return `member:${env.MEMBER_SECRET}`;
  const google = googleConfig(env);
  if (google) return `google:${google.clientSecret}`;
  return env.VERCEL ? null : "local-laptop-only";
}
/** Pretend payments: phase 1 everywhere except a production host. */
export const mockPayments = (env: Env = process.env) => env.VERCEL_ENV !== "production" && membershipMode(env) === "paid";
/** Test sign-in by email: only on a laptop (never on any host). */
export const testSignIn = (env: Env = process.env) => !env.VERCEL && membershipEnabled(env);

/** One beat from the page: counts the time since the previous beat when it was recent; otherwise starts a stretch. */
export function beat(member: Member, now: number): Member {
  const gap = member.lastBeat === null ? null : now - member.lastBeat;
  const credit = gap !== null && gap > 0 && gap <= BEAT_GAP_MS ? gap : 0;
  return { ...member, trialUsedMs: member.trialUsedMs + credit, lastBeat: now, lastSeen: now };
}

export function stateOf(member: Member | null, vip: Vip | null, now: number, limitSeconds: number): Exclude<MemberState, "off"> {
  if (vip) return "vip";
  if (!member) return "guest";
  if (member.paidUntil !== null && member.paidUntil > now) return "member";
  return member.trialUsedMs < limitSeconds * 1000 ? "trial" : "expired";
}

/** May this visitor open a members-only view now? */
export const mayOpen = (state: MemberState) => state === "off" || state === "vip" || state === "member" || state === "trial";

export function statusOf(input: { env?: Env; member: Member | null; vip: Vip | null; now: number; signIn: boolean }): MemberStatus {
  const env = input.env ?? process.env, mode = membershipMode(env), enabled = mode !== "off", limit = trialSeconds(env);
  const used = Math.min(limit, Math.floor((input.member?.trialUsedMs ?? 0) / 1000));
  // Free: nothing is locked, so there is only signed in (member) or not (guest).
  const state: MemberState = mode === "off" ? "off" : mode === "free" ? (input.member ? "member" : "guest") : stateOf(input.member, input.vip, input.now, limit);
  return {
    enabled,
    mode,
    state,
    signIn: input.signIn,
    testSignIn: testSignIn(env),
    mockPayments: mockPayments(env),
    email: input.member?.email ?? null,
    name: input.member?.name ?? null,
    trial: { limit, used, left: Math.max(0, limit - used) },
    paidUntil: input.member?.paidUntil ?? null,
    plan: input.member?.plan ?? null,
    vip: input.vip,
    plans: PLANS.map(p => ({ ...p })),
    now: input.now,
  };
}

/** A pass adds its days after the current one ends (or from now). */
export function addPass(member: Member, plan: PlanId, now: number, kind: Payment["kind"], paymentId: string): { member: Member; payment: Payment } {
  const p = planOf(plan)!;
  const from = member.paidUntil !== null && member.paidUntil > now ? member.paidUntil : now;
  const until = from + p.days * DAY;
  return {
    member: { ...member, paidUntil: until, plan },
    payment: { id: paymentId, member: member.id, email: member.email, plan, amount: kind === "mock" ? p.price : 0, at: now, until, kind },
  };
}

export const endPass = (member: Member): Member => ({ ...member, paidUntil: null, plan: null });
export const resetTrial = (member: Member): Member => ({ ...member, trialUsedMs: 0, lastBeat: null });

export function newMember(input: { id: string; provider: Member["provider"]; email: string; name: string; now: number }): Member {
  return { id: input.id, provider: input.provider, email: input.email, name: input.name, createdAt: input.now, lastSeen: input.now, trialUsedMs: 0, lastBeat: null, paidUntil: null, plan: null };
}

export function parseMember(json: unknown): Member | null {
  if (typeof json !== "string") return null;
  try {
    const m = JSON.parse(json) as Partial<Member>;
    if (typeof m.id !== "string" || typeof m.email !== "string") return null;
    return {
      id: m.id, provider: m.provider === "local" ? "local" : "google", email: m.email, name: typeof m.name === "string" ? m.name : "",
      createdAt: Number(m.createdAt) || 0, lastSeen: Number(m.lastSeen) || 0, trialUsedMs: Math.max(0, Number(m.trialUsedMs) || 0),
      lastBeat: typeof m.lastBeat === "number" ? m.lastBeat : null, paidUntil: typeof m.paidUntil === "number" ? m.paidUntil : null,
      plan: planOf(m.plan)?.id ?? null,
    };
  } catch { return null; }
}

export const isMemberId = (value: unknown): value is string => typeof value === "string" && /^[gl]_[A-Za-z0-9_-]{6,64}$/.test(value);

// ---- Sessions: "<member id>.<issued, base 36>.<HMAC-SHA256>" in an HttpOnly cookie ----

const enc = new TextEncoder();
export const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function randomToken(bytes = 32) { const b = new Uint8Array(bytes); crypto.getRandomValues(b); return base64url(b); }

async function hmac(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(`project-gm-member:v1:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text))));
}
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

export async function signSession(memberId: string, secret: string, now = Date.now()) {
  const body = `${memberId}.${now.toString(36)}`;
  return `${body}.${await hmac(secret, body)}`;
}
/** The member id of a valid, unexpired session cookie, else null. */
export async function readSession(value: string | null | undefined, secret: string | null, now = Date.now()): Promise<string | null> {
  if (!value || !secret) return null;
  const parts = value.split(".");
  if (parts.length !== 3 || !isMemberId(parts[0]) || !/^[0-9a-z]{1,12}$/.test(parts[1])) return null;
  const issued = parseInt(parts[1], 36);
  if (!(issued <= now + 60_000 && now - issued < SESSION_MAX_AGE * 1000)) return null;
  return same(parts[2], await hmac(secret, `${parts[0]}.${parts[1]}`)) ? parts[0] : null;
}

/** The OAuth round trip: state and PKCE verifier kept in a short-lived HttpOnly cookie. */
export async function pkceChallenge(verifier: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(verifier))));
}
export function packOauth(v: { state: string; verifier: string; next: string }) { return base64url(enc.encode(JSON.stringify(v))); }
export function unpackOauth(value: string | null | undefined): { state: string; verifier: string; next: string } | null {
  if (!value || !/^[A-Za-z0-9_-]{10,2000}$/.test(value)) return null;
  try {
    const s = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0)))) as Record<string, unknown>;
    return typeof o.state === "string" && typeof o.verifier === "string" && typeof o.next === "string" ? { state: o.state, verifier: o.verifier, next: o.next } : null;
  } catch { return null; }
}
export const sameState = same;

export function googleAuthUrl(input: { clientId: string; redirectUri: string; state: string; challenge: string }) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", input.clientId);
  u.searchParams.set("redirect_uri", input.redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("state", input.state);
  u.searchParams.set("code_challenge", input.challenge);
  u.searchParams.set("code_challenge_method", "S256");
  u.searchParams.set("prompt", "select_account");
  return u.toString();
}

export type GoogleProfile = { sub: string; email: string; name: string };
/**
 * The person in the ID token Google's token endpoint returned to the server directly over TLS (OpenID Connect Core
 * 3.1.3.7 lets the TLS connection stand in for the signature check): issuer, audience, expiry and a verified email.
 */
export function googleProfile(idToken: unknown, clientId: string, now = Date.now()): GoogleProfile | null {
  if (typeof idToken !== "string") return null;
  const part = idToken.split(".")[1];
  if (!part) return null;
  let c: Record<string, unknown>;
  try {
    const s = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    c = JSON.parse(new TextDecoder().decode(Uint8Array.from(s, ch => ch.charCodeAt(0))));
  } catch { return null; }
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") return null;
  if (!aud.includes(clientId)) return null;
  if (typeof c.exp !== "number" || c.exp * 1000 < now - 60_000) return null;
  if (typeof c.sub !== "string" || !/^[0-9A-Za-z_-]{1,64}$/.test(c.sub)) return null;
  if (typeof c.email !== "string" || !(c.email_verified === true || c.email_verified === "true")) return null;
  const name = typeof c.name === "string" && c.name.trim() ? c.name.trim().slice(0, 80) : c.email.split("@")[0];
  return { sub: c.sub, email: c.email.toLowerCase(), name };
}

export const googleMemberId = (sub: string) => `g_${sub}`;
export async function localMemberId(email: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`project-gm-member-local:${email.toLowerCase()}`)));
  return `l_${base64url(d).slice(0, 16)}`;
}
export const cleanEmail = (value: unknown) => typeof value === "string" && /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(value.trim()) ? value.trim().toLowerCase() : null;
