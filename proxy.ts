import { NextResponse, type NextRequest } from "next/server";
import { DEMO_ACCESS_PATH, DEMO_COOKIE, demoToken, sameText } from "./application/demo-gate";

/**
 * Private demo gate for the hosted site (Vercel). The password lives only in the host's environment
 * variable DEMO_PASSWORD, set by the owner; it is never committed. Visitors sign in once on /demo-access
 * (cookie). Every response asks search engines not to index the site, because the official data, crests
 * and photos are not cleared for public redistribution. Local development without DEMO_PASSWORD stays open.
 */
const NO_INDEX = "noindex, nofollow, noarchive";

function withNoIndex(response: NextResponse) {
  response.headers.set("X-Robots-Tag", NO_INDEX);
  return response;
}

export async function proxy(request: NextRequest) {
  const password = process.env.DEMO_PASSWORD;
  if (!password) {
    // On the host a missing password must not silently publish the site.
    if (process.env.VERCEL) return new NextResponse("DEMO_PASSWORD is not set for this deployment.", { status: 503, headers: { "X-Robots-Tag": NO_INDEX } });
    return withNoIndex(NextResponse.next());
  }
  const path = request.nextUrl.pathname;
  if (path === DEMO_ACCESS_PATH || path === "/api/demo-access") return withNoIndex(NextResponse.next());
  const cookie = request.cookies.get(DEMO_COOKIE)?.value ?? "";
  if (cookie && sameText(cookie, await demoToken(password))) return withNoIndex(NextResponse.next());
  if (path.startsWith("/api/")) return new NextResponse("Sign in required.", { status: 401, headers: { "X-Robots-Tag": NO_INDEX } });
  const url = request.nextUrl.clone();
  url.pathname = DEMO_ACCESS_PATH;
  url.search = "";
  url.searchParams.set("next", path + request.nextUrl.search);
  return withNoIndex(NextResponse.redirect(url));
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg|robots.txt).*)"] };
