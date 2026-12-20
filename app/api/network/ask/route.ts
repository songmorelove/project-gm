import { randomToken } from "@/application/membership";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { bump, getProfile, seekStoreKind } from "@/application/seeking-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";
import { isSeekId, publicView } from "@/application/seeking";
import { actorOf } from "@/application/players-network-actor.server";
import { cleanText, notify } from "@/application/players-network-social.server";
import { isAdmin, isTeamId } from "@/application/players-network-teams";
import { asksOf, getTeam, newId, saveAsks, type Ask } from "@/application/players-network-teams.server";

export const dynamic = "force-dynamic";

/**
 * A parent approves each contact (owner, 20 Dec 2026, kid profiles: "ผู้ปกครองอนุมัติทุกครั้ง"). A team or coach asks
 * to contact a player under 18; the parent (the account that made the child's profile) gets a notification and
 * approves or declines; only after approval does /api/seeking/contact show that member the parent's contact details.
 * GET ?handle=: the parent sees every request; anyone else sees only their own request's state.
 * POST { action: "ask", handle, note, team? } or { action: "decide", handle, ask, approve }.
 */
const DECLINE_DAYS = 30;

export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const { status, member } = await statusFor(request);
  if (!status.enabled || !member) return seekJson({ ok: true, signedIn: false });
  const handle = new URL(request.url).searchParams.get("handle");
  if (!isSeekId(handle)) return seekJson({ ok: false, error: "id" }, 400);
  try {
    const p = await getProfile(handle);
    if (!p) return seekJson({ ok: false, error: "gone" }, 404);
    const asks = await asksOf(handle);
    if (p.owner === member.id) return seekJson({ ok: true, signedIn: true, parent: true, asks: asks.map(({ by: _b, ...a }) => a) });
    const mine = asks.find(a => a.by === member.id);
    return seekJson({ ok: true, signedIn: true, parent: false, mine: mine ? { status: mine.status, at: mine.at } : null });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  const handle = b?.handle;
  if (!isSeekId(handle)) return seekJson({ ok: false, error: "id" }, 400);
  try {
    const p = await getProfile(handle);
    if (!p || (p.status !== "active" && p.status !== "found")) return seekJson({ ok: false, error: "gone" }, 404);
    const asks = await asksOf(handle);

    if (b?.action === "decide") {
      if (p.owner !== member.id) return seekJson({ ok: false, error: "parent" }, 403);
      const a = asks.find(x => x.id === b.ask);
      if (!a) return seekJson({ ok: false, error: "gone" }, 404);
      const approve = b.approve === true;
      const next = asks.map(x => x.id === a.id ? { ...x, status: approve ? "approved" as const : "declined" as const, decidedAt: now } : x);
      await saveAsks(handle, next);
      const child = publicView(p, bangkokDay(now)).name;
      await notify(a.by, { id: randomToken(6), at: now, kind: approve ? "ask-ok" : "ask-no", from: `ผู้ปกครองของ ${child}`, fromHandle: handle, link: approve ? `/players-seeking?p=${handle}` : `/p/${handle}`, detail: child });
      return seekJson({ ok: true, asks: next.map(({ by: _b, ...x }) => x) });
    }

    if (b?.action !== "ask") return seekJson({ ok: false, error: "action" }, 400);
    if (p.owner === member.id) return seekJson({ ok: false, error: "own" }, 409);
    if (!publicView(p, bangkokDay(now)).minor) return seekJson({ ok: false, error: "adult" }, 409);
    const old = asks.find(a => a.by === member.id);
    if (old?.status === "approved" || old?.status === "pending") return seekJson({ ok: true, status: old.status });
    if (old?.status === "declined" && now - (old.decidedAt ?? old.at) < DECLINE_DAYS * 86_400_000) return seekJson({ ok: false, error: "declined" }, 409);
    if (await bump("ask", `${member.id}:${bangkokDay(now)}`, 86_400) > 10) return seekJson({ ok: false, error: "busy" }, 429);
    const note = cleanText(b.note, 300);
    if (note.length < 10) return seekJson({ ok: false, error: "note" }, 400);
    // Asking for a team the member runs shows that team (and its blue tick, or not) to the parent.
    let team: { id: string; name: string } | null = null;
    if (isTeamId(b.team)) { const t = await getTeam(b.team); if (t && t.status === "active" && isAdmin(t, member.id)) team = { id: t.id, name: t.name + (t.verified ? " ✓" : " (ยังไม่ยืนยัน)") }; }
    const me = await actorOf(member);
    const ask: Ask = { id: newId("a"), by: member.id, name: me.name, handle: me.handle, team: team?.id ?? null, teamName: team?.name ?? null, note, at: now, status: "pending" };
    await saveAsks(handle, [ask, ...asks.filter(a => a.by !== member.id)]);
    await notify(p.owner, { id: randomToken(6), at: now, kind: "ask", from: team ? `${me.name} · ${team.name}` : me.name, fromHandle: me.handle, link: `/me#asks`, detail: note });
    return seekJson({ ok: true, status: "pending" });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
