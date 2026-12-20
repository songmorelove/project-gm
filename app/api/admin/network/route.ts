import { NextResponse } from "next/server";
import { randomToken } from "@/application/membership";
import { networkAdminReport } from "@/application/players-network-admin.server";
import { clearReportsOf, deletePost, notify, removeComment } from "@/application/players-network-social.server";
import { isListingId, isTeamId } from "@/application/players-network-teams";
import { deleteListing, deleteTeam, getTeam, saveTeam } from "@/application/players-network-teams.server";
import { seekStoreKind } from "@/application/seeking-store.server";

export const dynamic = "force-dynamic";

// Back office › Players network (proxy.ts requires the admin sign-in for /api/admin/*). Blue tick, hide, show and
// delete for teams; delete a reported post, comment or listing; "keep" drops the reports of something looked at.
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  if (!seekStoreKind()) return json({ ok: false, error: "store" }, 503);
  try { return json({ ok: true, report: await networkAdminReport() }); } catch { return json({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!seekStoreKind()) return json({ ok: false, error: "store" }, 503);
  const b = (await request.json().catch(() => null)) as { id?: unknown; action?: unknown; comment?: unknown } | null;
  const id = typeof b?.id === "string" ? b.id : "";
  const now = Date.now();
  try {
    if (isTeamId(id) && ["verify", "unverify", "hide", "show", "delete", "noask"].includes(String(b?.action))) {
      const t = await getTeam(id);
      if (!t) return json({ ok: false }, 404);
      if (b?.action === "delete") { await deleteTeam(t); await clearReportsOf(id); }
      else {
        const next = { ...t, updatedAt: now,
          verified: b?.action === "verify" ? true : b?.action === "unverify" ? false : t.verified,
          verifyAsk: b?.action === "verify" || b?.action === "noask" ? null : t.verifyAsk,
          status: b?.action === "hide" ? "hidden" as const : b?.action === "show" ? "active" as const : t.status };
        await saveTeam(next);
        if (b?.action === "verify") for (const a of t.admins) await notify(a.member, { id: randomToken(6), at: now, kind: "verified", from: t.name, fromHandle: null, link: `/o/${t.id}`, detail: "ประกาศทุกแบบของทีมขึ้นในหน้าหางานได้แล้ว" });
      }
    } else if (b?.action === "keep") await clearReportsOf(id);
    else if (b?.action === "deletepost" && /^n[A-Za-z0-9_-]{6,30}$/.test(id)) {
      if (typeof b.comment === "string" && b.comment) await removeComment(id, b.comment, null); else await deletePost(id);
      await clearReportsOf(id);
    } else if (b?.action === "deletelisting" && isListingId(id)) { await deleteListing(id); await clearReportsOf(id); }
    else return json({ ok: false }, 400);
    return json({ ok: true, report: await networkAdminReport() });
  } catch { return json({ ok: false, error: "store" }, 503); }
}
