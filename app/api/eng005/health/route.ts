import { NextResponse } from "next/server";

import {
  checkSupabaseHealth,
  SupabaseHealthHttpError,
} from "../../../../validation/eng005/web/supabase-health";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.PROJECT_GM_ENVIRONMENT !== "validation") {
    return NextResponse.json({ ok: false, error: "not_available" }, { status: 404 });
  }

  try {
    const result = await checkSupabaseHealth();
    return NextResponse.json({
      ok: true,
      environment: "validation",
      databaseLatencyMs: result.databaseLatencyMs,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        environment: "validation",
        error: "database_unavailable",
        upstreamStatus:
          error instanceof SupabaseHealthHttpError
            ? error.upstreamStatus
            : undefined,
      },
      { status: 503 },
    );
  }
}
