import type { Metadata } from "next";
import { NetworkShell } from "../network-shell";
import { MeEditor } from "../me-editor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "โปรไฟล์ของฉัน · Project GM", robots: { index: false } };

// The signed-in person's own profile, edited card by card (players network sprint 2): app/me-editor.tsx.
export default function MePage() {
  return <NetworkShell><MeEditor /></NetworkShell>;
}
