import { NextRequest, NextResponse } from "next/server";
import { safeNext } from "@/application/demo-gate";
import { OAUTH_COOKIE, OAUTH_MAX_AGE, googleAuthUrl, googleConfig, packOauth, pkceChallenge, randomToken, sessionSecret } from "@/application/membership";
import { inAppBrowser, openBrowserPath } from "@/application/in-app-browser";
import { signInProblemPath } from "@/application/signin-problem";
import { membershipLive } from "@/application/member-status.server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" };

/** Where Google sends the browser back: this host's callback (the owner registers it in Google Cloud). */
const callbackUrl =(request: NextRequest) => new URL("/api/member/google/callback", request.nextUrl.origin).toString();

function back(request: NextRequest, reason: string) {
  const wanted = request.nextUrl.searchParams.get("next");
  const r = NextResponse.redirect(new URL(signInProblemPath(reason, wanted ? safeNext(wanted) : null), request.url), 303);
  for (const [k, v] of Object.entries(NO_STORE)) r.headers.set(k, v);
  return r;
}

// Sign in with Google (application/membership.ts): OAuth code flow with PKCE; state and verifier wait in an HttpOnly
// cookie for ten minutes. ?next= is the page to return to (same site only).
export async function GET(request: NextRequest) {
  const google = googleConfig();
  if (!membershipLive()) return back(request, "off");
  if (!google || !sessionSecret()) return back(request, "setup");
  // Google refuses to open inside Facebook's or LINE's own browser: those visitors move to Chrome or Safari first.
  if (inAppBrowser(request.headers.get("user-agent"))) {
    const r = NextResponse.redirect(new URL(openBrowserPath(safeNext(request.nextUrl.searchParams.get("next"))), request.url), 303);
    for (const [k, v] of Object.entries(NO_STORE)) r.headers.set(k, v);
    return r;
  }
  const state = randomToken(24), verifier = randomToken(48);
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const response = NextResponse.redirect(googleAuthUrl({ clientId: google.clientId, redirectUri: callbackUrl(request), state, challenge: await pkceChallenge(verifier) }), 303);
  for (const [k, v] of Object.entries(NO_STORE)) response.headers.set(k, v);
  response.cookies.set(OAUTH_COOKIE, packOauth({ state, verifier, next }), { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/member/google", maxAge: OAUTH_MAX_AGE });
  return response;
}
