import { redirect } from "next/navigation";

// Data status moved to the back office (owner only).
export default function DataStatusMoved() { redirect("/admin/data"); }
