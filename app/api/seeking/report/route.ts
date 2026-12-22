import { alertOwner } from "@/application/players-network-alert.server";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { connectionKey } from "@/application/request-limit.server";
import { parseReport } from "@/application/seeking";
import { addReport, bump, getProfile, seekStoreKind } from "@/application/seeking-store.server";
import { seekJson } from "@/application/seeking-http.server";

export const dynamic = "force-dynamic";

// Report a profile (16 Dec 2026: asking for a trial fee, not the real player, wrong details): anyone may, at most
// 10 reports a day from one connection; the owner sees them in Back office › Players seeking a team.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const report = parseReport(await request.json().catch(() => null));
  if (!report) return seekJson({ ok: false, error: "invalid" }, 400);
  try {
    if (!(await getProfile(report.id))) return seekJson({ ok: false, error: "gone" }, 404);
    const who = connectionKey(request.headers) ?? "unknown";
    if (await bump("report", who, 86_400) > 10) return seekJson({ ok: false, error: "busy" }, 429);
    const { member } = await statusFor(request);
    await addReport({ ...report, at: Date.now(), by: member?.id ?? null });
    await alertOwner("report", report.id, request.url);
    return seekJson({ ok: true });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
