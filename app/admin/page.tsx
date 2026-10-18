import { AdminOverview } from "../admin-views";
import { loadPipelineSummary } from "@/application/data-status.server";
import { loadAdminDatabase, loadAdminUpdates } from "@/application/admin-data.server";

export const dynamic = "force-dynamic";

export default function AdminHome() {
  return <AdminOverview summary={loadPipelineSummary()} updates={loadAdminUpdates()} db={loadAdminDatabase()} />;
}
