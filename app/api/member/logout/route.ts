import { NextResponse } from "next/server";
import { MEMBER_COOKIE } from "@/application/membership";
import { sameOrigin, sessionCookie } from "@/application/member-status.server";

export const dynamic = "force-dynamic";

// Sign out of membership (the demo password and personal links are not touched).
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store, private" } });
  response.cookies.set(MEMBER_COOKIE, "", { ...sessionCookie(new URL(request.url).protocol === "https:"), maxAge: 0 });
  return response;
}
