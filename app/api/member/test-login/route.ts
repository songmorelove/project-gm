import { NextResponse } from "next/server";
import { MEMBER_COOKIE, cleanEmail, localMemberId, newMember, sessionSecret, signSession, testSignIn } from "@/application/membership";
import { membershipLive, sameOrigin, sessionCookie } from "@/application/member-status.server";
import { getMember, saveMember } from "@/application/membership-store.server";

export const dynamic = "force-dynamic";

// Laptop only (never on a host): sign in as a test member by email, to try the trial and passes without Google.
export async function POST(request: Request) {
  const secret = sessionSecret();
  if (!testSignIn() || !membershipLive() || !secret) return NextResponse.json({ ok: false }, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = cleanEmail(body?.email);
  if (!email) return NextResponse.json({ ok: false, error: "email" }, { status: 400 });
  const now = Date.now(), id = await localMemberId(email);
  const known = await getMember(id);
  await saveMember(known ? { ...known, lastSeen: now } : newMember({ id, provider: "local", email, name: email.split("@")[0], now }));
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store, private" } });
  response.cookies.set(MEMBER_COOKIE, await signSession(id, secret, now), sessionCookie(new URL(request.url).protocol === "https:"));
  return response;
}
