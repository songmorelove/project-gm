import type { Metadata } from "next";
import { NetworkShell } from "../network-shell";
import { NotesPage } from "../network-notes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "แจ้งเตือน · Project GM", robots: { index: false } };

// แจ้งเตือน (players network sprint 4): app/network-notes.tsx.
export default function NotificationsPage() {
  return <NetworkShell><NotesPage /></NetworkShell>;
}
