import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Published official data (data/public), read-only. Only the pipeline's own file names are served.
export const dynamic = "force-dynamic";
const ALLOWED = /^(index|thaileague-\d{1,6}(-lineups)?|people-\d{2})\.json$/;

export async function GET(request: NextRequest) {
  const file = request.nextUrl.searchParams.get("file") ?? "";
  if (!ALLOWED.test(file)) return NextResponse.json({ ok: false }, { status: 404 });
  try {
    const text = await readFile(join(process.cwd(), "data", "public", file), "utf8");
    return new NextResponse(text, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-cache" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
}
