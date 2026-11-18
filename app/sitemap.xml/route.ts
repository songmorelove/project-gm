import { indexingOn, siteOrigin, sitemapXml } from "@/application/site-indexing";

export const dynamic = "force-dynamic";

// The page list for search engines, only once the owner opens the site to them (SITE_INDEXING=on); not found before.
export function GET(request: Request) {
  if (!indexingOn(process.env)) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  const body = sitemapXml(siteOrigin(process.env, new URL(request.url).origin), new Date().toISOString().slice(0, 10));
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
