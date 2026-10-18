import { AdminShell } from "../admin-shell";
import { adminGateMode } from "@/application/admin-gate";

export const dynamic = "force-dynamic";
export const metadata = { title: "Project GM · Back office", robots: { index: false, follow: false } };

// Owner-only back office. proxy.ts guards every /admin path with ADMIN_PASSWORD before this renders.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell signOut={adminGateMode(process.env) === "required"}>{children}</AdminShell>;
}
