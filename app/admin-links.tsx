"use client";
// Back office › Personal links (owner, 5 Nov 2026): one link per person, so Usage and the phone alert know who it is.
// (Since 16 Nov 2026 the site has no demo password, so the link no longer stands in for one.)
// Whoever opens their link is signed in for 30 days and named in Usage and in the phone alert.
import { useState } from "react";
import { Link2, Copy, Check, Share2, Ban, RotateCcw, Trash2, Plus } from "lucide-react";
import { AdminHeader } from "./admin-shell";
import { useI18n } from "./i18n";
import type { LinkRow } from "@/application/personal-links";

type Made = { name: string; url: string };

export function AdminLinksView({ kind, initial, error }: { kind: "store" | "memory" | null; initial: LinkRow[]; error: string | null }) {
  const { t, locale } = useI18n();
  const [links, setLinks] = useState(initial);
  const [name, setName] = useState(""), [note, setNote] = useState("");
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(error);
  const [made, setMade] = useState<Made | null>(null), [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const when = (ms: number) => new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);

  const call = async (method: string, body: unknown) => {
    setBusy(true); setProblem(null);
    const r = await fetch("/api/admin/links", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = r ? await r.json().catch(() => null) as { ok?: boolean; links?: LinkRow[]; link?: LinkRow; url?: string } | null : null;
    setBusy(false);
    if (!r?.ok || !data?.ok) { setProblem(t("Couldn't save. Try again in a moment.")); return null; }
    if (data.links) setLinks(data.links);
    return data;
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    const data = await call("POST", { name, note });
    if (data?.link && data.url) { setLinks(l => [data.link!, ...l]); setMade({ name: data.link.name, url: data.url }); setCopied(false); setName(""); setNote(""); }
  };
  const copy = async () => {
    if (!made) return;
    try { await navigator.clipboard.writeText(made.url); setCopied(true); }
    catch { (document.getElementById("adm-k-url") as HTMLInputElement | null)?.select(); }
  };
  const share = () => { if (made) void navigator.share?.({ title: "Project GM", text: t("Project GM demo for {name}", { name: made.name }), url: made.url }).catch(() => {}); };
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const head = <AdminHeader title="Personal links" note={t("One link per person. Whoever opens it is named in Usage and in the phone alert (the site has needed no password since 16 Nov 2026).")} />;
  if (!kind) return <div className="adm-page">{head}
    <section className="adm-card"><h2>{t("Personal links need the usage store")}</h2>
      <p className="adm-foot">{t("Connect the usage store (Back office › Usage shows how) to make links.")}</p></section></div>;

  return <div className="adm-page adm-links">{head}
    {kind === "memory" && <p className="adm-u-dev-note">{t("Local trial: links are kept in this server's memory and are lost when it restarts.")}</p>}
    <div className="adm-k-top">
      <section className="adm-card adm-k-new"><h2><Plus size={16} aria-hidden />{t("New link")}</h2>
        <form onSubmit={e => void create(e)} className="adm-k-form">
          <label><span>{t("Name (shown in Usage)")}</span><input value={name} onChange={e => setName(e.target.value)} maxLength={40} required placeholder={t("e.g. Khun Kan")} /></label>
          <label><span>{t("Note (optional)")}</span><input value={note} onChange={e => setNote(e.target.value)} maxLength={120} placeholder={t("e.g. Head of recruitment, sent by LINE")} /></label>
          <button type="submit" className="adm-btn" disabled={busy || !name.trim()}><Link2 size={14} aria-hidden />{t("Create link")}</button>
        </form>
        {problem && <p role="alert" className="adm-k-problem">{problem}</p>}
        {made && <div className="adm-k-made" role="status">
          <p><b>{t("Link for {name}", { name: made.name })}</b> · {t("Copy it now: it is shown only this once (only a fingerprint of it is kept).")}</p>
          <div className="adm-k-url"><input id="adm-k-url" readOnly value={made.url} onFocus={e => e.currentTarget.select()} aria-label={t("Personal link")} />
            <button type="button" className="adm-btn" onClick={() => void copy()}>{copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}{copied ? t("Copied") : t("Copy")}</button>
            {canShare && <button type="button" className="adm-btn adm-btn-quiet" onClick={share}><Share2 size={14} aria-hidden />{t("Share…")}</button>}</div>
        </div>}
      </section>
      <section className="adm-card adm-k-how"><h2>{t("How it works")}</h2>
        <ol>
          <li>{t("Create a link with the person's name and send it to them (LINE, e-mail).")}</li>
          <li>{t("Opening it marks that browser as theirs for 30 days.")}</li>
          <li>{t("Usage and the phone alert show their name: “Someone opened Project GM: {name}”.", { name: t("Khun Kan") })}</li>
          <li>{t("Revoke a link any time.")}</li>
        </ol></section>
    </div>
    <section className="adm-card adm-k-list-card"><h2>{t("Links")} <small>{t("{n} active", { n: links.filter(l => !l.revokedAt).length })}</small></h2>
      {links.length ? <ul className="adm-k-list">{links.map(l => <li key={l.id} data-revoked={l.revokedAt ? "" : undefined}>
        <span className="adm-k-name"><b>{l.name}</b>{l.note && <small>{l.note}</small>}</span>
        <span><small>{t("Created")}</small>{when(l.createdAt)}</span>
        <span><small>{t("Last opened")}</small>{l.lastOpened ? when(l.lastOpened) : t("Not opened yet")}</span>
        <span><small>{t("Opened")}</small>{t("{n} times", { n: l.opens })}</span>
        <span className="adm-k-state" data-tone={l.revokedAt ? "warn" : "ok"}>{l.revokedAt ? t("Revoked") : t("Active")}</span>
        <span className="adm-k-actions">
          {l.revokedAt
            ? <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => void call("PATCH", { id: l.id, revoked: false })}><RotateCcw size={14} aria-hidden />{t("Restore")}</button>
            : <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => void call("PATCH", { id: l.id, revoked: true })}><Ban size={14} aria-hidden />{t("Revoke")}</button>}
          {confirm === l.id
            ? <button type="button" className="adm-btn adm-k-danger" disabled={busy} onClick={() => { setConfirm(null); void call("DELETE", { id: l.id }); }}><Trash2 size={14} aria-hidden />{t("Delete for good")}</button>
            : <button type="button" className="adm-btn adm-btn-quiet" disabled={busy} onClick={() => setConfirm(l.id)} aria-label={t("Delete {name}", { name: l.name })}><Trash2 size={14} aria-hidden /></button>}
        </span>
      </li>)}</ul> : <p className="adm-empty">{t("No links yet. Make one for each person you send the demo to.")}</p>}
    </section>
  </div>;
}
