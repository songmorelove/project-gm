import { AdminFeedbackView } from "../../admin-feedback";
import { currentSpace, feedbackSpaces, feedbackStoreKind, listFeedback, type FeedbackRow } from "@/application/feedback-store.server";

export const dynamic = "force-dynamic";

// Back office › Feedback (16 Nov 2026): what visitors sent with "แจ้งปัญหา / เสนอแนะ", newest first — on the live site,
// or on the dev link (?space=preview), which has no back office of its own.
export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const store = feedbackStoreKind(), spaces = feedbackSpaces();
  const asked = (await searchParams).space;
  const space = typeof asked === "string" && spaces.includes(asked) ? asked : currentSpace();
  let rows: FeedbackRow[] | null = null, error: string | null = null;
  if (store) { try { rows = await listFeedback(space); } catch (e) { error = e instanceof Error ? e.message : "error"; } }
  return <AdminFeedbackView initial={rows} store={store} error={error} space={space} spaces={spaces} />;
}
