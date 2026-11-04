import { NextRequest, NextResponse } from "next/server";
import { DEMO_ACCESS_PATH, DEMO_COOKIE, demoToken, safeNext } from "@/application/demo-gate";
import { LINK_COOKIE, LINK_MAX_AGE, clientAddress, isLinkPreview } from "@/application/personal-links";
import { linkStoreKind, openLink } from "@/application/personal-links-store.server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" };

function toSignIn(request: NextRequest, note: string | null) {
  const url = new URL(DEMO_ACCESS_PATH, request.url);
  if (note) url.searchParams.set("link", note);
  const response = NextResponse.redirect(url, 303);
  for (const [k, v] of Object.entries(NO_STORE)) response.headers.set(k, v);
  return response;
}

// A personal link (application/personal-links.ts): signs this browser in as the password does and remembers which
// link it came through, so Usage and the visit alert can name the person. proxy.ts lets /k/* through without the
// password; a revoked or unknown link (or too many failed tries from one place) lands on the sign-in page with a note.
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  if (isLinkPreview(request.headers.get("user-agent"))) return toSignIn(request, null);
  if (!linkStoreKind()) return toSignIn(request, "unavailable");
  const { token } = await params;
  let result;
  try { result = await openLink(token, clientAddress(request.headers)); }
  catch { return toSignIn(request, "unavailable"); }
  if (!result.ok) return toSignIn(request, "invalid");

  const response = NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url), 303);
  for (const [k, v] of Object.entries(NO_STORE)) response.headers.set(k, v);
  const cookie = { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax" as const, path: "/", maxAge: LINK_MAX_AGE };
  const password = process.env.DEMO_PASSWORD;
  // The same cookie the password gives (no password set = the site is open, as on a laptop).
  if (password) response.cookies.set(DEMO_COOKIE, await demoToken(password), cookie);
  response.cookies.set(LINK_COOKIE, result.link.id, cookie);
  return response;
}

/** HEAD (some previewers) never looks the link up. */
export function HEAD(request: NextRequest) { return toSignIn(request, null); }
