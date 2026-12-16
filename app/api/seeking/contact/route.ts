import { sameOrigin, statusFor } from "@/application/member-status.server";
import { contactView, isListed, isSeekId } from "@/application/seeking";
import { bump, getProfile, logLook, seekStoreKind } from "@/application/seeking-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";

export const dynamic = "force-dynamic";
const LOOKS_PER_DAY = 40;

// A profile's contact details (16 Dec 2026, owner: anyone may browse, contact details after signing in): only for a
// signed-in visitor, at most 40 profiles a day each, and each look is noted for the owner (reports of misuse).
export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  if (!isSeekId(body?.id)) return seekJson({ ok: false, error: "id" }, 400);
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    const p = await getProfile(body.id);
    if (!p || (!isListed(p, now) && p.owner !== member.id)) return seekJson({ ok: false, error: "gone" }, 404);
    if (p.owner !== member.id) {
      if (await bump("looks", `${member.id}:${bangkokDay(now)}`, 86_400) > LOOKS_PER_DAY) return seekJson({ ok: false, error: "busy" }, 429);
      await logLook({ id: p.id, by: member.id, at: now });
    }
    return seekJson({ ok: true, ...contactView(p, bangkokDay(now)) });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
