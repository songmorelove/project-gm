import { AdminOverview, type NetworkLine } from "../admin-views";
import { networkConsole } from "@/application/players-network-admin.server";
import { loadPipelineSummary } from "@/application/data-status.server";
import { loadAdminDatabase, loadAdminUpdates } from "@/application/admin-data.server";

export const dynamic = "force-dynamic";

/** The players network in one line; null when its store cannot be read (the rest of the page still shows). */
async function networkLine(): Promise<NetworkLine | null> {
  try { const c = await networkConsole(); return { waiting: c.queue.length, growth: c.growth.filter(g => ["players", "teams", "listings"].includes(g.id)) }; } catch { return null; }
}

export default async function AdminHome() {
  return <AdminOverview network={await networkLine()} summary={loadPipelineSummary()} updates={loadAdminUpdates()} db={loadAdminDatabase()} />;
}
