import { AdminLinksView } from "../../admin-links";
import { linkStoreKind, listLinks } from "@/application/personal-links-store.server";
import type { LinkRow } from "@/application/personal-links";

export const dynamic = "force-dynamic";

// Back office › Personal links (5 Nov 2026): one sign-in link per person instead of the shared password.
export default async function AdminLinksPage() {
  const kind = linkStoreKind();
  let links: LinkRow[] = [], error: string | null = null;
  if (kind) { try { links = await listLinks(); } catch (e) { error = e instanceof Error ? e.message : "error"; } }
  return <AdminLinksView kind={kind} initial={links} error={error} />;
}
