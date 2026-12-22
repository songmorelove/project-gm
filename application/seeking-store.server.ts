/**
 * Where "หาทีม" profiles are kept (application/seeking.ts): the same Upstash Redis as members, apart from the football
 * data and from the member records, one space per host environment (dev never mixes with live):
 *
 *   gm:seek:<space>:profiles      HASH  profile id → profile JSON
 *   gm:seek:<space>:owners        HASH  member id → profile id (one profile per Google account)
 *   gm:seek:<space>:banned        HASH  member id → when (the owner's ban: may not leave a profile)
 *   gm:seek:<space>:reports       LIST  report JSON, newest first, at most 2,000
 *   gm:seek:<space>:looks         LIST  "who saw whose contact details" JSON, newest first, at most 5,000 (for reports)
 *   gm:seek:<space>:limit:<k>     STRING counters with an expiry (saves a minute, contact views a day, reports a day)
 *
 * Only the site writes here (an agent never does: AGENTS.md rule 3).
 */
import { memberSpace } from "./membership";
import { parseProfile, type SeekProfile, type SeekReport } from "./seeking";
import { madeOnce, type Reader } from "./shared-reads.server";
import { storePipeline, usageReady, usageStore } from "./usage-store.server";
import { FEED_MAX, deletePost, forgetPerson, recentPosts } from "./players-network-social.server";
import { forgetPlayer, leaveAllTeams } from "./players-network-teams.server";
import { removePhoto } from "./players-network-photo.server";

type Env = Record<string, string | undefined>;
const key = (name: string, env: Env = process.env) => `gm:seek:${memberSpace(env)}:${name}`;
const MAX_REPORTS = 2000, MAX_LOOKS = 5000;

export const seekStoreKind = (env: Env = process.env): "store" | "memory" | null => usageStore(env) ? "store" : usageReady(env) ? "memory" : null;

export async function listProfiles(read: Reader = storePipeline): Promise<SeekProfile[]> {
  const [flat] = await read([["HGETALL", key("profiles")]]);
  return madeOnce(flat, () => {
    const list = (flat as string[] | null) ?? [], out: SeekProfile[] = [];
    for (let i = 1; i < list.length; i += 2) { const p = parseProfile(list[i]); if (p) out.push(p); }
    return out.sort((a, b) => b.updatedAt - a.updatedAt);
  });
}
export async function getProfile(id: string, read: Reader = storePipeline): Promise<SeekProfile | null> {
  const [json] = await read([["HGET", key("profiles"), id]]);
  return json ? parseProfile(json) : null;
}
/** The status of several profiles at once (one HMGET); a missing one is not in the answer. */
export async function profileStatuses(ids: string[], read: Reader = storePipeline): Promise<Map<string, SeekProfile["status"]>> {
  const out = new Map<string, SeekProfile["status"]>();
  if (!ids.length) return out;
  const [rows] = await read([["HMGET", key("profiles"), ...ids]]);
  (Array.isArray(rows) ? rows : []).forEach((r, i) => { const p = r ? parseProfile(r) : null; if (p) out.set(ids[i], p.status); });
  return out;
}
export async function profileOf(member: string, read: Reader = storePipeline): Promise<SeekProfile | null> {
  const [id] = await read([["HGET", key("owners"), member]]);
  return typeof id === "string" ? getProfile(id, read) : null;
}
export async function saveProfile(p: SeekProfile) {
  await storePipeline([["HSET", key("profiles"), p.id, JSON.stringify(p)], ["HSET", key("owners"), p.owner, p.id]]);
}
/** The profile and its owner link, gone (the person's own delete, their account deleted, or the owner's delete). */
export async function deleteProfile(p: Pick<SeekProfile, "id" | "owner">) {
  await removePhoto(p.id).catch(() => {}); // the photo file in Vercel Blob too (players-network-photo.server.ts)
  // The network profile's own parts go with it (application/players-network-store.server.ts, gm:net:<space>:extras).
  await storePipeline([["HDEL", key("profiles"), p.id], ["HDEL", key("owners"), p.owner], ["HDEL", `gm:net:${memberSpace()}:extras`, p.id], ["HDEL", `gm:net:${memberSpace()}:asks`, p.id]]);
  // Posts written as this profile go too, or the feed keeps a name that links to a missing page (found 21 Dec 2026).
  for (const post of (await recentPosts(FEED_MAX).catch(() => [])).filter(x => x.author.handle === p.id)) await deletePost(post.id);
  // …and so does what it left on other people's pages: comments, likes, views, team player lists, "สนใจ".
  await forgetPerson(p.owner, p.id);
  await forgetPlayer(p.owner, p.id);
}
export async function deleteProfileOf(member: string) {
  const p = await profileOf(member);
  if (p) await deleteProfile(p); else await forgetPerson(member, null); // someone with no profile still comments and likes
  // Whom the person followed in the players network goes with the account, and those profiles lose a follower.
  const [followed] = await storePipeline([["HGET", `gm:net:${memberSpace()}:following`, member]]);
  let handles: unknown = null; try { handles = typeof followed === "string" ? JSON.parse(followed) : null; } catch { /* unreadable: nothing to count */ }
  if (Array.isArray(handles) && handles.length) await storePipeline(handles.map(h => ["HINCRBY", `gm:net:${memberSpace()}:followers`, String(h), -1]));
  await storePipeline([["HDEL", `gm:net:${memberSpace()}:following`, member], ["HDEL", `gm:net:${memberSpace()}:notes`, member]]);
  // …and the posts they wrote (likes and comments on them go with each post).
  for (const post of (await recentPosts(FEED_MAX)).filter(x => x.owner === member)) await deletePost(post.id);
  // Team pages they ran stay for the other admins; a team left with none is hidden (players-network-teams.server.ts).
  await leaveAllTeams(member);
}
export async function isBanned(member: string): Promise<boolean> {
  const [v] = await storePipeline([["HGET", key("banned"), member]]);
  return v !== null && v !== undefined;
}
export async function setBanned(member: string, banned: boolean, now = Date.now()) {
  await storePipeline([banned ? ["HSET", key("banned"), member, String(now)] : ["HDEL", key("banned"), member]]);
}
/** Every banned account and when (back office). */
export async function listBanned(): Promise<Map<string, number>> {
  const [flat] = await storePipeline([["HGETALL", key("banned")]]);
  const list = (flat as string[] | null) ?? [], out = new Map<string, number>();
  for (let i = 0; i + 1 < list.length; i += 2) out.set(list[i], Number(list[i + 1]) || 0);
  return out;
}
export async function addReport(r: SeekReport) {
  await storePipeline([["LPUSH", key("reports"), JSON.stringify(r)], ["LTRIM", key("reports"), 0, MAX_REPORTS - 1]]);
}
export async function listReports(): Promise<SeekReport[]> {
  const [list] = await storePipeline([["LRANGE", key("reports"), 0, -1]]);
  const out: SeekReport[] = [];
  for (const s of (list as string[] | null) ?? []) { try { out.push(JSON.parse(s) as SeekReport); } catch { /* skip */ } }
  return out;
}
/** Drop every report about one profile (the owner looked and kept it). */
export async function clearReports(id: string) {
  const keep = (await listReports()).filter(r => r.id !== id);
  await storePipeline([["DEL", key("reports")], ...(keep.length ? [["LPUSH", key("reports"), ...keep.reverse().map(r => JSON.stringify(r))]] : [])]);
}
export async function logLook(look: { id: string; by: string; at: number }) {
  await storePipeline([["LPUSH", key("looks"), JSON.stringify(look)], ["LTRIM", key("looks"), 0, MAX_LOOKS - 1]]);
}
export async function countLooks(): Promise<Map<string, number>> {
  const [list] = await storePipeline([["LRANGE", key("looks"), 0, -1]]);
  const n = new Map<string, number>();
  for (const s of (list as string[] | null) ?? []) { try { const l = JSON.parse(s) as { id: string }; n.set(l.id, (n.get(l.id) ?? 0) + 1); } catch { /* skip */ } }
  return n;
}
/** Count one more of `kind` for `who` inside a window; returns the count after this one. */
export async function bump(kind: string, who: string, seconds: number): Promise<number> {
  const k = key(`limit:${kind}:${who}`);
  const [n] = await storePipeline([["INCR", k], ["EXPIRE", k, seconds]]);
  return Number(n) || 0;
}
