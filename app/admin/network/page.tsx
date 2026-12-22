import { AdminNetworkView } from "../../admin-network";
import { networkConsole } from "@/application/players-network-admin.server";
import { sampleConsole } from "@/application/players-network-admin-sample";
import { NETWORK_TABS, type NetworkConsole } from "@/application/players-network-admin";
import { simEnabled } from "@/application/players-network-sim";

export const dynamic = "force-dynamic";

// Back office › Players network: what is waiting, how it grows, and every player, team, listing and post (22 Dec 2026).
// ?sample=1, dev site only: the same page filled with the made-up crowd, to look at (no button works).
export default async function AdminNetworkPage({ searchParams }: { searchParams: Promise<{ tab?: string; sample?: string }> }) {
  const q = await searchParams, canSample = simEnabled(), sample = canSample && q.sample === "1";
  let data: NetworkConsole | null = null;
  try { data = sample ? sampleConsole() : await networkConsole(); } catch { /* the page says it could not load */ }
  return <AdminNetworkView initial={data} tab={NETWORK_TABS.find(t => t.id === q.tab)?.id ?? "queue"} sample={sample} canSample={canSample} />;
}
