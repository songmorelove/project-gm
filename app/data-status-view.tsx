import { CheckCircle2, XCircle, DatabaseZap, Download, ShieldCheck, MonitorSmartphone } from "lucide-react";
import type { DataStatus } from "@/application/data-status.server";
import "./data-status.css";
import {displayLocale} from '../application/display-locale.mjs';

const bangkok = (iso: string | null) => iso ? new Intl.DateTimeFormat(displayLocale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(iso)) : "—";
const day = (date: string | null) => date ? new Intl.DateTimeFormat(displayLocale(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")) : "—";
const seconds = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000));

export function DataStatusView({ status }: { status: DataStatus }) {
  const checks = status.datasets.flatMap(d => d.checks);
  const passed = checks.filter(c => c.ok).length;
  const files = status.files.length;
  const records = status.datasets.reduce((n, d) => n + d.matches + d.players, 0);
  return (
    <section className="ds-page" aria-labelledby="ds-title">
      <header className="ds-heading">
        <div>
          <h1 id="ds-title">Data status</h1>
          <p>Official Thai League data · last update {bangkok(status.lastRun?.finishedAt ?? null)} (Bangkok)</p>
        </div>
      </header>

      <ol className="ds-pipeline" aria-label="Data pipeline">
        <li><Download size={20} aria-hidden /><div><strong>Download</strong><span>{files} official files · thaileague.co.th</span></div></li>
        <li><ShieldCheck size={20} aria-hidden /><div><strong>Check</strong><span>{passed}/{checks.length} automated checks passed</span></div></li>
        <li><DatabaseZap size={20} aria-hidden /><div><strong>Publish</strong><span>{records.toLocaleString(displayLocale())} matches and players</span></div></li>
        <li><MonitorSmartphone size={20} aria-hidden /><div><strong>Coach screens</strong><span>Squad · Opposition · Matchday · Tactics</span></div></li>
      </ol>

      <article className="ds-card">
        <h2>Competitions</h2>
        <div className="ds-table-scroll">
          <table>
            <thead><tr><th>Competition</th><th>Results to</th><th className="ds-num">Played</th><th className="ds-num">Teams</th><th className="ds-num">Players</th><th>Checks</th></tr></thead>
            <tbody>{status.datasets.map(d => {
              const ok = d.checks.filter(c => c.ok).length;
              return <tr key={d.id}><td><strong>{d.name ?? d.id}</strong>{d.nameTh && <small lang="th">{d.nameTh}</small>}</td><td>{day(d.latestResultDate)}</td><td className="ds-num">{d.finished}/{d.matches}</td><td className="ds-num">{d.teams}</td><td className="ds-num">{d.players || "—"}</td>
                <td><span className={ok === d.checks.length ? "ds-pill ok" : "ds-pill fail"}>{ok}/{d.checks.length}</span></td></tr>;
            })}</tbody>
          </table>
        </div>
      </article>

      <div className="ds-grid">
        <article className="ds-card">
          <h2>Automated checks</h2>
          <ul className="ds-checks">{status.datasets.flatMap(d => d.checks.map(c => (
            <li key={d.id + c.name}>{c.ok ? <CheckCircle2 size={16} className="ok" aria-label="Passed" /> : <XCircle size={16} className="fail" aria-label="Failed" />}
              <div><strong>{c.name}</strong><span>{d.name} · {c.detail}</span></div></li>)))}</ul>
        </article>
        <article className="ds-card">
          <h2>Update history</h2>
          <table className="ds-runs"><thead><tr><th>Started</th><th className="ds-num">Time</th><th className="ds-num">Competitions</th><th className="ds-num">Warnings</th></tr></thead>
            <tbody>{status.runs.map(r => <tr key={r.startedAt}><td>{bangkok(r.startedAt)}</td><td className="ds-num">{seconds(r.startedAt, r.finishedAt)} s</td><td className="ds-num">{r.competitions}</td><td className="ds-num">{r.errors}</td></tr>)}</tbody>
          </table>
          {!status.runs.length && <p className="ds-empty">No updates recorded yet.</p>}
        </article>
      </div>

      <details className="ds-card ds-sources">
        <summary>Source files ({files})</summary>
        <div className="ds-table-scroll"><table><thead><tr><th>File</th><th>Retrieved</th><th>SHA-256</th></tr></thead>
          <tbody>{status.files.map(f => <tr key={f.file}><td><a href={f.url} target="_blank" rel="noreferrer">{f.file.replace(/^data\/thaileague\//, "")}</a></td><td>{bangkok(f.retrievedAt)}</td><td><code>{f.sha256.slice(0, 12)}…</code></td></tr>)}</tbody>
        </table></div>
      </details>
    </section>
  );
}
