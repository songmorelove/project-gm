import { robotsTxt, siteOrigin } from "@/application/site-indexing";

export const dynamic = "force-dynamic";

// robots.txt (application/site-indexing.ts): closed to search engines until the owner sets SITE_INDEXING=on in Vercel.
export function GET(request: Request) {
  const body = robotsTxt(process.env, siteOrigin(process.env, new URL(request.url).origin));
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
