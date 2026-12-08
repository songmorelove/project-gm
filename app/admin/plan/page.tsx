import { PlanView } from "../../plan-view";
import { loadPipelineSummary } from "@/application/data-status.server";

export const dynamic = "force-dynamic";

// WingZab's 90-day proposal (moved here from the public menu).
export default function AdminPlanPage() {
  return <div className="adm-page adm-embed"><PlanView summary={loadPipelineSummary()} /></div>;
}
