type HealthResult = {
  databaseLatencyMs: number;
};

export class SupabaseHealthHttpError extends Error {
  constructor(readonly upstreamStatus: number) {
    super(`Supabase health query failed with HTTP ${upstreamStatus}`);
  }
}

function requiredEnvironment(name: "SUPABASE_URL" | "SUPABASE_SECRET_KEY") {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required for the ENG-005 validation route`);
  }
  return value;
}

export async function checkSupabaseHealth(): Promise<HealthResult> {
  const url = requiredEnvironment("SUPABASE_URL");
  const secretKey = requiredEnvironment("SUPABASE_SECRET_KEY");
  const headers: Record<string, string> = { apikey: secretKey };
  if (!secretKey.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${secretKey}`;
  }
  const startedAt = performance.now();
  const response = await fetch(
    `${url}/rest/v1/eng005_validation_runs?select=id&limit=1`,
    {
      cache: "no-store",
      headers,
    },
  );

  if (!response.ok) {
    throw new SupabaseHealthHttpError(response.status);
  }

  await response.json();
  return { databaseLatencyMs: Number((performance.now() - startedAt).toFixed(2)) };
}
