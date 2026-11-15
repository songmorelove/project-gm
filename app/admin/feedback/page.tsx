import { AdminFeedbackView } from "../../admin-feedback";
import { feedbackStoreKind, listFeedback, type FeedbackRow } from "@/application/feedback-store.server";

export const dynamic = "force-dynamic";

// Back office › Feedback (16 Nov 2026): what visitors sent with "แจ้งปัญหา / เสนอแนะ", newest first.
export default async function AdminFeedbackPage() {
  const store = feedbackStoreKind();
  let rows: FeedbackRow[] | null = null, error: string | null = null;
  if (store) { try { rows = await listFeedback(); } catch (e) { error = e instanceof Error ? e.message : "error"; } }
  return <AdminFeedbackView initial={rows} store={store} error={error} />;
}
