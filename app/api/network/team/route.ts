import { alertOwner } from "@/application/players-network-alert.server";
import { randomToken } from "@/application/membership";
import { sameOrigin, statusFor } from "@/application/member-status.server";
import { bump, getProfile, isBanned, seekStoreKind } from "@/application/seeking-store.server";
import { bangkokDay, seekJson } from "@/application/seeking-http.server";
import { MINOR_PRIVACY } from "@/application/seeking";
import { actorOf } from "@/application/players-network-actor.server";
import { addReport, cleanText, notify } from "@/application/players-network-social.server";
import { TEAM_LIMITS, isAdmin, isTeamId, parseResult, parseTeamInput, publicTeam, type Team } from "@/application/players-network-teams";
import { allTeams, deleteTeam, getTeam, getTeams, listingsOfTeam, newId, saveTeam, setTeamsOf, teamsOf } from "@/application/players-network-teams.server";

export const dynamic = "force-dynamic";

/**
 * Team pages (players network sprint 5). GET ?mine=1: the teams I run. GET ?id=t-…: the team, with the admin's view
 * (invite link, players waiting, contact) when I am one of its admins. POST { action, id, … }: create, update,
 * result, unresult, join (invite code), leave, unadmin, invite (new code), rosterask, rosterok, rosterno, rosterout,
 * verifyask, delete, contact, report. Everything needs Google sign-in.
 */
const norm = (s: string) => s.toLowerCase().replace(/[\s.\-_'"()]/g, "");
const adminView = (t: Team, me: string) => ({
  ...publicTeam(t), contact: t.contact, invite: t.invite, pending: t.pending, verifyAsk: t.verifyAsk,
  adminList: t.admins.map((a, i) => ({ i, name: a.name, role: a.role, me: a.member === me })),
});

export async function GET(request: Request) {
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const { status, member } = await statusFor(request);
  if (!status.enabled || !member) return seekJson({ ok: true, signedIn: false, teams: [] });
  const url = new URL(request.url);
  try {
    if (url.searchParams.get("mine") === "1") {
      const teams = await getTeams(await teamsOf(member.id));
      return seekJson({ ok: true, signedIn: true, teams: [...teams.values()].filter(t => isAdmin(t, member.id) && t.status !== "removed").map(t => ({ id: t.id, name: t.name, type: t.type, verified: t.verified, status: t.status, pending: t.pending.length })) });
    }
    const id = url.searchParams.get("id");
    if (!isTeamId(id)) return seekJson({ ok: false, error: "id" }, 400);
    const t = await getTeam(id);
    if (!t || t.status === "removed") return seekJson({ ok: false, error: "gone" }, 404);
    return seekJson({ ok: true, signedIn: true, admin: isAdmin(t, member.id), team: isAdmin(t, member.id) ? adminView(t, member.id) : publicTeam(t) });
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return seekJson({ ok: false, error: "origin" }, 403);
  if (!seekStoreKind()) return seekJson({ ok: false, error: "store" }, 503);
  const raw = await request.text().catch(() => "");
  if (raw.length > 6000) return seekJson({ ok: false, error: "size" }, 413);
  let b: Record<string, unknown> = {};
  try { const o = JSON.parse(raw); if (o && typeof o === "object") b = o; } catch { /* not JSON */ }
  const now = Date.now();
  const { status, member } = await statusFor(request, process.env, now);
  if (!status.enabled) return seekJson({ ok: false, error: "off" }, 409);
  if (!member) return seekJson({ ok: false, error: "signin" }, 401);
  try {
    if (await bump("team", member.id, 60) > 30) return seekJson({ ok: false, error: "busy" }, 429);
    const role = cleanText(b.role, 30) || "ผู้ดูแลทีม";

    if (b.action === "create") {
      if (await isBanned(member.id)) return seekJson({ ok: false, error: "banned" }, 403);
      const parsed = parseTeamInput(b);
      if (!parsed.ok) return seekJson({ ok: false, error: parsed.error }, 400);
      const mine = await teamsOf(member.id);
      const made = [...(await getTeams(mine)).values()].filter(t => t.createdBy === member.id && t.status !== "removed");
      if (made.length >= TEAM_LIMITS.perMember) return seekJson({ ok: false, error: "limit" }, 409);
      if (await bump("teamnew", member.id, 86_400) > 5) return seekJson({ ok: false, error: "busy" }, 429);
      // The same name already here: show it first (most likely the team's page already exists; ask its admin for
      // the invite link). The person can still go on: two teams may share a name in different places.
      if (b.force !== true) {
        const same = (await allTeams()).filter(t => t.status === "active" && norm(t.name) === norm(parsed.input.name));
        if (same.length) return seekJson({ ok: false, error: "dupe", teams: same.slice(0, 5).map(t => ({ id: t.id, name: t.name, type: t.type, region: t.region, verified: t.verified })) }, 409);
      }
      const me = await actorOf(member);
      const t: Team = { id: newId("t"), ...parsed.input, admins: [{ member: member.id, name: cleanText(b.adminName, 40) || me.name, role, at: now }], invite: randomToken(9),
        roster: [], pending: [], results: [], verified: false, verifyAsk: null, status: "active", createdAt: now, updatedAt: now, createdBy: member.id };
      await saveTeam(t);
      await setTeamsOf(member.id, [t.id, ...mine]);
      await alertOwner("team", t.id, request.url);
      return seekJson({ ok: true, id: t.id });
    }

    const id = typeof b.id === "string" ? b.id : "";
    if (!isTeamId(id)) return seekJson({ ok: false, error: "id" }, 400);
    const t = await getTeam(id);
    if (!t || t.status === "removed") return seekJson({ ok: false, error: "gone" }, 404);
    const admin = isAdmin(t, member.id);
    const save = async (next: Team) => { await saveTeam({ ...next, updatedAt: now }); return seekJson({ ok: true, team: adminView({ ...next, updatedAt: now }, member.id) }); };

    // ---- Anyone signed in ----
    if (b.action === "join") {
      if (admin) return seekJson({ ok: true, already: true });
      if (typeof b.code !== "string" || b.code !== t.invite) return seekJson({ ok: false, error: "code" }, 403);
      if (t.admins.length >= TEAM_LIMITS.admins) return seekJson({ ok: false, error: "full" }, 409);
      if (await isBanned(member.id)) return seekJson({ ok: false, error: "banned" }, 403);
      const me = await actorOf(member);
      const next = { ...t, admins: [...t.admins, { member: member.id, name: cleanText(b.adminName, 40) || me.name, role, at: now }] };
      await setTeamsOf(member.id, [t.id, ...(await teamsOf(member.id)).filter(x => x !== t.id)]);
      for (const a of t.admins) await notify(a.member, { id: randomToken(6), at: now, kind: "admin", from: me.name, fromHandle: me.handle, link: `/o/${t.id}`, detail: t.name });
      return save(next);
    }
    if (b.action === "contact") {
      if (t.status !== "active") return seekJson({ ok: false, error: "gone" }, 404);
      if (!admin && await bump("teamlook", `${member.id}:${bangkokDay(now)}`, 86_400) > 60) return seekJson({ ok: false, error: "busy" }, 429);
      return seekJson({ ok: true, contact: t.contact });
    }
    if (b.action === "report") {
      await addReport({ at: now, by: member.id, post: t.id, reason: cleanText(b.reason, 200) || "ทีม" });
      await alertOwner("report", t.id, request.url);
      return seekJson({ ok: true });
    }
    if (b.action === "rosterask") {
      // A player asks to be listed in the team ("ฉันเล่นให้ทีมนี้"). Adults only, on every kind of team.
      const me = await actorOf(member);
      if (!me.handle) return seekJson({ ok: false, error: "profile" }, 403);
      if (MINOR_PRIVACY && (me.minor || me.age === null)) return seekJson({ ok: false, error: "minor" }, 403);
      if (t.roster.some(r => r.handle === me.handle) || t.pending.some(r => r.handle === me.handle)) return seekJson({ ok: true, already: true });
      if (t.pending.length >= 50 || t.roster.length >= TEAM_LIMITS.roster) return seekJson({ ok: false, error: "full" }, 409);
      await saveTeam({ ...t, pending: [...t.pending, { handle: me.handle, name: me.name, role: cleanText(b.role, 30) || "นักเตะ", at: now }] });
      for (const a of t.admins) await notify(a.member, { id: randomToken(6), at: now, kind: "roster", from: me.name, fromHandle: me.handle, link: `/o/${t.id}#manage`, detail: t.name });
      return seekJson({ ok: true, pending: true });
    }
    if (b.action === "rosterout" && !admin) {
      const me = await actorOf(member);
      if (!me.handle) return seekJson({ ok: false, error: "profile" }, 403);
      await saveTeam({ ...t, roster: t.roster.filter(r => r.handle !== me.handle), pending: t.pending.filter(r => r.handle !== me.handle), updatedAt: now });
      return seekJson({ ok: true });
    }

    // ---- Team admins only ----
    if (!admin) return seekJson({ ok: false, error: "admin" }, 403);
    if (b.action === "update") {
      const parsed = parseTeamInput(b);
      if (!parsed.ok) return seekJson({ ok: false, error: parsed.error }, 400);
      // Changing the name or kind of a verified team takes the tick off until the back office looks again.
      const changed = norm(parsed.input.name) !== norm(t.name) || parsed.input.type !== t.type;
      return save({ ...t, ...parsed.input, verified: t.verified && !changed });
    }
    if (b.action === "result") {
      const r = parseResult(b.result, newId("r"));
      if (!r) return seekJson({ ok: false, error: "result" }, 400);
      return save({ ...t, results: [r, ...t.results].sort((x, y) => y.date.localeCompare(x.date)).slice(0, TEAM_LIMITS.results) });
    }
    if (b.action === "unresult") return save({ ...t, results: t.results.filter(r => r.id !== b.result) });
    if (b.action === "invite") return save({ ...t, invite: randomToken(9) });
    if (b.action === "leave") {
      if (t.admins.length <= 1) return seekJson({ ok: false, error: "last" }, 409);
      await setTeamsOf(member.id, (await teamsOf(member.id)).filter(x => x !== t.id));
      await saveTeam({ ...t, admins: t.admins.filter(a => a.member !== member.id), updatedAt: now });
      return seekJson({ ok: true, left: true });
    }
    if (b.action === "unadmin") {
      const i = Number(b.index), a = t.admins[i];
      if (!a || a.member === member.id) return seekJson({ ok: false, error: "index" }, 400);
      await setTeamsOf(a.member, (await teamsOf(a.member)).filter(x => x !== t.id));
      return save({ ...t, admins: t.admins.filter((_, k) => k !== i) });
    }
    if (b.action === "rosterok" || b.action === "rosterno") {
      const h = typeof b.handle === "string" ? b.handle : "", p = t.pending.find(r => r.handle === h);
      if (!p) return seekJson({ ok: false, error: "gone" }, 404);
      const next = { ...t, pending: t.pending.filter(r => r.handle !== h), roster: b.action === "rosterok" ? [...t.roster, { ...p, at: now }].slice(0, TEAM_LIMITS.roster) : t.roster };
      if (b.action === "rosterok") {
        const owner = (await getProfile(h).catch(() => null))?.owner;
        if (owner) await notify(owner, { id: randomToken(6), at: now, kind: "roster-ok", from: t.name, fromHandle: null, link: `/o/${t.id}`, detail: t.name });
      }
      return save(next);
    }
    if (b.action === "rosterout") return save({ ...t, roster: t.roster.filter(r => r.handle !== b.handle) });
    if (b.action === "verifyask") {
      if (t.verified) return seekJson({ ok: true, already: true });
      const saved = await save({ ...t, verifyAsk: { at: now, note: cleanText(b.note, 300) } });
      await alertOwner("tick", t.id, request.url);
      return saved;
    }
    if (b.action === "delete") {
      await deleteTeam(t);
      return seekJson({ ok: true, deleted: true });
    }
    if (b.action === "listings") return seekJson({ ok: true, listings: await listingsOfTeam(t.id) });
    return seekJson({ ok: false, error: "action" }, 400);
  } catch { return seekJson({ ok: false, error: "store" }, 503); }
}
