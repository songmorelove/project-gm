import { NextRequest, NextResponse } from "next/server";
import { readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

// Published official data (data/public), read-only. Only the pipeline's own file names are served.
export const dynamic = "force-dynamic";
// Hosted functions cap a response near 4.5 MB; a full season of line-ups is larger, so files are sent
// gzip-compressed (about 10x smaller) when the browser accepts it. Compressed copies are kept per file version.
const gzipCache = new Map<string, { mtime: number; body: Buffer }>();
const ALLOWED = /^(index|transfers|coaches|thaileague-\d{1,6}(-lineups)?|people-\d{2}|champ7-[a-z0-9-]{3,40}|asia-[a-z0-9-]{3,40}|thailand)\.json$/;

export async function GET(request: NextRequest) {
  const file = request.nextUrl.searchParams.get("file") ?? "";
  if (!ALLOWED.test(file)) return NextResponse.json({ ok: false }, { status: 404 });
  try {
    const path = join(process.cwd(), "data", "public", file);
    const headers: Record<string, string> = { "content-type": "application/json; charset=utf-8", "cache-control": "no-cache", vary: "accept-encoding" };
    if (/\bgzip\b/.test(request.headers.get("accept-encoding") ?? "")) {
      const mtime = (await stat(path)).mtimeMs;
      let cached = gzipCache.get(file);
      if (!cached || cached.mtime !== mtime) { cached = { mtime, body: gzipSync(await readFile(path)) }; gzipCache.set(file, cached); }
      return new NextResponse(new Uint8Array(cached.body), { headers: { ...headers, "content-encoding": "gzip" } });
    }
    return new NextResponse(await readFile(path, "utf8"), { headers });
  } catch {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
}
