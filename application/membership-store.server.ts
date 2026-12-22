/**
 * Where members are kept (application/membership.ts): the same Upstash Redis as Usage and personal links, or the
 * local in-memory stand-in on a laptop. One space per host environment, so the dev site's test members never mix
 * with a later live site:
 *
 *   gm:member:<space>:members   HASH  member id → member JSON (email, name, trial used, pass)
 *   gm:member:<space>:payments  LIST  payment JSON, newest first (pretend payments and owner grants), at most 5,000
 *   gm:member:<space>:data:<id> STRING what the person keeps (application/member-data.ts: dream teams, club, schools)
 *   gm:member:<space>:rate:<id> STRING changes this minute (60 s expiry)
 */
import { emptyData, parseData, type MemberData } from "./member-data";
import { memberSpace, parseMember, type Member, type Payment } from "./membership";
import { storePipeline, usageStore, usageReady } from "./usage-store.server";

type Env = Record<string, string | undefined>;
const MAX_PAYMENTS = 5000;
const key = (name: string, env: Env = process.env) => `gm:member:${memberSpace(env)}:${name}`;

/** Email alerts keep their marks beside the account (players-network-mail.server.ts), so deleting it clears them too. */
export const mailKey = key;

/** "store" (Upstash connected), "memory" (laptop) or null (on a host without a store: membership stays open). */
export function memberStoreKind(env: Env = process.env): "store" | "memory" | null {
  return usageStore(env) ? "store" : usageReady(env) ? "memory" : null;
}

export async function getMember(id: string): Promise<Member | null> {
  const [json] = await storePipeline([["HGET", key("members"), id]]);
  return parseMember(json);
}

export async function saveMember(member: Member) {
  await storePipeline([["HSET", key("members"), member.id, JSON.stringify(member)]]);
}

export async function savePayment(member: Member, payment: Payment) {
  await storePipeline([
    ["HSET", key("members"), member.id, JSON.stringify(member)],
    ["LPUSH", key("payments"), JSON.stringify(payment)],
    ["LTRIM", key("payments"), 0, MAX_PAYMENTS - 1],
  ]);
}

export async function listMembers(): Promise<Member[]> {
  const [flat] = await storePipeline([["HGETALL", key("members")]]);
  const list = (flat as string[] | null) ?? [], out: Member[] = [];
  for (let i = 1; i < list.length; i += 2) { const m = parseMember(list[i]); if (m) out.push(m); }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

export async function listPayments(memberId?: string): Promise<Payment[]> {
  const [list] = await storePipeline([["LRANGE", key("payments"), 0, -1]]);
  const out: Payment[] = [];
  for (const s of (list as string[] | null) ?? []) {
    try { const p = JSON.parse(s) as Payment; if (!memberId || p.member === memberId) out.push(p); } catch { /* skip a damaged line */ }
  }
  return out;
}

// ---- What a signed-in person keeps (free mode) ----

export async function getData(id: string): Promise<MemberData> {
  const [json] = await storePipeline([["GET", key(`data:${id}`)]]);
  return json ? parseData(json) : emptyData();
}
/** What several people keep, in one round trip (Back office › Members). */
export async function getDataMany(ids: readonly string[]): Promise<MemberData[]> {
  if (!ids.length) return [];
  const list = await storePipeline(ids.map(id => ["GET", key(`data:${id}`)]));
  return list.map(json => json ? parseData(json) : emptyData());
}
export async function saveData(id: string, data: MemberData) {
  await storePipeline([["SET", key(`data:${id}`), JSON.stringify(data)]]);
}
/** Changes this minute for one person (counted before the change); the caller refuses above its limit. */
export async function countChange(id: string): Promise<number> {
  const [n] = await storePipeline([["INCR", key(`rate:${id}`)], ["EXPIRE", key(`rate:${id}`), 60]]);
  return Number(n) || 0;
}
/** The account and everything kept on it, gone (the person's own request, or the owner's on their behalf). */
export async function deleteMember(id: string) {
  await storePipeline([["HDEL", key("members"), id], ["DEL", key(`data:${id}`)], ["DEL", key(`rate:${id}`)],
    ["HDEL", key("mailoff"), id], ["HDEL", key("mailheld"), id], ["DEL", key(`mailgap:${id}`)]]);
}
