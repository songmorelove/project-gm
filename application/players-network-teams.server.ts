/**
 * Where team pages, listings, "สนใจ" and parents' contact approvals live (players network sprint 5). Same Upstash as
 * the rest, only the site writes (AGENTS.md rule 3), every list capped:
 *
 *   gm:net:<space>:teams      HASH  team id (t-…) → Team JSON
 *   gm:net:<space>:teamsof    HASH  member id → JSON list of team ids they admin (at most 3 made, 10 in all)
 *   gm:net:<space>:listings   HASH  listing id (j-…) → Listing JSON
 *   gm:net:<space>:joblist    LIST  listing ids, newest first, at most 500
 *   gm:net:<space>:interest   HASH  listing id → JSON list of Interest (at most 300)
 *   gm:net:<space>:myinterest HASH  member id → JSON list of listing ids they pressed "สนใจ" on (at most 100)
 *   gm:net:<space>:asks       HASH  profile handle (a player under 18) → JSON list of contact requests (at most 100)
 *
 * Rules (who may do what) are in players-network-teams.ts; this file only reads and writes.
 */
import { memberSpace } from "./membership";
import type { Reader } from "./shared-reads.server";
import { storePipeline } from "./usage-store.server";
import type { Interest, Listing, Team } from "./players-network-teams";

type Env = Record<string, string | undefined>;
const key = (name: string, env: Env = process.env) => `gm:net:${memberSpace(env)}:${name}`;
const parse = <T>(json: unknown): T | null => { try { return typeof json === "string" ? JSON.parse(json) as T : null; } catch { return null; } };
const list = <T>(json: unknown): T[] => { const v = parse<T[]>(json); return Array.isArray(v) ? v : []; };

/** A short lowercase id: t-xxxxxxxx (teams), j-xxxxxxxx (listings). */
export function newId(prefix: "t" | "j" | "a" | "r") {
  const b = new Uint8Array(8); crypto.getRandomValues(b);
  return `${prefix}-${Array.from(b, x => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("")}`;
}

// ---- Teams ----
export async function getTeam(id: string, env: Env = process.env, read: Reader = storePipeline): Promise<Team | null> {
  const [json] = await read([["HGET", key("teams", env), id]], env);
  return parse<Team>(json);
}
export async function getTeams(ids: string[], env: Env = process.env, read: Reader = storePipeline): Promise<Map<string, Team>> {
  const out = new Map<string, Team>();
  const uniq = [...new Set(ids)];
  if (!uniq.length) return out;
  const [rows] = await read([["HMGET", key("teams", env), ...uniq]], env);
  uniq.forEach((id, i) => { const t = parse<Team>((rows as unknown[] | null)?.[i]); if (t) out.set(id, t); });
  return out;
}
export async function allTeams(env: Env = process.env, read: Reader = storePipeline): Promise<Team[]> {
  const [rows] = await read([["HGETALL", key("teams", env)]], env);
  const out: Team[] = [];
  if (Array.isArray(rows)) for (let i = 1; i < rows.length; i += 2) { const t = parse<Team>(rows[i]); if (t) out.push(t); }
  else if (rows && typeof rows === "object") for (const v of Object.values(rows)) { const t = parse<Team>(v); if (t) out.push(t); }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}
export async function saveTeam(t: Team, env: Env = process.env) {
  await storePipeline([["HSET", key("teams", env), t.id, JSON.stringify(t)]], env);
}
export async function teamsOf(member: string, env: Env = process.env): Promise<string[]> {
  const [json] = await storePipeline([["HGET", key("teamsof", env), member]], env);
  return list<string>(json);
}
export async function setTeamsOf(member: string, ids: string[], env: Env = process.env) {
  await storePipeline([ids.length ? ["HSET", key("teamsof", env), member, JSON.stringify(ids.slice(0, 10))] : ["HDEL", key("teamsof", env), member]], env);
}
/** Delete a team with its listings and their interest lists, and take it off every admin's list. */
export async function deleteTeam(t: Team, env: Env = process.env) {
  const ls = (await listingsOfTeam(t.id, env)).map(l => l.id);
  for (const a of t.admins) await setTeamsOf(a.member, (await teamsOf(a.member, env)).filter(x => x !== t.id), env);
  const cmds: (string | number)[][] = [["HDEL", key("teams", env), t.id]];
  for (const id of ls) cmds.push(["HDEL", key("listings", env), id], ["LREM", key("joblist", env), 0, id], ["HDEL", key("interest", env), id]);
  await storePipeline(cmds, env);
}

// ---- Listings ----
export async function getListing(id: string, env: Env = process.env, read: Reader = storePipeline): Promise<Listing | null> {
  const [json] = await read([["HGET", key("listings", env), id]], env);
  return parse<Listing>(json);
}
export async function saveListing(l: Listing, isNew: boolean, env: Env = process.env) {
  const cmds: (string | number)[][] = [["HSET", key("listings", env), l.id, JSON.stringify(l)]];
  if (isNew) cmds.push(["LPUSH", key("joblist", env), l.id], ["LTRIM", key("joblist", env), 0, 499]);
  await storePipeline(cmds, env);
}
export async function deleteListing(id: string, env: Env = process.env) {
  await storePipeline([["HDEL", key("listings", env), id], ["LREM", key("joblist", env), 0, id], ["HDEL", key("interest", env), id]], env);
}
export async function recentListings(limit = 200, env: Env = process.env, read: Reader = storePipeline): Promise<Listing[]> {
  const [ids] = await read([["LRANGE", key("joblist", env), 0, limit - 1]], env);
  const idList = Array.isArray(ids) ? ids.map(String) : [];
  if (!idList.length) return [];
  const [rows] = await read([["HMGET", key("listings", env), ...idList]], env);
  return (Array.isArray(rows) ? rows : []).map(r => parse<Listing>(r)).filter((l): l is Listing => !!l);
}
export async function listingsOfTeam(team: string, env: Env = process.env): Promise<Listing[]> {
  return (await recentListings(500, env)).filter(l => l.team === team);
}

// ---- "สนใจ" ----
export async function interestOf(listing: string, env: Env = process.env): Promise<Interest[]> {
  const [json] = await storePipeline([["HGET", key("interest", env), listing]], env);
  return list<Interest>(json);
}
export async function interestLists(ids: string[], env: Env = process.env, read: Reader = storePipeline): Promise<Map<string, Interest[]>> {
  const out = new Map<string, Interest[]>();
  if (!ids.length) return out;
  const [rows] = await read([["HMGET", key("interest", env), ...ids]], env);
  ids.forEach((id, i) => out.set(id, list<Interest>((rows as unknown[] | null)?.[i])));
  return out;
}
export async function interestCounts(ids: string[], env: Env = process.env, read: Reader = storePipeline): Promise<Map<string, number>> {
  return new Map([...await interestLists(ids, env, read)].map(([id, l]) => [id, l.length]));
}
export async function setInterest(listing: string, i: Interest, on: boolean, env: Env = process.env): Promise<{ list: Interest[]; changed: boolean; full?: boolean }> {
  const [json, mine] = await storePipeline([["HGET", key("interest", env), listing], ["HGET", key("myinterest", env), i.member]], env);
  const now = list<Interest>(json), my = list<string>(mine);
  const has = now.some(x => x.member === i.member);
  if (has === on) return { list: now, changed: false };
  if (on && now.length >= 300) return { list: now, changed: false, full: true };
  const next = on ? [i, ...now] : now.filter(x => x.member !== i.member);
  const nextMine = on ? [listing, ...my.filter(x => x !== listing)].slice(0, 100) : my.filter(x => x !== listing);
  await storePipeline([["HSET", key("interest", env), listing, JSON.stringify(next)], ["HSET", key("myinterest", env), i.member, JSON.stringify(nextMine)]], env);
  return { list: next, changed: true };
}
export async function myInterest(member: string, env: Env = process.env): Promise<string[]> {
  const [json] = await storePipeline([["HGET", key("myinterest", env), member]], env);
  return list<string>(json);
}

// ---- A parent's approval before anyone sees a child's contact details ----
export type Ask = { id: string; by: string; name: string; handle: string | null; team: string | null; teamName: string | null; note: string; at: number; status: "pending" | "approved" | "declined"; decidedAt?: number };
export async function asksOf(handle: string, env: Env = process.env): Promise<Ask[]> {
  const [json] = await storePipeline([["HGET", key("asks", env), handle]], env);
  return list<Ask>(json);
}
export async function saveAsks(handle: string, asks: Ask[], env: Env = process.env) {
  await storePipeline([["HSET", key("asks", env), handle, JSON.stringify(asks.slice(0, 100))]], env);
}
export async function deleteAsks(handle: string, env: Env = process.env) {
  await storePipeline([["HDEL", key("asks", env), handle]], env);
}

/** A deleted profile leaves every team's player list and every listing's "สนใจ" list (QC 22 Dec 2026). */
export async function forgetPlayer(member: string, handle: string, env: Env = process.env) {
  for (const t of await allTeams(env)) {
    const roster = t.roster.filter(r => r.handle !== handle), pending = t.pending.filter(r => r.handle !== handle);
    if (roster.length !== t.roster.length || pending.length !== t.pending.length) await saveTeam({ ...t, roster, pending }, env);
  }
  for (const id of await myInterest(member, env)) await setInterest(id, { member } as Interest, false, env);
  await storePipeline([["HDEL", key("myinterest", env), member]], env);
}

/** A member's account is deleted: off every team they admin; a team left with no admin is hidden for the back office. */
export async function leaveAllTeams(member: string, env: Env = process.env) {
  const ids = await teamsOf(member, env);
  const teams = await getTeams(ids, env);
  for (const t of teams.values()) {
    const admins = t.admins.filter(a => a.member !== member);
    await saveTeam({ ...t, admins, status: admins.length ? t.status : "hidden", updatedAt: Date.now() }, env);
  }
  await storePipeline([["HDEL", key("teamsof", env), member], ["HDEL", key("myinterest", env), member]], env);
}
