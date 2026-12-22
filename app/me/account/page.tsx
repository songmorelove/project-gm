import type { Metadata } from "next";
import { NetworkShell } from "../../network-shell";
import { NetworkAccount } from "../../network-account";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "บัญชีของฉัน · Project GM", robots: { index: false } };

// The account inside the players network: sign out, delete the account (app/network-account.tsx).
export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return <NetworkShell><NetworkAccount signin={one(q.signin)} next={one(q.next)} /></NetworkShell>;
}
