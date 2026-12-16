import { NextResponse } from "next/server";
import { MEMBER_COOKIE } from "@/application/membership";
import { sameOrigin, sessionCookie, statusFor } from "@/application/member-status.server";
import { deleteMember } from "@/application/membership-store.server";
import { deleteProfileOf } from "@/application/seeking-store.server";

export const dynamic = "force-dynamic";

// Delete my account (PDPA: the person's own request): the account and everything kept on it are removed at once and
// the browser is signed out. The body must say {"confirm":"delete"} so a stray request cannot do it.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "delete") return NextResponse.json({ ok: false, error: "confirm" }, { status: 400 });
  const { member } = await statusFor(request);
  if (!member) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  // Their "หาทีม" profile goes with the account (16 Dec 2026).
  try { await deleteMember(member.id); await deleteProfileOf(member.id); } catch { return NextResponse.json({ ok: false, error: "store" }, { status: 503 }); }
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store, private" } });
  response.cookies.set(MEMBER_COOKIE, "", { ...sessionCookie(new URL(request.url).protocol === "https:"), maxAge: 0 });
  return response;
}
