"use client";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Database, ShieldCheck, History, ExternalLink, LogOut, Users, Link2, BadgeCheck, MessageSquareText, Network, Trophy } from "lucide-react";
import { LocaleProvider, LanguageSwitch, useI18n } from "./i18n";
import "./admin.css";

// Back-office frame (owner only): a slim sidebar and one working area. Separate from the club pages users see.
const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/network", label: "Players network", icon: Network }, // the main product (20 Dec 2026), so first
  { href: "/admin/usage", label: "Usage", icon: Users },
  { href: "/admin/feedback", label: "Feedback", icon: MessageSquareText },
  { href: "/admin/members", label: "Members", icon: BadgeCheck },
  { href: "/admin/links", label: "Personal links", icon: Link2 },
  { href: "/admin/league", label: "Thai league data", icon: Trophy }, // the old overview (22 Dec 2026)
  { href: "/admin/database", label: "Database", icon: Database },
  { href: "/admin/data", label: "Data checks", icon: ShieldCheck },
  { href: "/admin/updates", label: "Update history", icon: History },
  // The 90-day plan (from the job-application days) is off the menu since the free launch (23 Nov 2026); /admin/plan still opens it.
] as const;

export function AdminShell({ signOut, children }: { signOut: boolean; children: React.ReactNode }) {
  return <LocaleProvider><AdminFrame signOut={signOut}>{children}</AdminFrame></LocaleProvider>;
}

function AdminFrame({ signOut, children }: { signOut: boolean; children: React.ReactNode }) {
  const path = usePathname() ?? "/admin";
  const { t } = useI18n();
  return <div className="adm">
    <aside className="adm-side">
      <a className="adm-brand" href="/admin"><span className="adm-mark" aria-hidden>GM</span><span><strong>Project GM</strong><small>{t("Back office")}</small></span></a>
      <nav aria-label={t("Back office")}>{NAV.map(({ href, label, icon: Icon }) =>
        <a key={href} href={href} aria-current={path === href ? "page" : undefined}><Icon size={18} aria-hidden /><span>{t(label)}</span></a>)}
      </nav>
      <div className="adm-side-foot">
        <LanguageSwitch />
        <a className="adm-out" href="/home"><ExternalLink size={16} aria-hidden /><span>{t("Open the site")}</span></a>
        {signOut && <form method="post" action="/api/admin-access"><input type="hidden" name="intent" value="signout" />
          <button type="submit" className="adm-out"><LogOut size={16} aria-hidden /><span>{t("Sign out of back office")}</span></button></form>}
      </div>
    </aside>
    <main className="adm-main" id="adm-main">{children}</main>
  </div>;
}

export function AdminHeader({ title, note, children }: { title: string; note?: string | null; children?: React.ReactNode }) {
  const { t } = useI18n();
  return <header className="adm-head"><div><p className="adm-kicker">{t("Back office")}</p><h1>{t(title)}</h1>{note && <p className="adm-note">{note}</p>}</div>{children}</header>;
}
