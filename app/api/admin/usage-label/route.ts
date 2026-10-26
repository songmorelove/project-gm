import { NextResponse } from "next/server";
import { setVisitorLabel } from "@/application/usage-store.server";

export const dynamic = "force-dynamic";

// Back office (proxy.ts requires the admin sign-in for /api/admin/*): the owner's name for an anonymous visitor.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { visitor?: unknown; label?: unknown } | null;
  const visitor = typeof body?.visitor === "string" && /^[a-z0-9-]{8,40}$/i.test(body.visitor) ? body.visitor : null;
  const label = typeof body?.label === "string" ? body.label.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  if (!visitor) return NextResponse.json({ ok: false }, { status: 400 });
  try { await setVisitorLabel(visitor, label); } catch { return NextResponse.json({ ok: false }, { status: 503 }); }
  return NextResponse.json({ ok: true });
}
