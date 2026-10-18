import { redirect } from "next/navigation";

// The 90-day plan moved to the back office (owner only).
export default function PlanMoved() { redirect("/admin/plan"); }
