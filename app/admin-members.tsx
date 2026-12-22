"use client";
// Back office › Members (owner, 9 Nov 2026): membership phase 1 on the dev site. The setup on this host, every member
// with their trial and pass, and the payments (pretend ones and the owner's free grants). The owner can give a pass,
// end one, or give a trial back. Free launch (MEMBERSHIP=free, 23 Nov 2026): who signed up and what they keep, and
// deleting an account (someone asked by email, or one that misuses the site).
import { useState } from "react";
import { BadgeCheck, Timer, UserPlus, Wallet, CircleOff, Check, X, Activity, Shirt, Trash2, UserRound } from "lucide-react";
import { AdminHeader } from "./admin-shell";
import { useI18n } from "./i18n";
import type { MembersReport, MemberRow } from "@/application/member-report.server";

const STATE_LABEL: Record<string, string> = { member: "Pass active", trial: "In trial", expired: "Trial used", guest: "—", vip: "Full access" };

export function AdminMembersView({ initial, error }: { initial: MembersReport | null; error: string | null }) {
  const { t, locale } = useI18n();
  const [report, setReport] = useState(initial);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(error);
  const when = (ms: number | null) => ms ? new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms) : "—";
  const act = async (id: string, action: string, plan?: string) => {
    setBusy(true); setProblem(null);
    const r = await fetch("/api/admin/members", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action, plan }) }).catch(() => null);
    const data = r ? await r.json().catch(() => null) as { ok?: boolean; report?: MembersReport } | null : null;
    setBusy(false);
    if (!data?.ok || !data.report) { setProblem(t("Couldn't save. Try again in a moment.")); return; }
    setReport(data.report);
  };

  const free = report?.mode !== "paid";
  const head = <AdminHeader title="Members" note={free ? t("Free plan: signing in with Google is optional and only keeps a person's dream teams, favourite club and followed schools on their account.") : t("Membership phase 1: Google sign-in, a free trial of the members-only views, test payments. Only where MEMBERSHIP=on is set on the host.")} />;
  if (!report) return <div className="adm-page">{head}<section className="adm-card"><p role="alert">{problem ?? t("Couldn't load.")}</p></section></div>;
  if (free) return <FreeMembers report={report} head={head} busy={busy} problem={problem} when={when} act={act} />;
  const s = report.setup, rows = report.members;
  const count = (state: string) => rows.filter(r => r.state === state).length;
  const revenue = report.payments.filter(p => p.kind === "mock").reduce((a, p) => a + p.amount, 0);
  const yes = (ok: boolean, label: string) => <li data-ok={ok ? "" : undefined}>{ok ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}{t(label)}</li>;

  return <div className="adm-page adm-members">{head}
    <section className="adm-card"><h2>{t("Setup on this host")}</h2>
      <ul className="adm-m-setup">
        {yes(s.enabled, "Membership switched on (MEMBERSHIP=on)")}
        {yes(s.store !== null, s.store === "memory" ? "Members kept in this laptop's memory (lost on restart)" : "Members kept in the usage store")}
        {yes(s.google, "Google sign-in keys (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET)")}
        {yes(s.sessions, "Key to sign sessions")}
        <li>{t("Space for this host's members: {s}", { s: s.space })}</li>
        <li>{t("Free trial: {m} min", { m: Math.round(s.trialSeconds / 60) })} · {s.mockPayments ? t("test payments (no money)") : t("payments off")}</li>
      </ul>
    </section>
    <div className="adm-m-kpis">
      <Kpi icon={<UserPlus size={16} />} label={t("Members")} value={rows.length} />
      <Kpi icon={<Timer size={16} />} label={t("In trial")} value={count("trial")} />
      <Kpi icon={<CircleOff size={16} />} label={t("Trial used, no pass")} value={count("expired")} />
      <Kpi icon={<BadgeCheck size={16} />} label={t("Pass active")} value={count("member")} />
      <Kpi icon={<Wallet size={16} />} label={t("Test payments (baht)")} value={revenue} />
    </div>
    {problem && <p role="alert" className="adm-k-problem">{problem}</p>}
    <section className="adm-card"><h2>{t("Members")}</h2>
      {rows.length === 0 ? <p className="adm-foot">{t("No one has signed up yet.")}</p> :
        <div className="adm-scroll"><table className="adm-table adm-m-table"><thead><tr>
          <th>{t("Email")}</th><th>{t("Signed up")}</th><th>{t("Status")}</th><th>{t("Trial used")}</th><th>{t("Pass until")}</th><th>{t("Paid")}</th><th>{t("Last seen")}</th><th />
        </tr></thead><tbody>{rows.map((m: MemberRow) => <tr key={m.id}>
          <td><b>{m.email}</b><small>{m.name}{m.provider === "local" ? " · " + t("laptop test") : ""}</small></td>
          <td>{when(m.createdAt)}</td>
          <td><span className="adm-m-state" data-state={m.state}>{t(STATE_LABEL[m.state] ?? m.state)}</span></td>
          <td>{t("{u} of {l} min", { u: Math.floor(m.trialUsedMs / 60000), l: Math.round(s.trialSeconds / 60) })}</td>
          <td>{when(m.paidUntil)}</td>
          <td>{m.paid} ฿{m.payments ? ` · ${m.payments}×` : ""}</td>
          <td>{when(m.lastSeen)}</td>
          <td className="adm-m-actions">
            <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => void act(m.id, "grant", "7d")}>{t("+7 days")}</button>
            <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => void act(m.id, "grant", "30d")}>{t("+30 days")}</button>
            {m.paidUntil && <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => void act(m.id, "end")}>{t("End pass")}</button>}
            {m.trialUsedMs > 0 && <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => void act(m.id, "reset-trial")}>{t("Give the trial back")}</button>}
          </td>
        </tr>)}</tbody></table></div>}
    </section>
    <section className="adm-card"><h2>{t("Payments")}</h2>
      {report.payments.length === 0 ? <p className="adm-foot">{t("No payments yet.")}</p> :
        <ul className="adm-m-pay">{report.payments.slice(0, 50).map(p => <li key={p.id}>
          <span>{when(p.at)}</span><b>{p.email}</b><span>{t("{d} days", { d: p.plan === "7d" ? 7 : 30 })}</span>
          <span>{p.kind === "mock" ? t("test payment {a} baht", { a: p.amount }) : t("given by the owner")}</span><span>{t("until {d}", { d: when(p.until) })}</span>
        </li>)}</ul>}
    </section>
  </div>;
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return <div className="adm-card adm-m-kpi"><span aria-hidden>{icon}</span><small>{label}</small><b>{value.toLocaleString("en")}</b></div>;
}

/** Free plan (MEMBERSHIP=free): who signed up, when they last used the site, what they keep; delete an account. */
function FreeMembers({ report, head, busy, problem, when, act }: { report: MembersReport; head: React.ReactNode; busy: boolean; problem: string | null; when: (ms: number | null) => string; act: (id: string, action: string) => Promise<void> }) {
  const { t } = useI18n();
  const [confirm, setConfirm] = useState<string | null>(null);
  const s = report.setup, c = report.counts, rows = report.members;
  const yes = (ok: boolean, label: string) => <li data-ok={ok ? "" : undefined}>{ok ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}{t(label)}</li>;
  return <div className="adm-page adm-members">{head}
    <section className="adm-card"><h2>{t("Setup on this host")}</h2>
      <ul className="adm-m-setup">
        {yes(report.mode === "free", "Sign-in switched on (MEMBERSHIP=free)")}
        {yes(s.store !== null, s.store === "memory" ? "Members kept in this laptop's memory (lost on restart)" : "Members kept in the usage store")}
        {yes(s.google, "Google sign-in keys (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET)")}
        {yes(s.sessions, "Key to sign sessions")}
        <li>{t("Space for this host's members: {s}", { s: s.space })}</li>
      </ul>
    </section>
    <div className="adm-m-kpis">
      <Kpi icon={<UserPlus size={16} />} label={t("Members")} value={c.all} />
      <Kpi icon={<BadgeCheck size={16} />} label={t("New in the last 7 days")} value={c.newThisWeek} />
      <Kpi icon={<Activity size={16} />} label={t("Used the site in the last 7 days")} value={c.activeThisWeek} />
      <Kpi icon={<UserRound size={16} />} label={t("Left a player profile")} value={c.withProfile} />
      <Kpi icon={<Shirt size={16} />} label={t("Saved a dream team")} value={c.withTeams} />
    </div>
    {problem && <p role="alert" className="adm-k-problem">{problem}</p>}
    <section className="adm-card"><h2>{t("Members")} {report.shown < rows.length && <small>{t("what they keep is shown for the newest {n}", { n: report.shown })}</small>}</h2>
      {rows.length === 0 ? <p className="adm-foot">{t("No one has signed up yet.")}</p> :
        <div className="adm-scroll"><table className="adm-table adm-m-table"><thead><tr>
          <th>{t("Email")}</th><th>{t("Signed up")}</th><th>{t("Last seen")}</th><th>{t("Players network profile")}</th><th>{t("Network teams")}</th><th>{t("Favourite club")}</th><th>{t("Dream teams")}</th><th>{t("Schools followed")}</th><th />
        </tr></thead><tbody>{rows.map((m: MemberRow) => <tr key={m.id}>
          <td><b>{m.email}</b><small>{m.name}{m.provider === "local" ? " · " + t("laptop test") : ""}</small></td>
          <td>{when(m.createdAt)}</td>
          <td>{when(m.lastSeen)}</td>
          <td>{m.profile ? <a href={`/p/${m.profile.id}`} target="_blank" rel="noreferrer">{m.profile.name}</a> : "—"}</td>
          <td>{m.runs.length ? m.runs.map((r, i) => <span key={r.id}>{i > 0 && ", "}<a href={`/o/${r.id}`} target="_blank" rel="noreferrer">{r.name}</a></span>) : "—"}</td>
          <td>{m.kept ? m.kept.club ?? "—" : "…"}</td>
          <td>{m.kept ? m.kept.teams : "…"}</td>
          <td>{m.kept ? m.kept.schools : "…"}</td>
          <td><div className="adm-m-actions">{confirm === m.id
            ? <><span className="adm-m-sure">{t("Delete this account and everything it keeps? This can't be undone.")}</span>
                <button type="button" className="adm-btn adm-m-danger" disabled={busy} onClick={() => { setConfirm(null); void act(m.id, "delete"); }}>{t("Delete")}</button>
                <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => setConfirm(null)}>{t("Cancel")}</button></>
            : <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => setConfirm(m.id)}><Trash2 size={14} aria-hidden />{t("Delete account")}</button>}
          </div></td>
        </tr>)}</tbody></table></div>}
      <p className="adm-foot">{t("People can delete their own account any time on “Your account”. Accounts unused for 24 months are deleted by themselves (privacy policy).")}</p>
    </section>
  </div>;
}
