/**
 * Personal links (owner, 5 Nov 2026): one sign-in link per person instead of the shared demo password, so the
 * back office knows who opened the demo ("มีคนเปิด Project GM: คุณกัน") without asking anyone to type a name.
 *
 * The owner makes a link in Back office › Personal links (name, optional note) and sends it to that person:
 * https://<host>/k/<token>. Opening it signs the browser in exactly as the password does (same demo cookie, 30 days)
 * and leaves an HttpOnly cookie with the link's id; Usage then names that visitor after the link.
 *
 * - The token is 128 bits from crypto.getRandomValues, URL-safe base64 (22 characters).
 * - Only a SHA-256 hash of the token is stored, never the token itself, so the full URL can be shown only once,
 *   when the link is made (a lost link is replaced by making a new one and revoking the old one).
 * - The shared password keeps working; revoking a link signs nobody else out.
 *
 * Pure helpers (no storage, no Next imports) so they can be tested on their own.
 */
export const LINK_COOKIE = "gm_link";
export const LINK_PREFIX = "/k/";
/** Same lifetime as the password's demo cookie. */
export const LINK_MAX_AGE = 60 * 60 * 24 * 30;
/** Failed lookups allowed per client in one window before every lookup from it fails. */
export const LINK_FAIL_LIMIT = 20;
export const LINK_FAIL_WINDOW = 600;
export const NAME_MAX = 40;
export const NOTE_MAX = 120;

export type PersonalLink = { id: string; name: string; note: string; hash: string; createdAt: number; revokedAt: number | null };
/** What the back office shows (the hash stays on the server). */
export type LinkRow = Omit<PersonalLink, "hash"> & { opens: number; lastOpened: number | null };

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function random(bytes: number) { const b = new Uint8Array(bytes); crypto.getRandomValues(b); return base64url(b); }
/** 128-bit random token, URL-safe. */
export const newToken = () => random(16);
/** The link's id (what the cookie holds): 72 random bits, not the token. */
export const newLinkId = () => random(9);
export const isToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{22}$/.test(value);
export const isLinkId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{12}$/.test(value);

async function sha256(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
/** The stored key for a token. */
export const hashToken = (token: string) => sha256(`project-gm-link:v1:${token}`);
/** A short, non-reversible key for the client's address (failed-lookup counter only; the address is not kept). */
export const clientKey = (address: string) => sha256(`project-gm-link-client:v1:${address}`).then(h => h.slice(0, 24));

const clean = (value: unknown, max: number) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
/** The person's name as shown in Usage and in the visit alert (same 40-character limit as a Usage label). */
export const cleanName = (value: unknown) => clean(value, NAME_MAX);
export const cleanNote = (value: unknown) => clean(value, NOTE_MAX);

/**
 * Link previews (LINE, Messenger, WhatsApp, Slack…) fetch a link as soon as it is pasted in a chat. They are sent to
 * the sign-in page without the link being looked up, so a preview neither counts as an open nor gets signed in. The
 * in-app browsers people open the link in are not matched (LINE's browser says "Line/", its previewer "line-poker").
 */
const PREVIEW = /bot[/;)_-]|bot$|crawler|spider|slurp|facebookexternalhit|facebookcatalog|line-poker|embedly|iframely|whatsapp|telegrambot|skypeuripreview|vkshare|preview|google-/i;
export const isLinkPreview = (userAgent: string | null | undefined) => PREVIEW.test(userAgent ?? "");

export const linkUrl = (origin: string, token: string) => `${origin.replace(/\/$/, "")}${LINK_PREFIX}${token}`;

/** The client's address as the host reports it (Vercel sets x-real-ip / x-forwarded-for itself). */
export function clientAddress(headers: { get(name: string): string | null }) {
  const raw = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0] ?? "";
  const ip = raw.trim().replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64);
  return ip || "unknown";
}

/** One cookie from a Cookie header (route handlers that get a plain Request). */
export function readCookie(header: string | null | undefined, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) { try { return decodeURIComponent(part.slice(at + 1).trim()); } catch { return null; } }
  }
  return null;
}

export function parseLink(json: unknown): PersonalLink | null {
  if (typeof json !== "string") return null;
  try {
    const l = JSON.parse(json) as PersonalLink;
    return isLinkId(l?.id) && typeof l.hash === "string" && typeof l.name === "string" ? { ...l, note: l.note ?? "", revokedAt: l.revokedAt ?? null } : null;
  } catch { return null; }
}

/** Newest first; revoked links after the active ones. */
export function linkRows(links: readonly PersonalLink[], opens: Record<string, string>, last: Record<string, string>): LinkRow[] {
  return links.map(({ hash: _hash, ...l }) => ({ ...l, opens: Number(opens[l.id]) || 0, lastOpened: Number(last[l.id]) || null }))
    .sort((a, b) => Number(Boolean(a.revokedAt)) - Number(Boolean(b.revokedAt)) || b.createdAt - a.createdAt);
}
