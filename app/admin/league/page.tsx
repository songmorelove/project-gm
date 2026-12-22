import { AdminOverview } from "../../admin-views";
import { loadPipelineSummary } from "@/application/data-status.server";
import { loadAdminDatabase, loadAdminUpdates } from "@/application/admin-data.server";

export const dynamic = "force-dynamic";

// Back office › Thai league data: the overview until 22 Dec 2026, when the players network took its place at /admin.
export default function AdminLeague() {
  return <AdminOverview summary={loadPipelineSummary()} updates={loadAdminUpdates()} db={loadAdminDatabase()} />;
}
