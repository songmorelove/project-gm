/**
 * Where personal links are kept (application/personal-links.ts): the same Upstash Redis as Usage, or the local
 * in-memory stand-in when none is connected and the code is not on Vercel.
 *
 *   gm:links          HASH  link id → link JSON (name, note, token hash, created, revoked)
 *   gm:links:hash     HASH  SHA-256 hash of the token → link id (the token itself is never stored)
 *   gm:links:opens    HASH  link id → times opened
 *   gm:links:last     HASH  link id → last opened (ms)
 *   gm:links:fail:<k> value failed lookups from one client in the last 10 minutes (k = hash of the address)
 */
import { sameText } from "./demo-gate";
import { LINK_COOKIE, LINK_FAIL_LIMIT, LINK_FAIL_WINDOW, clientKey, hashToken, isLinkId, isToken, linkRows, newLinkId, newToken, parseLink, readCookie, type LinkRow, type PersonalLink } from "./personal-links";
import { labelVisitorsIfUnnamed, storePipeline, usageStore, usageReady } from "./usage-store.server";
import type { UsageEvent } from "./usage";

const LINKS = "gm:links", BY_HASH = "gm:links:hash", OPENS = "gm:links:opens", LAST = "gm:links:last";
const failKey = (client: string) => `gm:links:fail:${client}`;
const pairs = (flat: unknown) => { const list = (flat as string[] | null) ?? [], out: Record<string, string> = {}; for (let i = 0; i + 1 < list.length; i += 2) out[list[i]] = list[i + 1]; return out; };

/** "store" (Upstash connected), "memory" (local trial) or null (on Vercel without a store: links are off). */
export function linkStoreKind(env: Record<string, string | undefined> = process.env): "store" | "memory" | null {
  return usageStore(env) ? "store" : usageReady(env) ? "memory" : null;
}

export async function listLinks(): Promise<LinkRow[]> {
  const [all, opens, last] = await storePipeline([["HGETALL", LINKS], ["HGETALL", OPENS], ["HGETALL", LAST]]);
  const links = Object.values(pairs(all)).map(parseLink).filter((l): l is PersonalLink => l !== null);
  return linkRows(links, pairs(opens), pairs(last));
}

/** Makes a link; the token is returned to the caller once and only its hash is kept. */
export async function createLink(name: string, note: string, now = Date.now()): Promise<{ token: string; link: LinkRow }> {
  const token = newToken(), id = newLinkId(), hash = await hashToken(token);
  const link: PersonalLink = { id, name, note, hash, createdAt: now, revokedAt: null };
  await storePipeline([["HSET", LINKS, id, JSON.stringify(link)], ["HSET", BY_HASH, hash, id]]);
  return { token, link: linkRows([link], {}, {})[0] };
}

async function readLink(id: string): Promise<PersonalLink | null> {
  if (!isLinkId(id)) return null;
  const [json] = await storePipeline([["HGET", LINKS, id]]);
  return parseLink(json);
}

export type OpenResult = { ok: true; link: PersonalLink } | { ok: false; reason: "limit" | "unknown" | "revoked" };

/**
 * Opening /k/<token>: too many failed lookups from one client (20 in 10 minutes) fail without looking; an unknown or
 * revoked link counts as a failure. A good link records the time and the count.
 */
export async function openLink(token: string, address: string, now = Date.now()): Promise<OpenResult> {
  const client = await clientKey(address);
  const hash = isToken(token) ? await hashToken(token) : null;
  const [failures, id] = await storePipeline(hash ? [["GET", failKey(client)], ["HGET", BY_HASH, hash]] : [["GET", failKey(client)]]);
  const fail = async (reason: "limit" | "unknown" | "revoked"): Promise<OpenResult> => {
    await storePipeline([["SET", failKey(client), "0", "EX", LINK_FAIL_WINDOW, "NX"], ["INCR", failKey(client)]]);
    return { ok: false, reason };
  };
  if ((Number(failures) || 0) >= LINK_FAIL_LIMIT) return fail("limit");
  const link = hash && typeof id === "string" ? await readLink(id) : null;
  // Constant-time compare of the stored hash with the hash of what was given.
  if (!link || !hash || !sameText(link.hash, hash)) return fail("unknown");
  if (link.revokedAt) return fail("revoked");
  await storePipeline([["HINCRBY", OPENS, link.id, 1], ["HSET", LAST, link.id, now]]);
  return { ok: true, link };
}

/** The name to give a visitor who came in through this link (null when it was revoked or deleted). */
export async function activeLinkName(id: string): Promise<string | null> {
  const link = await readLink(id);
  return link && !link.revokedAt ? link.name : null;
}

/**
 * /api/track: names the visitors of these events after the link in the gm_link cookie, unless they already have a
 * label (the owner's own names win). Only batches that open a page look it up. Never throws.
 */
export async function labelFromLinkCookie(cookieHeader: string | null, events: readonly UsageEvent[]) {
  const id = readCookie(cookieHeader, LINK_COOKIE);
  if (!isLinkId(id) || !events.some(e => e.type === "view")) return;
  try {
    const name = await activeLinkName(id);
    if (name) await labelVisitorsIfUnnamed([...new Set(events.map(e => e.v))], name);
  } catch { /* the visit is already saved */ }
}

export async function setRevoked(id: string, revoked: boolean, now = Date.now()): Promise<boolean> {
  const link = await readLink(id);
  if (!link) return false;
  await storePipeline([["HSET", LINKS, id, JSON.stringify({ ...link, revokedAt: revoked ? now : null })]]);
  return true;
}

/** Removes the link and its counters; the Usage label it gave stays (history is not deleted). */
export async function deleteLink(id: string): Promise<boolean> {
  const link = await readLink(id);
  if (!link) return false;
  await storePipeline([["HDEL", LINKS, id], ["HDEL", BY_HASH, link.hash], ["HDEL", OPENS, id], ["HDEL", LAST, id]]);
  return true;
}
