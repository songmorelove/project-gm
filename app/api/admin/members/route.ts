import { NextResponse } from "next/server";
import { addPass, endPass, isMemberId, planOf, randomToken, resetTrial } from "@/application/membership";
import { deleteMember, getMember, memberStoreKind, saveMember, savePayment } from "@/application/membership-store.server";
import { membersReport } from "@/application/member-report.server";
import { deleteProfileOf } from "@/application/seeking-store.server";

export const dynamic = "force-dynamic";

// Back office › Members (proxy.ts requires the admin sign-in for /api/admin/*).
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  try { return json({ ok: true, report: await membersReport() }); } catch { return json({ ok: false, error: "store" }, 503); }
}

/** { id, action: "grant", plan } | { id, action: "end" } | { id, action: "reset-trial" } | { id, action: "delete" } */
export async function POST(request: Request) {
  if (!memberStoreKind()) return json({ ok: false, error: "store" }, 503);
  const body = (await request.json().catch(() => null)) as { id?: unknown; action?: unknown; plan?: unknown } | null;
  if (!isMemberId(body?.id)) return json({ ok: false }, 400);
  try {
    const member = await getMember(body.id);
    if (!member) return json({ ok: false }, 404);
    const now = Date.now();
    if (body.action === "grant") {
      const plan = planOf(body.plan);
      if (!plan) return json({ ok: false }, 400);
      const { member: next, payment } = addPass(member, plan.id, now, "admin", randomToken(9));
      await savePayment(next, payment);
    } else if (body.action === "end") await saveMember(endPass(member));
    else if (body.action === "reset-trial") await saveMember(resetTrial(member));
    // The account and what it keeps, gone (someone asked by email, or an account that misuses the site; 23 Nov 2026).
    else if (body.action === "delete") { await deleteMember(member.id); await deleteProfileOf(member.id); }
    else return json({ ok: false }, 400);
    return json({ ok: true, report: await membersReport(now) });
  } catch { return json({ ok: false, error: "store" }, 503); }
}
