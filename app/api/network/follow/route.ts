import { sameOrigin, statusFor } from "@/application/member-status.server";
import { isSeekId } from "@/application/seeking";
import { bump, seekStoreKind } from "@/application/seeking-store.server";
import { seekJson } from "@/application/seeking-http.server";
import { followingOf, profileByHandle, setFollow } from "@/application/players-network-store.server";
import { getProfile } from "@/application/seeking-store.server";
import { storePipeline } from "@/application/usage-store.server";
import { randomToken } from "@/application/membership";
import { actorOf } from "@/application/players-network-actor.server";
import { notify } from "@/application/players-network-social.server";

export const dynamic = "force-dynamic";

// Follow a player (players network sprint 3, 20 Dec 2026). GET: whom I follow. POST { handle, on }.
export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const { status, member } = await statusFor(request);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: true, following: [], signedIn: false });
  try { return seekJson({ ok: true, following: await followingOf(member.id), signedIn: true }); } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  let body: { handle?: unknown; on?: unknown } | null = null;
  try { body = JSON.parse((await request.text()).slice(0, 500)); } catch { /* not JSON */ }
  const handle = typeof body?.handle === "string" ? body.handle : "";
  if (!isSeekId(handle) || handle.startsWith("demo-")) return seekJson({ ok: false, error: "handle" }, 400);
  const { status, member } = await statusFor(request);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    if (await bump("follow", member.id, 60) > 60) return seekJson({ ok: false, error: "busy" }, 429);
    if (body?.on !== false && !(await profileByHandle(handle, process.env, storePipeline))) return seekJson({ ok: false, error: "gone" }, 404);
    const on = body?.on !== false, before = await followingOf(member.id);
    const following = await setFollow(member.id, handle, on);
    if (on && !before.includes(handle)) {
      const owner = (await getProfile(handle))?.owner;
      if (owner && owner !== member.id) { const me = await actorOf(member); await notify(owner, { id: randomToken(6), at: Date.now(), kind: "follow", from: me.name, fromHandle: me.handle }); }
    }
    return seekJson({ ok: true, following });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
