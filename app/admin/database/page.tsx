import { AdminDatabaseView } from "../../admin-views";
import { loadAdminDatabase } from "@/application/admin-data.server";

export const dynamic = "force-dynamic";

export default function AdminDatabasePage() {
  return <AdminDatabaseView db={loadAdminDatabase()} />;
}
