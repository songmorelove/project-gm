/**
 * Wrong back-office passwords (public launch, 23 Nov 2026): once the site is known, people will try to guess the
 * password. ADMIN_TRIES wrong tries from one connection lock it out of the sign-in for ADMIN_WINDOW_SECONDS. The
 * connection is kept only as a one-way code made with the password itself (it cannot be turned back into an address)
 * and only for those 15 minutes after a wrong try. Without a store nothing is counted (the sign-in works as before).
 */
import { adminToken } from "./admin-gate";
import { storePipeline, usageReady } from "./usage-store.server";

export const ADMIN_TRIES = 5, ADMIN_WINDOW_SECONDS = 15 * 60;

/** The connection's address as Vercel passes it (x-real-ip, else the first x-forwarded-for). */
export function clientAddress(headers: Headers | null | undefined): string {
  const real = headers?.get("x-real-ip")?.trim(), fwd = headers?.get("x-forwarded-for")?.split(",")[0]?.trim();
  return real || fwd || "unknown";
}
const failKey = async (address: string, password: string) => `gm:admin:fail:${(await adminToken(`fail:${password}:${address}`)).slice(0, 32)}`;

/** True when this connection already used up its wrong tries. A store that can't be read never locks anyone out. */
export async function adminLocked(address: string, password: string): Promise<boolean> {
  if (!usageReady()) return false;
  try { const [n] = await storePipeline([["GET", await failKey(address, password)]]); return Number(n) >= ADMIN_TRIES; } catch { return false; }
}
export async function noteWrongPassword(address: string, password: string) {
  if (!usageReady()) return;
  try {
    const k = await failKey(address, password);
    const [n] = await storePipeline([["INCR", k]]);
    if (Number(n) === 1) await storePipeline([["EXPIRE", k, ADMIN_WINDOW_SECONDS]]);
  } catch { /* not counted */ }
}
export async function clearWrongPasswords(address: string, password: string) {
  if (!usageReady()) return;
  try { await storePipeline([["DEL", await failKey(address, password)]]); } catch { /* expires by itself */ }
}
