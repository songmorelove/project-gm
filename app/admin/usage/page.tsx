import { AdminUsageView } from "../../admin-usage";
import { countsUsage } from "@/application/usage";
import { storeMeter, usageReady, type StoreMeter } from "@/application/usage-store.server";
import { usagePage, type UsagePageData } from "@/application/usage-summary.server";

export const dynamic = "force-dynamic";

// Back office › Usage: who (anonymous) used the site, which pages, what they pressed. Public launch (23 Nov 2026): the
// numbers come from day summaries and the visitor list from the newest events, so the page stays small at any traffic.
export default async function AdminUsagePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const want = Number((await searchParams).days);
  const range = [1, 7, 14, 30, 90].includes(want) ? want : 14;
  if (!usageReady()) return <AdminUsageView live={countsUsage(process.env)} connected={false} range={range} data={null} meter={null} error={null} />;
  const now = Date.now();
  let data: UsagePageData | null = null, error: string | null = null, meter: StoreMeter | null = null;
  try { data = await usagePage(range, now); } catch (e) { error = e instanceof Error ? e.message : "error"; }
  try { meter = await storeMeter(now); } catch { /* the card says it is unknown */ }
  return <AdminUsageView live={countsUsage(process.env)} connected range={range} data={data} meter={meter} error={error} />;
}
