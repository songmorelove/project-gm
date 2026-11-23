"use client";
// Back office › Feedback (owner, 16 Nov 2026): what visitors sent with "แจ้งปัญหา / เสนอแนะ", newest first, with the page
// they were on, their device, the name given to that visitor in Usage, and a mark for the ones already handled.
import { useState } from "react";
import { Bug, Lightbulb, Check, Undo2, Smartphone, Monitor, Trash2 } from "lucide-react";
import { AdminHeader } from "./admin-shell";
import { useI18n } from "./i18n";
import type { FeedbackRow } from "@/application/feedback-store.server";

export function AdminFeedbackView({ initial, store, error, space, spaces }: { initial: FeedbackRow[] | null; store: "store" | "memory" | null; error: string | null; space: string; spaces: string[] }) {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [busy, setBusy] = useState<string | null>(null), [problem, setProblem] = useState<string | null>(error);
  const when = (ms: number) => new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);
  const [sure, setSure] = useState<string | null>(null);
  const mark = async (id: string, done: boolean | "delete") => {
    setBusy(id); setProblem(null); setSure(null);
    const r = await fetch("/api/admin/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(done === "delete" ? { id, delete: true, space } : { id, done, space }) }).catch(() => null);
    const data = r ? await r.json().catch(() => null) as { ok?: boolean; rows?: FeedbackRow[] } | null : null;
    setBusy(null);
    if (!data?.ok || !data.rows) { setProblem(t("Couldn't save. Try again in a moment.")); return; }
    setRows(data.rows);
  };
  const head = <AdminHeader title="Feedback" note={t("Messages sent with “Report a problem / suggest” on the site. A push goes to your phone when NTFY_TOPIC is set on the host.")} />;
  if (!store) return <div className="adm-page">{head}<section className="adm-card"><p>{t("No store is connected on this host, so messages can't be kept. Connect Upstash in Vercel › Storage (the same store as Usage).")}</p></section></div>;
  if (!rows) return <div className="adm-page">{head}<section className="adm-card"><p role="alert">{problem ?? t("Couldn't load.")}</p></section></div>;
  const open = rows.filter(r => !r.done), shown = filter === "open" ? open : rows;
  return <div className="adm-page adm-feedback">{head}
    <div className="adm-fb-bar">
      {spaces.length > 1 && <nav className="adm-fb-filter" aria-label={t("Site")}>{spaces.map(s => <a key={s} href={`/admin/feedback?space=${s}`} aria-current={s === space ? "page" : undefined}>{t(s === "production" ? "Live site" : s === "preview" ? "Dev link" : s)}</a>)}</nav>}
      <div className="adm-fb-filter" role="group" aria-label={t("Show")}>
        <button type="button" aria-pressed={filter === "open"} onClick={() => setFilter("open")}>{t("To handle")} <b>{open.length}</b></button>
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>{t("All")} <b>{rows.length}</b></button>
      </div>
      {store === "memory" && <small>{t("Kept in this laptop's memory (lost on restart)")}</small>}
    </div>
    {problem && <p role="alert" className="adm-k-problem">{problem}</p>}
    {shown.length === 0 ? <section className="adm-card"><p className="adm-foot">{filter === "open" ? t("Nothing to handle.") : t("No messages yet.")}</p></section> :
      <ol className="adm-fb-list">{shown.map(r => <li key={r.id} className="adm-card" data-done={r.done ? "" : undefined}>
        <header>
          <span className="adm-fb-kind" data-kind={r.kind}>{r.kind === "problem" ? <Bug size={14} aria-hidden /> : <Lightbulb size={14} aria-hidden />}{t(r.kind === "problem" ? "Problem" : "Idea")}</span>
          <time>{when(r.at)}</time>
          {r.label && <span className="adm-fb-who">{r.label}</span>}
          <span className="adm-fb-device">{r.device ? <>{r.device.mobile ? <Smartphone size={13} aria-hidden /> : <Monitor size={13} aria-hidden />}{[r.device.os, r.device.browser, r.device.width ? `${r.device.width}px` : null].filter(Boolean).join(" · ")}</> : "—"}</span>
        </header>
        <p className="adm-fb-msg">{r.message}</p>
        <dl className="adm-fb-meta">
          <div><dt>{t("Page")}</dt><dd><a href={r.page} target="_blank" rel="noopener noreferrer">{r.page}</a></dd></div>
          <div><dt>{t("Contact")}</dt><dd>{r.contact ?? "—"}</dd></div>
          {r.lang && <div><dt>{t("Language")}</dt><dd>{r.lang === "th" ? "ไทย" : "English"}</dd></div>}
        </dl>
        <footer>{r.done
          ? <><span className="adm-fb-done"><Check size={14} aria-hidden />{t("Handled {t}", { t: when(r.done) })}</span><button type="button" disabled={busy === r.id} onClick={() => mark(r.id, false)}><Undo2 size={14} aria-hidden />{t("Not handled")}</button></>
          : <button type="button" className="adm-fb-primary" disabled={busy === r.id} onClick={() => mark(r.id, true)}><Check size={14} aria-hidden />{t("Mark handled")}</button>}
          {/* Delete (the sender asked, or spam): a second click to be sure. */}
          {sure === r.id
            ? <span className="adm-fb-sure">{t("Delete this message for good?")}<button type="button" className="adm-fb-danger" disabled={busy === r.id} onClick={() => mark(r.id, "delete")}>{t("Delete")}</button><button type="button" disabled={busy === r.id} onClick={() => setSure(null)}>{t("Cancel")}</button></span>
            : <button type="button" className="adm-fb-del" disabled={busy === r.id} onClick={() => setSure(r.id)}><Trash2 size={14} aria-hidden />{t("Delete")}</button>}</footer>
      </li>)}</ol>}
  </div>;
}
