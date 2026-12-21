import { sameOrigin, statusFor } from "@/application/member-status.server";
import { publicView } from "@/application/seeking";
import { bump, profileOf, seekStoreKind } from "@/application/seeking-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";
import { EXTRAS_MAX_BYTES, emptyExtras, parseExtras } from "@/application/players-network-extras";
import { getExtras, saveExtras } from "@/application/players-network-store.server";
import { viewsOf } from "@/application/players-network-social.server";
import { photoOf, photoReady } from "@/application/players-network-photo.server";

export const dynamic = "force-dynamic";

// The signed-in person's network profile (sprint 2, 20 Dec 2026): the หาทีม core (read only here; /find-team edits
// it) and the profile's own parts (application/players-network-extras.ts), which this route saves.
export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const { status, member } = await statusFor(request);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    const mine = await profileOf(member.id);
    if (!mine || mine.status === "removed") return seekJson({ ok: true, core: null, extras: null });
    const view = publicView(mine, bangkokDay());
    const views = (await viewsOf(mine.id).catch(() => [])).map(v => ({ at: v.at, name: v.name, handle: v.handle }));
    const photo = (await photoOf(mine.id).catch(() => null))?.url ?? null;
    return seekJson({ ok: true, core: { ...view, expiresAt: mine.expiresAt }, extras: (await getExtras(mine.id)) ?? emptyExtras(), views, photo, photoReady: photoReady() });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const raw = await request.text().catch(() => "");
  if (raw.length > EXTRAS_MAX_BYTES) return seekJson({ ok: false, error: "size" }, 413);
  let body: { extras?: unknown } | null = null;
  try { body = JSON.parse(raw); } catch { /* not JSON */ }
  if (!body || typeof body !== "object") return seekJson({ ok: false, error: "invalid" }, 400);
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    if (await bump("save", member.id, 60) > 20) return seekJson({ ok: false, error: "busy" }, 429);
    const mine = await profileOf(member.id);
    if (!mine) return seekJson({ ok: false, error: "none" }, 404);
    if (mine.status === "removed") return seekJson({ ok: false, error: "removed" }, 403);
    const extras = parseExtras(body.extras, publicView(mine, bangkokDay(now)).minor, now);
    await saveExtras(mine.id, extras);
    return seekJson({ ok: true, extras });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
