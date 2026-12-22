import { alertOwner } from "@/application/players-network-alert.server";
import { randomToken } from "@/application/membership";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { bump, isBanned, seekStoreKind } from "@/application/seeking-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";
import { actorOf } from "@/application/players-network-actor.server";
import { addReport, cleanText, notify } from "@/application/players-network-social.server";
import { TEAM_LIMITS, interestBlock, isAdmin, isListingId, isTeamId, listingHeld, listingOpen, parseListingInput, type Listing } from "@/application/players-network-teams";
import { deleteListing, getListing, getTeam, interestOf, listingsOfTeam, newId, saveListing, setInterest } from "@/application/players-network-teams.server";

export const dynamic = "force-dynamic";

/**
 * Team listings (LinkedIn's job post, sprint 5). GET ?id=j-…: who pressed "สนใจ" (the team's admins only).
 * POST { action, … }: create (team admin), close, reopen, delete, interest { id, on, note }, report.
 */
export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const { status, member } = await statusFor(request);
  if (!status.enabled || !member) return seekJson({ ok: false, error: "signin" }, 401);
  const id = new URL(request.url).searchParams.get("id");
  if (!isListingId(id)) return seekJson({ ok: false, error: "id" }, 400);
  try {
    const l = await getListing(id), t = l ? await getTeam(l.team) : null;
    if (!l || !t) return seekJson({ ok: false, error: "gone" }, 404);
    const list = await interestOf(id);
    if (!isAdmin(t, member.id)) return seekJson({ ok: true, admin: false, mine: list.some(i => i.member === member.id), count: list.length });
    // The team sees each player's public name and profile link. A child shows as the short name, and the team
    // reaches the parent only through the parent's approval (/api/network/ask).
    return seekJson({ ok: true, admin: true, status: l.status, past: l.dateEnd < bangkokDay(), count: list.length, people: list.map(({ member: _m, ...rest }) => rest) });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const raw = await request.text().catch(() => "");
  if (raw.length > 6000) return seekJson({ ok: false, error: "size" }, 413);
  let b: Record<string, unknown> = {};
  try { const o = JSON.parse(raw); if (o && typeof o === "object") b = o; } catch { /* not JSON */ }
  const now = Date.now(), today = bangkokDay(now);
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    if (await bump("listing", member.id, 60) > 30) return seekJson({ ok: false, error: "busy" }, 429);
    if (b.action === "create") {
      if (!isTeamId(b.team)) return seekJson({ ok: false, error: "id" }, 400);
      const t = await getTeam(b.team);
      if (!t || t.status !== "active") return seekJson({ ok: false, error: "gone" }, 404);
      if (!isAdmin(t, member.id)) return seekJson({ ok: false, error: "admin" }, 403);
      if (await isBanned(member.id)) return seekJson({ ok: false, error: "banned" }, 403);
      const parsed = parseListingInput(b, today);
      if (!parsed.ok) return seekJson({ ok: false, error: parsed.error }, 400);
      if ((await listingsOfTeam(t.id)).filter(l => listingOpen(l, today)).length >= TEAM_LIMITS.listingsOpen) return seekJson({ ok: false, error: "limit" }, 409);
      if (await bump("listingnew", member.id, 86_400) > 10) return seekJson({ ok: false, error: "busy" }, 429);
      const l: Listing = { id: newId("j"), team: t.id, ...parsed.input, status: "open", createdAt: now, updatedAt: now, by: member.id };
      await saveListing(l, true);
      await alertOwner(listingHeld(l, t) ? "held" : "listing", l.id, request.url);
      return seekJson({ ok: true, id: l.id, held: listingHeld(l, t) });
    }
    const id = typeof b.id === "string" ? b.id : "";
    if (!isListingId(id)) return seekJson({ ok: false, error: "id" }, 400);
    const l = await getListing(id), t = l ? await getTeam(l.team) : null;
    if (!l || !t || l.status === "removed" || t.status === "removed") return seekJson({ ok: false, error: "gone" }, 404);
    const admin = isAdmin(t, member.id);

    if (b.action === "interest") {
      const on = b.on !== false;
      if (on) {
        if (!listingOpen(l, today) || t.status !== "active" || listingHeld(l, t)) return seekJson({ ok: false, error: "closed" }, 409);
        if (admin) return seekJson({ ok: false, error: "own" }, 409);
      }
      const me = await actorOf(member);
      if (on && !me.handle) return seekJson({ ok: false, error: "profile" }, 403);
      const block = on ? interestBlock(l, me.age) : null;
      if (block) return seekJson({ ok: false, error: "age", why: block }, 409);
      const r = await setInterest(id, { member: member.id, handle: me.handle, name: me.name, minor: me.minor, age: me.age, note: cleanText(b.note, 200), at: now }, on);
      if (r.full) return seekJson({ ok: false, error: "full" }, 409);
      if (on && r.changed) for (const a of t.admins) await notify(a.member, { id: randomToken(6), at: now, kind: "interest", from: me.name, fromHandle: me.handle, post: id, link: `/jobs/${id}`, detail: l.title });
      return seekJson({ ok: true, on, count: r.list.length });
    }
    if (b.action === "report") {
      await addReport({ at: now, by: member.id, post: id, reason: cleanText(b.reason, 200) || "ประกาศ" });
      await alertOwner("report", id, request.url);
      return seekJson({ ok: true });
    }
    if (!admin) return seekJson({ ok: false, error: "admin" }, 403);
    if (b.action === "close" || b.action === "reopen") {
      if (b.action === "reopen" && l.dateEnd < today) return seekJson({ ok: false, error: "date" }, 409);
      if (b.action === "reopen" && l.status !== "open" && (await listingsOfTeam(t.id)).filter(x => listingOpen(x, today)).length >= TEAM_LIMITS.listingsOpen) return seekJson({ ok: false, error: "limit" }, 409);
      const next = { ...l, status: b.action === "close" ? "closed" as const : "open" as const, updatedAt: now };
      await saveListing(next, false);
      return seekJson({ ok: true, status: next.status });
    }
    if (b.action === "delete") { await deleteListing(id); return seekJson({ ok: true, deleted: true }); }
    return seekJson({ ok: false, error: "action" }, 400);
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
