import { AdminMembersView } from "../../admin-members";
import { membersReport, type MembersReport } from "@/application/member-report.server";

export const dynamic = "force-dynamic";

// Back office › Members (9 Nov 2026, membership phase 1 on the dev site): who signed up, trials, passes, payments.
export default async function AdminMembersPage() {
  let report: MembersReport | null = null, error: string | null = null;
  try { report = await membersReport(); } catch (e) { error = e instanceof Error ? e.message : "error"; }
  return <AdminMembersView initial={report} error={error} />;
}
