import { createHash } from "node:crypto";

/**
 * Request limits kept in the server's memory (28 Nov 2026, owner: "ถ้ามีคนอยากแกล้งเรา"). Each running copy of the server
 * counts on its own, which is enough to stop one script sending far more than a page does, without a store call per
 * request. Vercel's firewall rule (120 requests a minute per connection on /api/ and the share pictures) sits in front.
 */
const windows = new Map<string, { start: number; count: number }>();
const MAX_KEYS = 5000;

/** A short hash of the client's address (never the address itself), for counting. */
export function connectionKey(headers: Headers | null | undefined): string | null {
  const real = headers?.get("x-real-ip")?.trim(), fwd = headers?.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = real || fwd;
  return address ? createHash("sha256").update(`project-gm-connection:${address}`).digest("hex").slice(0, 24) : null;
}

/** True when this connection already made `limit` requests of this kind within `windowMs`. Unknown connections pass. */
export function overLimit(kind: string, connection: string | null, limit: number, windowMs: number, now = Date.now()): boolean {
  if (!connection) return false;
  const k = `${kind}:${connection}`;
  let w = windows.get(k);
  if (!w || now - w.start >= windowMs) {
    if (!w && windows.size >= MAX_KEYS) for (const [key, v] of windows) if (now - v.start >= windowMs) windows.delete(key);
    if (!w && windows.size >= MAX_KEYS) windows.delete(windows.keys().next().value as string);
    w = { start: now, count: 0 };
    windows.set(k, w);
  }
  w.count += 1;
  return w.count > limit;
}
