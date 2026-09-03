type HealthResult = {
  databaseLatencyMs: number;
};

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
  const startedAt = performance.now();
  const response = await fetch(
    `${url}/rest/v1/eng005_validation_runs?select=id&limit=1`,
    {
      cache: "no-store",
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error(`Supabase health query failed with HTTP ${response.status}`);
  }

  await response.json();
  return { databaseLatencyMs: Number((performance.now() - startedAt).toFixed(2)) };
}
