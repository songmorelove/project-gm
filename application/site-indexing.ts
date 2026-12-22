/**
 * Search engines and link previews (QC 18 Nov 2026, for the 1 Dec launch on projectgmdata.com).
 *
 * The owner decides on launch day whether Google may list the site (launch plan, 18 Nov). Until then nothing changes:
 * every page says noindex and robots.txt turns all crawlers away. One setting in Vercel, SITE_INDEXING=on, opens the
 * site to search engines on the live site only (never on the dev link): robots.txt lets them in except the back office
 * and the APIs, it points to /sitemap.xml, and pages drop "noindex" — while still saying noarchive / noai / noimageai.
 *
 * Either way AI crawlers stay blocked (owner, 4 Nov 2026: reserved work, no AI training), and the bots that draw a
 * link preview when someone shares a page on Facebook, Messenger, LINE, X, Telegram, WhatsApp, Discord or Slack are
 * let in: sharing is how the site will spread, and Meta says its preview bot follows robots.txt, so the old
 * "everyone: Disallow /" could leave shared links without a picture or title.
 */
type Env = Record<string, string | undefined>;

export const NO_INDEX = "noindex, nofollow, noarchive, noai, noimageai";
export const INDEX_OK = "index, follow, noarchive, noai, noimageai";

/** Search engines may list the site: only with SITE_INDEXING=on, and never on a preview (dev) deployment. */
export function indexingOn(env: Env): boolean {
  return env.SITE_INDEXING === "on" && env.VERCEL_ENV !== "preview";
}
export const robotsValue = (env: Env) => (indexingOn(env) ? INDEX_OK : NO_INDEX);

/** The address search engines should use: the live custom domain once Vercel has one, else this request's host. */
export function siteOrigin(env: Env, requestOrigin: string): string {
  return env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : requestOrigin;
}

export const AI_BOTS = ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai",
  "Google-Extended", "GoogleOther", "Applebot-Extended", "CCBot", "PerplexityBot", "Perplexity-User", "Bytespider",
  "meta-externalagent", "FacebookBot", "Amazonbot", "cohere-ai", "Diffbot", "YouBot", "DuckAssistBot", "MistralAI-User"];
export const PREVIEW_BOTS = ["facebookexternalhit", "Facebot", "Twitterbot", "TelegramBot", "WhatsApp", "Discordbot",
  "Slackbot-LinkExpanding", "Slackbot", "LinkedInBot", "Pinterestbot"];

/** Public pages listed in the sitemap (sections inside a page share its address). */
export const SITEMAP_PATHS = ["/people", "/find-team", "/home", "/champ7", "/asia", "/thailand", "/dream-team", "/coaches", "/transfers", "/tactics", "/matchday", "/about", "/privacy", "/terms"];

export function robotsTxt(env: Env, origin: string): string {
  const open = indexingOn(env);
  return [
    "# Project GM by WingZab. © 2026 WingZab. All rights reserved.",
    open ? "# Search engines may list these pages. No archiving, data mining or AI training of any page or data on this site."
      : "# No crawling, indexing, archiving, data mining or AI training of any page or data on this site.",
    "# Usage policy for AI systems: /llms.txt · text and data mining reservation: /.well-known/tdmrep.json",
    "",
    ...AI_BOTS.map(b => `User-agent: ${b}`), "Disallow: /", "",
    "# Link previews when a page is shared (title and picture only).",
    ...PREVIEW_BOTS.map(b => `User-agent: ${b}`), "Allow: /", "Disallow: /admin", "Disallow: /api/", "",
    "User-agent: *",
    ...(open ? ["Allow: /", "Disallow: /admin", "Disallow: /admin-access", "Disallow: /api/", "Disallow: /k/", "Disallow: /login", "Disallow: /demo-access", "", `Sitemap: ${origin}/sitemap.xml`]
      : ["Disallow: /"]),
    "",
  ].join("\n");
}

export function sitemapXml(origin: string, lastmod: string): string {
  const urls = SITEMAP_PATHS.map(p => `  <url><loc>${origin}${p}</loc><lastmod>${lastmod}</lastmod></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
