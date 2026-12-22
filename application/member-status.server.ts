/**
 * The membership status of the browser behind a request (application/membership.ts): its member session, or free use
 * as the owner (back-office sign-in) or through a personal link. Used by the /api/member/* routes.
 */
import { ADMIN_COOKIE, adminToken } from "./admin-gate";
import { sameText } from "./demo-gate";
import { LINK_COOKIE, isLinkId, readCookie } from "./personal-links";
import { activeLinkName } from "./personal-links-store.server";
import { MEMBER_COOKIE, SESSION_MAX_AGE, googleConfig, membershipEnabled, membershipMode, readSession, sessionSecret, statusOf, type Member, type MemberStatus, type Vip } from "./membership";
import { getMember, getMemberForPage, memberStoreKind } from "./membership-store.server";

type Env = Record<string, string | undefined>;

/** Membership works on this host: switched on and somewhere to keep members. */
export const membershipLive = (env: Env = process.env) => membershipEnabled(env) && memberStoreKind(env) !== null;
/** Google sign-in is set up: the client id and secret (which also sign sessions unless MEMBER_SECRET is set). */
export const signInReady = (env: Env = process.env) => sessionSecret(env) !== null && googleConfig(env) !== null;

export async function vipOf(cookies: string | null, env: Env = process.env): Promise<Vip | null> {
  const admin = readCookie(cookies, ADMIN_COOKIE), password = env.ADMIN_PASSWORD;
  if (admin && password && sameText(admin, await adminToken(password))) return { kind: "owner", name: null };
  const link = readCookie(cookies, LINK_COOKIE);
  if (isLinkId(link)) { try { const name = await activeLinkName(link); if (name) return { kind: "link", name }; } catch { /* store down: not a VIP */ } }
  return null;
}

/** `page`: only to show a page or answer a GET (application/membership-store.server.ts getMemberForPage); the trial clock
 *  of the paid mode needs the record itself. */
export async function sessionMember(cookies: string | null, env: Env = process.env, page = false): Promise<Member | null> {
  const id = await readSession(readCookie(cookies, MEMBER_COOKIE), sessionSecret(env));
  if (!id) return null;
  try { return await (page && membershipMode(env) === "free" ? getMemberForPage(id) : getMember(id)); } catch { return null; }
}

/** Off (MEMBERSHIP not on, or no store) gives the "off" status: every page stays open. */
export async function statusFor(request: Request, env: Env = process.env, now = Date.now()): Promise<{ status: MemberStatus; member: Member | null }> {
  if (!membershipLive(env)) return { status: statusOf({ env: { ...env, MEMBERSHIP: "off" }, member: null, vip: null, now, signIn: false }), member: null };
  const cookies = request.headers.get("cookie");
  const [member, vip] = await Promise.all([sessionMember(cookies, env, request.method === "GET"), vipOf(cookies, env)]);
  return { status: statusOf({ env, member, vip, now, signIn: signInReady(env) }), member };
}

export const sessionCookie = (secure: boolean) => ({ httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge: SESSION_MAX_AGE });

/** POSTs must come from this site's own pages. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}
