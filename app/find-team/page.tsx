import type { Metadata } from "next";
import { networkMeta } from "@/application/players-network-picture";
import { NetworkShell } from "../network-shell";
import { FindTeamRoute } from "../seeking-page";

export const dynamic = "force-dynamic";
const TITLE = "ฝากโปรไฟล์นักเตะหาทีม ฟรี · Project GM";
export const metadata: Metadata = { ...networkMeta("/find-team", TITLE), title: TITLE };

// หาทีม / นักเตะหาทีม (16 Dec 2026): app/seeking-page.tsx. Since 20 Dec 2026 inside the players network's
// LinkedIn-style chrome (owner: "อันนี้เว็บเดิมเอาออกได้เลยครับ" about the old red Project GM bar on this page).
// The หาทีม styles are written for the data pages' shell (.gm-product-shell .gm-content): the wrapper keeps them.
export default function Page() {
  return <NetworkShell footballData><div className="gm-product-shell nf-legacy"><div className="gm-content"><FindTeamRoute /></div></div></NetworkShell>;
}
