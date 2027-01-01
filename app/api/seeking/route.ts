import { isListed, isSeekId, publicView } from "@/application/seeking";
import { getProfile, listProfiles, seekStoreKind } from "@/application/seeking-store.server";
import { careerEntries } from "@/application/players-network-extras";
import { getExtras } from "@/application/players-network-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";

export const dynamic = "force-dynamic";

// "นักเตะหาทีม" (16 Dec 2026): every live profile for anyone, without contact details or dates of birth.
// ?id=<profile> one profile (also one that found a club, so a shared link still says so).
export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const now = Date.now(), today = bangkokDay(now), id = new URL(request.url).searchParams.get("id");
  try {
    if (id !== null) {
      if (!isSeekId(id)) return seekJson({ ok: false, error: "id" }, 400);
      const p = await getProfile(id);
      if (!p || p.status === "removed" || p.status === "hidden" || (p.status === "active" && p.expiresAt <= now)) return seekJson({ ok: false, error: "gone" }, 404);
      return seekJson({ ok: true, profile: publicView(p, today), career: careerEntries((await getExtras(p.id).catch(() => null))?.career ?? []) }, 200, "public, s-maxage=30, stale-while-revalidate=60");
    }
    const profiles = (await listProfiles()).filter(p => isListed(p, now)).map(p => publicView(p, today));
    return seekJson({ ok: true, profiles }, 200, "public, s-maxage=30, stale-while-revalidate=60");
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
