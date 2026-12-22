import { NextResponse } from "next/server";
import { sameOrigin, sessionMember } from "@/application/member-status.server";
import { mailConfig, sendTestMail } from "@/application/players-network-mail.server";

export const dynamic = "force-dynamic";

// Back office › Overview, "ส่งทดสอบ" (proxy.ts requires the admin sign-in for /api/admin/*): one alert email to the Google
// account signed in on this same browser, so it can only reach the person pressing the button.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  if (!mailConfig()) return NextResponse.json({ ok: false, error: "off" }, { status: 409 });
  const me = await sessionMember(request.headers.get("cookie"));
  if (!me) return NextResponse.json({ ok: false, error: "signin" }, { status: 401 });
  const ok = await sendTestMail(me.email, me.id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 502 });
}
