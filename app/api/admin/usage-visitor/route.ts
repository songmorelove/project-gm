import { NextResponse } from "next/server";
import { visitorVisits } from "@/application/usage-summary.server";

export const dynamic = "force-dynamic";

// Back office › Usage (proxy.ts requires the admin sign-in for /api/admin/*): one visitor's visits, loaded when the
// owner opens that visitor (public launch, 23 Nov 2026: the list itself carries no events, so it stays small).
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const visitor = q.get("v") ?? "", first = Number(q.get("first")), last = Number(q.get("last"));
  if (!/^[a-z0-9-]{8,40}$/i.test(visitor) || !Number.isFinite(first) || !Number.isFinite(last) || first > last) return NextResponse.json({ ok: false }, { status: 400 });
  try { return NextResponse.json({ ok: true, sessions: await visitorVisits(visitor, first, last) }, { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ ok: false }, { status: 503 }); }
}
