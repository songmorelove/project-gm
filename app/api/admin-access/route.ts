import { NextRequest, NextResponse } from "next/server";
import { ADMIN_ACCESS_PATH, ADMIN_COOKIE, adminSessionSeconds, adminToken, safeAdminNext } from "@/application/admin-gate";
import { sameText } from "@/application/demo-gate";
import { adminLocked, clearWrongPasswords, clientAddress, noteWrongPassword } from "@/application/admin-limit.server";

export const dynamic = "force-dynamic";

// Back-office sign-in: compares the form password with ADMIN_PASSWORD and sets the admin cookie.
// The same form posts intent=signout to clear it.
export async function POST(request: NextRequest) {
  // A body that is not a form (QC 22 Nov 2026: a JSON post gave a 500) goes back to the sign-in page like a wrong password.
  const form = await request.formData().catch(() => new FormData());
  if (String(form.get("intent") ?? "") === "signout") {
    const out = NextResponse.redirect(new URL("/home", request.url), 303);
    out.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 0 });
    return out;
  }
  const given = String(form.get("password") ?? "");
  const next = safeAdminNext(String(form.get("next") ?? ""));
  const password = process.env.ADMIN_PASSWORD;
  const back = new URL(ADMIN_ACCESS_PATH, request.url);
  back.searchParams.set("next", next);
  // Public launch (23 Nov 2026): 5 wrong tries from one connection, then 15 minutes' wait (application/admin-limit.server.ts).
  const address = clientAddress(request.headers);
  if (password && await adminLocked(address, password)) {
    back.searchParams.set("error", "wait");
    return NextResponse.redirect(back, 303);
  }
  if (!password || !given || !sameText(await adminToken(given), await adminToken(password))) {
    if (password && given) await noteWrongPassword(address, password);
    back.searchParams.set("error", password ? "1" : "unset");
    return NextResponse.redirect(back, 303);
  }
  await clearWrongPasswords(address, password);
  const response = NextResponse.redirect(new URL(next, request.url), 303);
  response.cookies.set(ADMIN_COOKIE, await adminToken(password), {
    httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict", path: "/", maxAge: adminSessionSeconds(String(form.get("remember") ?? "")),
  });
  return response;
}
