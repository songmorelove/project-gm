/**
 * Signing in from inside Facebook, LINE and the like (review before promotion, 21 Dec 2026). Google refuses its sign-in
 * inside another app's built-in browser ("disallowed_useragent"), and a link in a football group opens in exactly that
 * browser. So the sign-in route sends those visitors to /open-browser, which moves them to Chrome or Safari and carries
 * on from there. Pure functions only.
 */
export type InApp = "line" | "facebook" | "instagram" | "messenger" | "tiktok" | "other";

/** Which app's built-in browser this is, or null for an ordinary browser. */
export function inAppBrowser(userAgent: string | null | undefined): InApp | null {
  const ua = userAgent ?? "";
  if (/\bLine\/\d/i.test(ua)) return "line";
  if (/\bInstagram\b/i.test(ua)) return "instagram";
  if (/MessengerForiOS|FBAN\/Messenger|FB_IAB\/(MESSENGER|Orca)/i.test(ua)) return "messenger";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return "facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
  // Any other Android app that shows pages in the system's WebView says "; wv)".
  if (/;\s*wv\)/.test(ua)) return "other";
  return null;
}
export const IN_APP_NAME: Record<InApp, string> = { line: "LINE", facebook: "Facebook", instagram: "Instagram", messenger: "Messenger", tiktok: "TikTok", other: "แอปนี้" };
export const phoneOs = (userAgent: string | null | undefined): "android" | "ios" | "other" =>
  /Android/i.test(userAgent ?? "") ? "android" : /iPhone|iPad|iPod/i.test(userAgent ?? "") ? "ios" : "other";

export const OPEN_BROWSER_PATH = "/open-browser";
export const openBrowserPath = (next: string) => `${OPEN_BROWSER_PATH}?next=${encodeURIComponent(next)}`;

/**
 * A link that leaves the app for the phone's own browser. LINE has its own switch for it; Android opens Chrome by an
 * intent (without Chrome it stays on this page, where the steps are written out); iPhones open Safari by its own
 * scheme (newer iOS). None is certain in every version, so the page also shows the steps and a copy button.
 */
export function externalHref(host: string, next: string, app: InApp, os: "android" | "ios" | "other"): string {
  const path = openBrowserPath(next), url = `https://${host}${path}`;
  if (app === "line") return `${url}&openExternalBrowser=1`;
  if (os === "android") return `intent://${host}${path}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  if (os === "ios") return `x-safari-${url}`;
  return url;
}
