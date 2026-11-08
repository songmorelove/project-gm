/**
 * Where members are kept (application/membership.ts): the same Upstash Redis as Usage and personal links, or the
 * local in-memory stand-in on a laptop. One space per host environment, so the dev site's test members never mix
 * with a later live site:
 *
 *   gm:member:<space>:members   HASH  member id → member JSON (email, name, trial used, pass)
 *   gm:member:<space>:payments  LIST  payment JSON, newest first (pretend payments and owner grants), at most 5,000
 */
import { memberSpace, parseMember, type Member, type Payment } from "./membership";
import { storePipeline, usageStore, usageReady } from "./usage-store.server";

type Env = Record<string, string | undefined>;
const MAX_PAYMENTS = 5000;
const key = (name: string, env: Env = process.env) => `gm:member:${memberSpace(env)}:${name}`;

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
