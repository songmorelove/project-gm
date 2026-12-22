import { NextResponse, type NextRequest } from "next/server";
import { robotsValue } from "./application/site-indexing";
import { DEMO_ACCESS_PATH, DEMO_COOKIE, demoGateOn, demoToken, openDevLink, safeNext, sameText } from "./application/demo-gate";
import { FRESH_COOKIE, FRESH_SECONDS, changesSharedLists } from "./application/fresh-cookie";
import { ADMIN_ACCESS_PATH, ADMIN_COOKIE, adminGateMode, adminToken, isAdminPath } from "./application/admin-gate";

/**
 * Private demo gate for the hosted site (Vercel). The password lives only in the host's environment
 * variable DEMO_PASSWORD, set by the owner; it is never committed. Visitors sign in once on /demo-access
 * (cookie). Every response asks search engines not to index the site, because the official data, crests
 * and photos are not cleared for public redistribution. Local development without DEMO_PASSWORD stays open.
 * (18 Nov 2026: for the 1 Dec launch the owner decides whether search engines may list the site; SITE_INDEXING=on in
 * Vercel lifts noindex on the live site only — application/site-indexing.ts. The reason above still applies to that call.)
 *
 * The back office (/admin/*) has a second gate with its own password (ADMIN_PASSWORD, also set by the owner),
 * so demo visitors never see it. Hosted without ADMIN_PASSWORD, the back office stays locked.
 */
const DETECTOR_PATH = "/tools/detect.html";
const LINK_PATH = /^\/k\/[A-Za-z0-9_-]{1,64}$/;
/** Owner, 4 Nov 2026: say on every response — pages and data files alike — that the work is reserved and may not be
 *  mined, copied or used to train AI (robots, TDM reservation protocol, a copyright header). Invisible to visitors. */
const RESERVED: Record<string, string> = {
  // noindex until the owner sets SITE_INDEXING=on (application/site-indexing.ts); noai / noarchive always.
  "X-Robots-Tag": robotsValue(process.env),
  "tdm-reservation": "1",
  "X-Copyright": "(c) 2026 WingZab. All rights reserved. No copying, scraping or AI training. See /llms.txt",
};
/** Public notices bots must be able to read without the password. */
const NOTICES = new Set(["/llms.txt", "/ai.txt", "/.well-known/tdmrep.json"]);

function withNoIndex(response: NextResponse) {
  for (const [k, v] of Object.entries(RESERVED)) response.headers.set(k, v);
  return response;
}

function toSignIn(request: NextRequest, path: string) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = "";
  url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return withNoIndex(NextResponse.redirect(url));
}

/** On to the page or API; whoever changes something on the players network sees it on the next page at once (application/shared-reads.server.ts). */
function pass(request: NextRequest) {
  const response = withNoIndex(NextResponse.next());
  if (changesSharedLists(request.method, request.nextUrl.pathname))
    response.cookies.set(FRESH_COOKIE, "1", { path: "/", maxAge: FRESH_SECONDS, httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:" });
  return response;
}

async function adminGate(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!isAdminPath(path)) return pass(request);
  const mode = adminGateMode(process.env);
  if (mode === "open") return pass(request);
  const password = process.env.ADMIN_PASSWORD;
  const cookie = request.cookies.get(ADMIN_COOKIE)?.value ?? "";
  if (mode === "required" && password && cookie && sameText(cookie, await adminToken(password))) return pass(request);
  if (path.startsWith("/api/")) return new NextResponse("Admin sign-in required.", { status: 401, headers: RESERVED });
  return toSignIn(request, ADMIN_ACCESS_PATH);
}

export async function proxy(request: NextRequest) {
  // No demo password (owner, 16 Nov 2026: first the dev link, then every host — "ยกเว้นหน้า admin"): the sign-in page just
  // sends the visitor on, and only the back office asks for its password. DEMO_GATE=on brings the demo password back.
  if (openDevLink(process.env) || !demoGateOn(process.env)) {
    if (request.nextUrl.pathname === DEMO_ACCESS_PATH)
      return withNoIndex(NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), request.nextUrl.origin)));
    return adminGate(request);
  }
  const password = process.env.DEMO_PASSWORD;
  if (!password) {
    // On the host a missing password must not silently publish the site.
    if (process.env.VERCEL) return new NextResponse("DEMO_PASSWORD is not set for this deployment.", { status: 503, headers: RESERVED });
    return adminGate(request);
  }
  const path = request.nextUrl.pathname;
  if (path === DEMO_ACCESS_PATH || path === "/api/demo-access" || NOTICES.has(path)) return pass(request);
  // The goal-replay pose detector (owner approved 25 Oct 2026): a static page with detector code only, no club or
  // player data, embedded as a frame in the YouTube watch page, where the demo cookie is not sent.
  if (path === DETECTOR_PATH) return pass(request);
  // Personal links (application/personal-links.ts, 5 Nov 2026): /k/<token> signs in without the password.
  if (LINK_PATH.test(path)) return pass(request);
  const cookie = request.cookies.get(DEMO_COOKIE)?.value ?? "";
  if (cookie && sameText(cookie, await demoToken(password))) return adminGate(request);
  if (path.startsWith("/api/")) return new NextResponse("Sign in required.", { status: 401, headers: RESERVED });
  return toSignIn(request, DEMO_ACCESS_PATH);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg|robots.txt|sitemap.xml).*)"] };
