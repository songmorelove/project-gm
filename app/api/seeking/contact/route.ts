import { sameOrigin, statusFor } from "@/application/member-status.server";
import { MINOR_PRIVACY, contactView, isListed, isSeekId } from "@/application/seeking";
import { bump, getProfile, logLook, seekStoreKind } from "@/application/seeking-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";
import { asksOf } from "@/application/players-network-teams.server";
import { randomToken } from "@/application/membership";
import { actorOf } from "@/application/players-network-actor.server";
import { notify } from "@/application/players-network-social.server";

export const dynamic = "force-dynamic";
const LOOKS_PER_DAY = 40;

// A profile's contact details (16 Dec 2026, owner: anyone may browse, contact details after signing in): only for a
// signed-in visitor, at most 40 profiles a day each, and each look is noted for the owner (reports of misuse).
// Under 18: only after the parent approved this visitor's request (20 Dec 2026).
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
    const view = contactView(p, bangkokDay(now));
    // A player under 18 (players network sprint 5): the parent approves each team or coach before they see the
    // parent's contact details (/api/network/ask). Until then the answer says "ask".
    if (view.minor && MINOR_PRIVACY && p.owner !== member.id) {
      const mine = (await asksOf(p.id)).find(a => a.by === member.id);
      if (mine?.status !== "approved") return seekJson({ ok: false, error: "ask", ask: mine?.status ?? null }, 403);
    }
    if (p.owner !== member.id) {
      if (await bump("looks", `${member.id}:${bangkokDay(now)}`, 86_400) > LOOKS_PER_DAY) return seekJson({ ok: false, error: "busy" }, 429);
      await logLook({ id: p.id, by: member.id, at: now });
      // The player (or parent) hears that someone wants to reach them (23 Dec 2026); a failure never hides the contact.
      await actorOf(member).then(me => notify(p.owner, { id: randomToken(6), at: now, kind: "contact", from: me.name, fromHandle: me.handle, link: me.handle ? `/p/${me.handle}` : undefined })).catch(() => {});
    }
    return seekJson({ ok: true, ...view });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
