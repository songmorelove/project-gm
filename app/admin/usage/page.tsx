import { AdminUsageView } from "../../admin-usage";
import { bangkokDay, summarizeUsage, type UsageSummary } from "@/application/usage";
import { loadUsage, usageReady } from "@/application/usage-store.server";
import { countsUsage } from "@/application/usage";

export const dynamic = "force-dynamic";

async function read(range: number, now: number): Promise<{ summary: UsageSummary | null; error: string | null }> {
  const days = Array.from({ length: range }, (_, i) => bangkokDay(now - i * 86400000));
  try { const { events, labels } = await loadUsage(days); return { summary: summarizeUsage(events, labels, days), error: null }; }
  catch (e) { return { summary: null, error: e instanceof Error ? e.message : "error" }; }
}

// Back office › Usage: who (anonymous) used the site, which pages, what they pressed.
export default async function AdminUsagePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const want = Number((await searchParams).days);
  const range = [1, 7, 14, 30, 90].includes(want) ? want : 14;
  if (!usageReady()) return <AdminUsageView live={countsUsage(process.env)} connected={false} range={range} summary={null} error={null} />;
  const { summary, error } = await read(range, new Date().getTime());
  return <AdminUsageView live={countsUsage(process.env)} connected range={range} summary={summary} error={error} />;
}
