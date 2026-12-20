import { AdminNetworkView } from "../../admin-network";
import { networkAdminReport, type NetworkAdminReport } from "@/application/players-network-admin.server";

export const dynamic = "force-dynamic";

// Back office › Players network (20 Dec 2026, sprint 5): team pages and their blue tick, and every report.
export default async function AdminNetworkPage() {
  let report: NetworkAdminReport | null = null, error: string | null = null;
  try { report = await networkAdminReport(); } catch (e) { error = e instanceof Error ? e.message : "error"; }
  return <AdminNetworkView initial={report} error={error} />;
}
