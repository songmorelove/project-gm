import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { generateMetadata as profileMetadata } from "../p/[handle]/page";
import { NetworkShell } from "../network-shell";
import { SeekingRoute } from "../seeking-page";

export const dynamic = "force-dynamic";

/** One profile here previews like the same profile at /p/<handle>. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const p = (await searchParams).p;
  return typeof p === "string" ? profileMetadata({ params: Promise.resolve({ handle: p }) }) : {};
}

// หาทีม / นักเตะหาทีม (16 Dec 2026): app/seeking-page.tsx. Since 20 Dec 2026 inside the players network's
// LinkedIn-style chrome; the list itself moved to หานักเตะ (/people, owner: "ให้อิงตาม LinkedIn ครับ จะมีหางานกับหาคน").
// One profile (?p=, the contact details after sign-in) stays here, so links already shared keep working.
// The หาทีม styles are written for the data pages' shell (.gm-product-shell .gm-content): the wrapper keeps them.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await searchParams).p) redirect("/people?open=1");
  return <NetworkShell footballData><div className="gm-product-shell nf-legacy"><div className="gm-content"><SeekingRoute /></div></div></NetworkShell>;
}
