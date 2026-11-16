/**
 * Private demo gate (hosted site). The owner sets DEMO_PASSWORD in the host; a visitor who enters it on
 * /demo-access gets an HttpOnly cookie holding a SHA-256 token derived from it (never the password itself).
 * Changing DEMO_PASSWORD signs everyone out. Works in every browser, including in-app browsers.
 */
export const DEMO_COOKIE = "gm_demo";
export const DEMO_ACCESS_PATH = "/demo-access";

export async function demoToken(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`project-gm-demo:v1:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Only same-site paths may be used after signing in (no open redirects). */
export function safeNext(value: string | null | undefined): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/home";
}

/**
 * The dev link opens without the password (owner, 16 Nov 2026: "ยกเลิกใส่รหัสที่ dev"): only the Vercel preview built
 * from the `dev` branch. The live site (production) and previews of any other branch keep the password; every response
 * still says noindex, and the back office keeps its own password.
 */
export function openDevLink(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "dev";
}

/**
 * The demo password is off on every host since 16 Nov 2026 (owner: "ลบรหัสออกให้หมดเลยครับที่ต้องมีใส่ … ยกเว้นหน้า admin"):
 * the site opens without it, still noindex; the back office keeps its own password. Setting DEMO_GATE=on on the host
 * (with DEMO_PASSWORD) brings the password back without a code change.
 */
export function demoGateOn(env: Record<string, string | undefined>): boolean {
  return env.DEMO_GATE === "on";
}
