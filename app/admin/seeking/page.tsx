import { AdminSeekingView } from "../../admin-seeking";
import { seekingReport, type SeekingReport } from "@/application/seeking-report.server";

export const dynamic = "force-dynamic";

// Back office › Players seeking a team (16 Dec 2026): every "หาทีม" profile, its flags and reports, to clear later.
export default async function AdminSeekingPage() {
  let report: SeekingReport | null = null, error: string | null = null;
  try { report = await seekingReport(); } catch (e) { error = e instanceof Error ? e.message : "error"; }
  return <AdminSeekingView initial={report} error={error} />;
}
