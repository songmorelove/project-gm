import { NextRequest, NextResponse } from "next/server";
import { safeNext } from "@/application/demo-gate";
import { MEMBER_COOKIE, OAUTH_COOKIE, googleConfig, googleMemberId, googleProfile, newMember, sameState, sessionSecret, signSession, unpackOauth } from "@/application/membership";
import { signInProblemPath } from "@/application/signin-problem";
import { membershipLive, sessionCookie } from "@/application/member-status.server";
import { getMember, saveMember } from "@/application/membership-store.server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" };

function finish(request: NextRequest, to: URL) {
  const r = NextResponse.redirect(to, 303);
  for (const [k, v] of Object.entries(NO_STORE)) r.headers.set(k, v);
  r.cookies.set(OAUTH_COOKIE, "", { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/member/google", maxAge: 0 });
  return r;
}
const failed = (request: NextRequest, reason: string) => {
  const wanted = unpackOauth(request.cookies.get(OAUTH_COOKIE)?.value)?.next;
  return finish(request, new URL(signInProblemPath(reason, wanted ? safeNext(wanted) : null), request.url));
};

// Google sends the browser back here with ?code&state. The code is exchanged for the ID token on the server (with
// the client secret and the PKCE verifier); the person's verified email and name start or continue their membership.
export async function GET(request: NextRequest) {
  const google = googleConfig(), secret = sessionSecret();
  if (!membershipLive()) return failed(request, "off");
  if (!google || !secret) return failed(request, "setup");
  const q = request.nextUrl.searchParams;
  if (q.get("error")) return failed(request, "cancelled");
  const saved = unpackOauth(request.cookies.get(OAUTH_COOKIE)?.value);
  const state = q.get("state"), code = q.get("code");
  if (!saved || !state || !code || !sameState(saved.state, state)) return failed(request, "expired");

  let idToken: unknown;
  try {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: google.clientId, client_secret: google.clientSecret, redirect_uri: new URL("/api/member/google/callback", request.nextUrl.origin).toString(), grant_type: "authorization_code", code_verifier: saved.verifier }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return failed(request, "google");
    idToken = ((await r.json()) as { id_token?: unknown }).id_token;
  } catch { return failed(request, "google"); }
  const now = Date.now();
  const person = googleProfile(idToken, google.clientId, now);
  if (!person) return failed(request, "google");

  const id = googleMemberId(person.sub);
  try {
    const known = await getMember(id);
    await saveMember(known ? { ...known, email: person.email, name: person.name, lastSeen: now } : newMember({ id, provider: "google", email: person.email, name: person.name, now }));
  } catch { return failed(request, "store"); }

  const response = finish(request, new URL(safeNext(saved.next), request.url));
  response.cookies.set(MEMBER_COOKIE, await signSession(id, secret, now), sessionCookie(request.nextUrl.protocol === "https:"));
  return response;
}
