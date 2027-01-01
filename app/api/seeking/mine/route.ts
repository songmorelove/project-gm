import { alertOwner } from "@/application/players-network-alert.server";
import { randomToken } from "@/application/membership";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { parseInput, SEEK_DAYS, SEEK_MAX_BYTES, type SeekProfile } from "@/application/seeking";
import { bump, deleteProfile, isBanned, profileOf, saveProfile, seekStoreKind } from "@/application/seeking-store.server";
import { emptyExtras, parseCareer } from "@/application/players-network-extras";
import { getExtras, saveExtras } from "@/application/players-network-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";

export const dynamic = "force-dynamic";
const DAY = 86_400_000;

// My "หาทีม" profile (16 Dec 2026): read it, leave or change it, and the buttons on it (found a club, hide, show,
// renew 60 days, delete). Only for the person signed in on this browser.
export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const { status, member } = await statusFor(request);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    const profile = await profileOf(member.id);
    return seekJson({ ok: true, profile, career: profile ? (await getExtras(profile.id))?.career ?? [] : [] });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

/** { profile: {...}, career?: [...] } saves (the teams go to the profile's own parts, the same list /me edits); { action: "found" | "stop" | "hide" | "show" | "renew" | "delete" } acts on it. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const raw = await request.text().catch(() => "");
  if (raw.length > SEEK_MAX_BYTES) return seekJson({ ok: false, error: "size" }, 413);
  let body: Record<string, unknown> | null = null;
  try { body = JSON.parse(raw); } catch { /* not JSON */ }
  if (!body || typeof body !== "object") return seekJson({ ok: false, error: "invalid" }, 400);
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    if (await bump("save", member.id, 60) > 20) return seekJson({ ok: false, error: "busy" }, 429);
    const mine = await profileOf(member.id);
    if (typeof body.action === "string") {
      if (!mine) return seekJson({ ok: false, error: "none" }, 404);
      if (mine.status === "removed") return seekJson({ ok: false, error: "removed" }, 403);
      if (body.action === "delete") { await deleteProfile(mine); return seekJson({ ok: true, profile: null }); }
      const next: SeekProfile = { ...mine, updatedAt: now };
      if (body.action === "found") next.status = "found";
      // "ปิดหาทีม" on /me: no longer looking, the profile stays up ("hide" takes the whole profile off the site).
      else if (body.action === "stop") { next.status = "active"; next.expiresAt = Math.min(mine.expiresAt, now); }
      else if (body.action === "hide") next.status = "hidden";
      else if (body.action === "show" || body.action === "renew") { next.status = "active"; next.expiresAt = now + SEEK_DAYS * DAY; }
      else return seekJson({ ok: false, error: "action" }, 400);
      await saveProfile(next);
      return seekJson({ ok: true, profile: next });
    }
    if (await isBanned(member.id)) return seekJson({ ok: false, error: "banned" }, 403);
    if (mine?.status === "removed") return seekJson({ ok: false, error: "removed" }, 403);
    const parsed = parseInput(body.profile, bangkokDay(now));
    if (!parsed.ok) return seekJson({ ok: false, error: parsed.error }, 400);
    const profile: SeekProfile = { ...parsed.input, id: mine?.id ?? randomToken(9), owner: member.id, status: "active",
      createdAt: mine?.createdAt ?? now, updatedAt: now, expiresAt: now + SEEK_DAYS * DAY };
    // Read before anything is saved: if the other parts cannot be read, nothing is written over them.
    const career = Array.isArray(body.career) ? parseCareer(body.career) : null;
    const parts = mine && career ? await getExtras(mine.id) : null;
    await saveProfile(profile);
    // The form has exact positions since 23 Dec 2026: a change here replaces the ones picked on /me, which would hide it.
    const moved = !!mine && (["position", "positionDetail", "secondPosition"] as const).some(k => mine[k] !== profile[k]);
    if (career && JSON.stringify(career) !== JSON.stringify(parts?.career ?? []))
      await saveExtras(profile.id, { ...(parts ?? emptyExtras()), career, ...(moved ? { positions: [] } : {}), updatedAt: now });
    else if (mine && moved) {
      const x = parts ?? await getExtras(mine.id).catch(() => null);
      if (x?.positions.length) await saveExtras(mine.id, { ...x, positions: [], updatedAt: now }).catch(() => {});
    }
    if (!mine) await alertOwner("player", profile.id, request.url);
    return seekJson({ ok: true, profile });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
