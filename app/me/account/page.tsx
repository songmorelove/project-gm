import type { Metadata } from "next";
import { NetworkShell } from "../../network-shell";
import { NetworkAccount } from "../../network-account";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "บัญชีของฉัน · Project GM", robots: { index: false } };

// The account inside the players network: sign out, delete the account (app/network-account.tsx).
export default function AccountPage() {
  return <NetworkShell><NetworkAccount /></NetworkShell>;
}
