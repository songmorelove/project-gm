// Shared bits of the "หาทีม" routes (app/api/seeking/*).
import { NextResponse } from "next/server";

export const seekJson = (body: unknown, status = 200, cache = "no-store, private") =>
  NextResponse.json(body, { status, headers: { "Cache-Control": cache } });
/** Bangkok's calendar day (ages are counted on it). */
export const bangkokDay = (now = Date.now()) => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
