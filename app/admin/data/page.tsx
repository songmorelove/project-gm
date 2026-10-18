import { DataStatusView } from "../../data-status-view";
import { loadDataStatus } from "@/application/data-status.server";

export const dynamic = "force-dynamic";

// Official sources, freshness and automated checks (moved here from the public menu).
export default function AdminDataPage() {
  return <div className="adm-page adm-embed"><DataStatusView status={loadDataStatus()} /></div>;
}
