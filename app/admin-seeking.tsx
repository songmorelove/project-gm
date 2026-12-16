"use client";
// Back office › Players seeking a team (owner, 16 Dec 2026: no approval, "ให้เค้าฝากมาก่อนเดี๋ยวเราเคลียร์ทีเดียว").
// Every profile with its flags (reported, two people claiming one official player, a date of birth they said is not
// theirs, self-reported, under 18, ended), its reports and how many visitors opened its contact details. The owner can
// hide, show, delete, ban the account, or keep a reported profile (drop its reports).
import { useMemo, useState } from "react";
import { AdminHeader } from "./admin-shell";
import { useI18n } from "./i18n";
import type { SeekingReport, SeekingRow } from "@/application/seeking-report.server";
import type { SeekFlag } from "@/application/seeking";

const FLAG_LABEL: Record<SeekFlag, string> = { reported: "Reported", duplicate: "Claimed twice", dob: "Date of birth differs", self: "Self-reported", minor: "Under 18", expired: "Ended" };
const FLAGS: SeekFlag[] = ["reported", "duplicate", "dob", "minor", "self", "expired"];

export function AdminSeekingView({ initial, error }: { initial: SeekingReport | null; error: string | null }) {
  const { t, locale } = useI18n();
  const [report, setReport] = useState(initial), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(error);
  const [only, setOnly] = useState<SeekFlag | "all">("all");
  const when = (ms: number) => new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);
  const rows = useMemo(() => (report?.rows ?? []).filter(r => only === "all" || r.flags.includes(only)), [report, only]);
  const act = async (id: string, action: string) => {
    if ((action === "delete" || action === "ban") && !window.confirm(t(action === "delete" ? "Delete this profile?" : "Ban this account from leaving profiles and remove this profile?"))) return;
    setBusy(true); setProblem(null);
    const r = await fetch("/api/admin/seeking", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action }) }).catch(() => null);
    const d = r ? await r.json().catch(() => null) as { ok?: boolean; report?: SeekingReport } | null : null;
    setBusy(false);
    if (!d?.ok || !d.report) { setProblem(t("Couldn't save. Try again in a moment.")); return; }
    setReport(d.report);
  };
  const head = <AdminHeader title="Players seeking a team" note={t("Profiles go live without approval (owner, 16 Dec 2026). Check the flagged ones here; contact details are shown to you only.")} />;
  if (!report) return <div className="adm-page">{head}<section className="adm-card"><p role="alert">{problem ?? t("Couldn't load.")}</p></section></div>;
  const count = (f: SeekFlag) => report.rows.filter(r => r.flags.includes(f)).length;
  return <div className="adm-page adm-seek">{head}
    <section className="adm-card"><h2>{t("Profiles")} <small>{t("{n} live · {m} in all · {k} new today", { n: report.live, m: report.total, k: report.newToday })}</small></h2>
      <div className="adm-chips" role="group" aria-label={t("Show")}>
        <button type="button" aria-pressed={only === "all"} onClick={() => setOnly("all")}>{t("All")} ({report.total})</button>
        {FLAGS.map(f => <button type="button" key={f} aria-pressed={only === f} onClick={() => setOnly(f)}>{t(FLAG_LABEL[f])} ({count(f)})</button>)}
      </div>
      {problem && <p role="alert">{problem}</p>}
      {rows.length === 0 ? <p className="adm-foot">{t("No profiles here.")}</p> :
        <div className="adm-scroll"><table className="adm-table"><thead><tr>
          <th>{t("Player")}</th><th>{t("Status")}</th><th>{t("Flags")}</th><th>{t("Contact")}</th><th>{t("Updated")}</th><th>{t("Opened")}</th><th />
        </tr></thead><tbody>{rows.map((r: SeekingRow) => <tr key={r.id}>
          <th><a href={`/players-seeking?p=${r.id}`} target="_blank" rel="noreferrer">{r.name}</a><small>{r.age ?? "—"} · {r.position}{r.official ? ` · ${r.official.club} (${r.official.league})` : ""}</small></th>
          <td>{r.status}</td>
          <td>{r.flags.map(f => t(FLAG_LABEL[f])).join(", ") || "—"}{r.reports.length ? <ul>{r.reports.map((x, i) => <li key={i}>{when(x.at)} · {x.reason}</li>)}</ul> : null}</td>
          <td>{r.guardian ? `${r.guardian.name} ${r.guardian.contact}` : Object.entries(r.contacts).filter(([, c]) => c.value).map(([k, c]) => `${k}: ${c.value}${c.show ? "" : " (hidden)"}`).join(" · ") || "—"}</td>
          <td>{when(r.updatedAt)}</td><td>{r.looks}</td>
          <td><div className="adm-actions">
            {r.status === "active" ? <button type="button" disabled={busy} onClick={() => act(r.id, "hide")}>{t("Hide")}</button> : r.status !== "removed" ? <button type="button" disabled={busy} onClick={() => act(r.id, "show")}>{t("Show")}</button> : <button type="button" disabled={busy} onClick={() => act(r.id, "unban")}>{t("Lift ban")}</button>}
            {r.reports.length ? <button type="button" disabled={busy} onClick={() => act(r.id, "keep")}>{t("Keep (clear reports)")}</button> : null}
            <button type="button" disabled={busy} onClick={() => act(r.id, "delete")}>{t("Delete")}</button>
            {r.status !== "removed" ? <button type="button" disabled={busy} onClick={() => act(r.id, "ban")}>{t("Ban")}</button> : null}
          </div></td>
        </tr>)}</tbody></table></div>}
    </section>
  </div>;
}
