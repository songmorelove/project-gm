/**
 * Back-office gate. The admin pages (/admin/*) are for the owner only: data checks, the database inventory,
 * update history and the 90-day plan. The owner sets ADMIN_PASSWORD in the host himself (never committed);
 * signing in on /admin-access sets an HttpOnly cookie with a SHA-256 token derived from it (not the password).
 * On the host, a missing ADMIN_PASSWORD keeps the admin pages locked. Local development without it stays open.
 */
export const ADMIN_COOKIE = "gm_admin";
export const ADMIN_ACCESS_PATH = "/admin-access";
export const ADMIN_HOME = "/admin";

export async function adminToken(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`project-gm-admin:v1:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/** How long the back-office sign-in lasts: 12 hours, or 90 days when "remember this device" is ticked (5 Dec 2026).
 * Changing ADMIN_PASSWORD on the host signs every device out at once (the cookie is derived from it). */
export const ADMIN_SESSION_SHORT = 60 * 60 * 12;
export const ADMIN_SESSION_REMEMBER = 60 * 60 * 24 * 90;
export function adminSessionSeconds(remember: string): number {
  return remember === "1" ? ADMIN_SESSION_REMEMBER : ADMIN_SESSION_SHORT;
}

export function isAdminPath(path: string): boolean {
  return path === ADMIN_HOME || path.startsWith(ADMIN_HOME + "/") || path.startsWith("/api/admin/");
}

/** After signing in, only admin paths are allowed as the next page (no open redirects). */
export function safeAdminNext(value: string | null | undefined): string {
  return value && isAdminPath(value.split(/[?#]/)[0]) && !value.startsWith("//") ? value : ADMIN_HOME;
}

export type AdminGate = "open" | "locked" | "required";
/** open = local development without a password; locked = hosted without a password; required = sign-in needed. */
export function adminGateMode(env: Record<string, string | undefined> = process.env): AdminGate {
  if (env.ADMIN_PASSWORD) return "required";
  return env.VERCEL ? "locked" : "open";
}
