import { NextResponse } from "next/server";
import { isMemberId, randomToken } from "@/application/membership";
import { networkConsole } from "@/application/players-network-admin.server";
import { removePhoto } from "@/application/players-network-photo.server";
import { clearReportsOf, commentsOf, deletePost, getPost, notify, removeComment } from "@/application/players-network-social.server";
import { isListingId, isTeamId, type Listing } from "@/application/players-network-teams";
import { deleteListing, deleteTeam, getListing, getTeam, saveListing, saveTeam } from "@/application/players-network-teams.server";
import { isSeekId } from "@/application/seeking";
import { clearReports, deleteProfile, getProfile, profileOf, saveProfile, seekStoreKind, setBanned } from "@/application/seeking-store.server";

export const dynamic = "force-dynamic";

// Back office › Players network (proxy.ts requires the admin sign-in for /api/admin/*). { kind, id, action, comment? }:
//   player   hide · show · ban · unban · delete · keep · removephoto
//   team     verify · unverify · noask · hide · show · delete · keep
//   listing  hide (off the site; the team cannot reopen it) · show · delete · keep
//   post     delete · ban (delete it and ban who wrote it) · keep; with `comment` it is about that comment
//   member   unban (an account with no profile on the list)
// Acting on something reported also closes its reports; "keep" closes them and changes nothing else.
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!seekStoreKind()) return json({ ok: false, error: "store" }, 503);
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof b?.id === "string" ? b.id : "", action = typeof b?.action === "string" ? b.action : "";
  const comment = typeof b?.comment === "string" && b.comment ? b.comment : null;
  try {
    const status = b?.kind === "player" ? await onPlayer(id, action) : b?.kind === "team" ? await onTeam(id, action) : b?.kind === "listing" ? await onListing(id, action)
      : b?.kind === "post" ? await onPost(id, action, comment) : b?.kind === "member" ? await onMember(id, action) : 400;
    return status === 200 ? json({ ok: true, data: await networkConsole() }) : json({ ok: false }, status);
  } catch { return json({ ok: false, error: "store" }, 503); }
}

/** Reports on a profile sit in two lists: the profile's own, and those on its "เปิดหาทีม" post. */
async function closePlayerReports(id: string, gone = false) { await clearReports(id); await clearReportsOf(`seek-${id}`, gone ? "all" : "self"); }

async function ban(member: string) {
  const now = Date.now();
  await setBanned(member, true, now);
  const p = await profileOf(member);
  if (p) { await saveProfile({ ...p, status: "removed", updatedAt: now }); await closePlayerReports(p.id); }
}

async function onPlayer(id: string, action: string): Promise<number> {
  if (!isSeekId(id)) return 400;
  if (action === "keep") { await closePlayerReports(id); return 200; } // also for a profile deleted since
  const p = await getProfile(id);
  if (!p) return 404;
  const updatedAt = Date.now();
  if (action === "hide") { await saveProfile({ ...p, status: "hidden", updatedAt }); await closePlayerReports(id); }
  else if (action === "show") await saveProfile({ ...p, status: "active", updatedAt });
  else if (action === "ban") await ban(p.owner);
  else if (action === "unban") { await setBanned(p.owner, false); await saveProfile({ ...p, status: "hidden", updatedAt }); }
  else if (action === "delete") { await deleteProfile(p); await closePlayerReports(id, true); }
  else if (action === "removephoto") await removePhoto(id);
  else return 400;
  return 200;
}

async function onTeam(id: string, action: string): Promise<number> {
  if (!isTeamId(id)) return 400;
  if (action === "keep") { await clearReportsOf(id); return 200; }
  const t = await getTeam(id);
  if (!t) return 404;
  const updatedAt = Date.now();
  if (action === "verify") {
    await saveTeam({ ...t, verified: true, verifyAsk: null, updatedAt });
    for (const a of t.admins) await notify(a.member, { id: randomToken(6), at: updatedAt, kind: "verified", from: t.name, fromHandle: null, link: `/o/${t.id}`, detail: "ประกาศทุกแบบของทีมขึ้นในหน้าหางานได้แล้ว" });
  } else if (action === "unverify") await saveTeam({ ...t, verified: false, updatedAt });
  else if (action === "noask") {
    await saveTeam({ ...t, verifyAsk: null, updatedAt });
    if (t.verifyAsk) for (const a of t.admins) await notify(a.member, { id: randomToken(6), at: updatedAt, kind: "verify-no", from: t.name, fromHandle: null, link: `/o/${t.id}#manage`, detail: "หลักฐานยังไม่พอ ส่งคำขอใหม่พร้อมหลักฐานเพิ่มได้ที่หน้าทีม" });
  }
  else if (action === "hide") { await saveTeam({ ...t, status: "hidden", updatedAt }); await clearReportsOf(id); }
  else if (action === "show") await saveTeam({ ...t, status: "active", updatedAt });
  else if (action === "delete") { await deleteTeam(t); await clearReportsOf(id); }
  else return 400;
  return 200;
}

async function onListing(id: string, action: string): Promise<number> {
  if (!isListingId(id)) return 400;
  if (action === "keep") { await clearReportsOf(id); return 200; }
  const l = await getListing(id);
  if (!l) return 404;
  const to = (status: Listing["status"]) => saveListing({ ...l, status, updatedAt: Date.now() }, false);
  if (action === "hide") { await to("removed"); await clearReportsOf(id); }
  else if (action === "show") await to("open");
  else if (action === "delete") { await deleteListing(id); await clearReportsOf(id); }
  else return 400;
  return 200;
}

async function onPost(id: string, action: string, comment: string | null): Promise<number> {
  const written = /^n[A-Za-z0-9_-]{6,30}$/.test(id), auto = id.startsWith("seek-") && isSeekId(id.slice(5));
  if (!written && !(auto && comment)) return 400; // the automatic post is the profile itself: act on the player
  if (action === "keep") { await clearReportsOf(id, comment ? { comment } : "self"); return 200; }
  if (action !== "delete" && action !== "ban") return 400;
  const writer = comment ? (await commentsOf(id)).find(c => c.id === comment)?.owner : (await getPost(id))?.owner;
  if (!writer) return 404;
  if (comment) await removeComment(id, comment, null); else await deletePost(id);
  await clearReportsOf(id, comment ? { comment } : "all");
  if (action === "ban") await ban(writer);
  return 200;
}

async function onMember(id: string, action: string): Promise<number> {
  if (!isMemberId(id) || action !== "unban") return 400;
  await setBanned(id, false);
  return 200;
}
