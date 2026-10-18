import { AdminUpdatesView } from "../../admin-views";
import { loadAdminUpdates } from "@/application/admin-data.server";

export const dynamic = "force-dynamic";

export default function AdminUpdatesPage() {
  return <AdminUpdatesView updates={loadAdminUpdates()} />;
}
