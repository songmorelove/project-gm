import { NextResponse } from "next/server";
import { isSeekId } from "@/application/seeking";
import { clearReports, deleteProfile, getProfile, saveProfile, seekStoreKind, setBanned } from "@/application/seeking-store.server";
import { seekingReport } from "@/application/seeking-report.server";

export const dynamic = "force-dynamic";

// Back office › Players seeking a team (proxy.ts requires the admin sign-in for /api/admin/*).
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  if (!seekStoreKind()) return json({ ok: false, error: "store" }, 503);
  try { return json({ ok: true, report: await seekingReport() }); } catch { return json({ ok: false, error: "store" }, 503); }
}

/** { id, action: "hide" | "show" | "delete" | "ban" | "unban" | "keep" } — keep: looked at, drop its reports. */
export async function POST(request: Request) {
  if (!seekStoreKind()) return json({ ok: false, error: "store" }, 503);
  const body = (await request.json().catch(() => null)) as { id?: unknown; action?: unknown } | null;
  if (!isSeekId(body?.id)) return json({ ok: false }, 400);
  try {
    const p = await getProfile(body.id);
    if (!p) return json({ ok: false }, 404);
    const now = Date.now();
    if (body.action === "hide") await saveProfile({ ...p, status: "hidden", updatedAt: now });
    else if (body.action === "show") await saveProfile({ ...p, status: "active", updatedAt: now });
    else if (body.action === "delete") { await deleteProfile(p); await clearReports(p.id); }
    else if (body.action === "ban") { await setBanned(p.owner, true, now); await saveProfile({ ...p, status: "removed", updatedAt: now }); }
    else if (body.action === "unban") { await setBanned(p.owner, false); await saveProfile({ ...p, status: "hidden", updatedAt: now }); }
    else if (body.action === "keep") await clearReports(p.id);
    else return json({ ok: false }, 400);
    return json({ ok: true, report: await seekingReport(now) });
  } catch { return json({ ok: false, error: "store" }, 503); }
}
