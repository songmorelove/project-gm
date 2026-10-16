import { NextResponse, type NextRequest } from "next/server";

/**
 * Private demo gate for the hosted site (Vercel). The password lives only in the host's environment
 * variable DEMO_PASSWORD, set by the owner; it is never committed. Every response also asks search
 * engines not to index the site, because the official data, crests and photos are not cleared for
 * public redistribution. Local development without DEMO_PASSWORD stays open.
 */
const NO_INDEX = "noindex, nofollow, noarchive";

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function passwordFromBasicAuth(header: string | null): string | null {
  const [scheme, value] = (header ?? "").split(" ");
  if (scheme !== "Basic" || !value) return null;
  try {
    const decoded = atob(value);
    const colon = decoded.indexOf(":");
    return colon < 0 ? null : decoded.slice(colon + 1);
  } catch {
    return null;
  }
}

export function proxy(request: NextRequest) {
  const password = process.env.DEMO_PASSWORD;
  if (!password) {
    // On the host a missing password must not silently publish the site.
    if (process.env.VERCEL) return new NextResponse("DEMO_PASSWORD is not set for this deployment.", { status: 503, headers: { "X-Robots-Tag": NO_INDEX } });
    const open = NextResponse.next();
    open.headers.set("X-Robots-Tag", NO_INDEX);
    return open;
  }
  const given = passwordFromBasicAuth(request.headers.get("authorization"));
  if (given !== null && sameText(given, password)) {
    const allowed = NextResponse.next();
    allowed.headers.set("X-Robots-Tag", NO_INDEX);
    return allowed;
  }
  return new NextResponse("Project GM demo: password required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Project GM", charset="UTF-8"', "X-Robots-Tag": NO_INDEX },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg|robots.txt).*)"] };
