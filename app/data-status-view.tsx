"use client";
import { CheckCircle2, XCircle, DatabaseZap, Download, ShieldCheck, MonitorSmartphone } from "lucide-react";
import type { DataStatus } from "@/application/data-status.server";
import "./data-status.css";
import {displayLocale} from '../application/display-locale.mjs';
import {tr,useI18n} from './i18n';

const bangkok = (iso: string | null) => iso ? new Intl.DateTimeFormat(displayLocale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(iso)) : "—";
const day = (date: string | null) => date ? new Intl.DateTimeFormat(displayLocale(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")) : "—";
const seconds = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000));

export function DataStatusView({ status }: { status: DataStatus }) {
  const checks = status.datasets.flatMap(d => d.checks);
  const passed = checks.filter(c => c.ok).length;
  const files = status.files.length;
  const records = status.datasets.reduce((n, d) => n + d.matches + d.players, 0);
  const { locale } = useI18n();
  // Check details are short generated phrases; translate their fixed words, keep every number.
  const detail = (text: string) => locale !== "th" ? text : text
    .replace(/(\d+) match\(es\) still in progress/g, "ยังแข่งไม่จบ $1 นัด").replace(/(\d+) finished/g, "จบแล้ว $1 นัด")
    .replace(/(\d+) teams/g, "$1 ทีม").replace(/(\d+) players/g, "ผู้เล่น $1 คน").replace(/(\d+) matches with goals, cards and substitutions/g, "$1 นัดมีประตู ใบเหลือง/แดง และการเปลี่ยนตัว").replace(/(\d+) held back/g, "พัก $1 นัดไว้ตรวจ").replace(/(\d+) matches/g, "$1 นัด").replace(/all teams/g, "ทุกทีม").replace(/all players/g, "ผู้เล่นทุกคน");
  const competition = (d: { id: number; name: string | null; nameTh: string | null; seasonLabel?: string | null }) => {
    const th = d.nameTh && !/\d{4}/.test(d.nameTh) && d.seasonLabel ? `${d.nameTh} ${d.seasonLabel}` : d.nameTh;
    return (locale === "th" ? th : null) ?? d.name ?? String(d.id);
  };
  return (
    <section className="ds-page" aria-labelledby="ds-title">
      <header className="ds-heading">
        <div>
          <h1 id="ds-title">{tr('Data status')}</h1>
          <p>{tr('Official Thai League data · last update {time} (Bangkok)',{time:bangkok(status.lastRun?.finishedAt ?? null)})}</p>
        </div>
      </header>

      <ol className="ds-pipeline" aria-label={tr('Data pipeline')}>
        <li><Download size={20} aria-hidden /><div><strong>{tr('Download')}</strong><span>{tr('{n} official data files + {m} match PDFs · thaileague.co.th',{n:files,m:status.documents.toLocaleString('en-US')})}</span></div></li>
        <li><ShieldCheck size={20} aria-hidden /><div><strong>{tr('Check')}</strong><span>{tr('{passed}/{total} automated checks passed',{passed,total:checks.length})}</span></div></li>
        <li><DatabaseZap size={20} aria-hidden /><div><strong>{tr('Publish')}</strong><span>{tr('{n} matches and players',{n:records.toLocaleString(displayLocale())})}</span></div></li>
        <li><MonitorSmartphone size={20} aria-hidden /><div><strong>{tr('Coach screens')}</strong><span>{[tr('Squad'),tr('Opposition'),tr('Matchday'),tr('Tactics')].join(' · ')}</span></div></li>
      </ol>

      <article className="ds-card">
        <h2>{tr('Competitions')}</h2>
        <div className="ds-table-scroll">
          <table>
            <thead><tr><th>{tr('Competition')}</th><th>{tr('Results to')}</th><th className="ds-num">{tr('Played')}</th><th className="ds-num">{tr('Teams')}</th><th className="ds-num">{tr('Players')}</th><th>{tr('Checks')}</th></tr></thead>
            <tbody>{status.datasets.map(d => {
              const ok = d.checks.filter(c => c.ok).length;
              return <tr key={d.id}><td><strong>{competition(d)}</strong>{locale !== "th" && d.nameTh && <small lang="th">{d.nameTh}</small>}</td><td>{day(d.latestResultDate)}</td><td className="ds-num">{d.finished}/{d.matches}</td><td className="ds-num">{d.teams}</td><td className="ds-num">{d.players || "—"}</td>
                <td><span className={ok === d.checks.length ? "ds-pill ok" : "ds-pill fail"}>{ok}/{d.checks.length}</span></td></tr>;
            })}</tbody>
          </table>
        </div>
      </article>

      <div className="ds-grid">
        <article className="ds-card">
          <h2>{tr('Automated checks')}</h2>
          {(() => {
            // Failed checks first; the rest fold away so the page (not a small inner box) does the scrolling.
            const all = status.datasets.flatMap(d => d.checks.map(c => ({ d, c }))).sort((a, b) => Number(a.c.ok) - Number(b.c.ok));
            const item = ({ d, c }: (typeof all)[number]) => <li key={d.id + c.name}>{c.ok ? <CheckCircle2 size={16} className="ok" aria-label={tr('Passed')} /> : <XCircle size={16} className="fail" aria-label={tr('Failed')} />}
              <div><strong>{tr(c.name)}</strong><span>{competition(d)} · {detail(c.detail)}</span></div></li>;
            const first = Math.max(6, all.filter(x => !x.c.ok).length);
            return <>
              <ul className="ds-checks">{all.slice(0, first).map(item)}</ul>
              {all.length > first && <details className="ds-more"><summary>{tr('Show all {n} checks', { n: all.length })}</summary><ul className="ds-checks">{all.slice(first).map(item)}</ul></details>}
            </>;
          })()}
        </article>
        <article className="ds-card">
          <h2>{tr('Update history')}</h2>
          <table className="ds-runs"><thead><tr><th>{tr('Started')}</th><th className="ds-num">{tr('Time')}</th><th className="ds-num">{tr('Competitions')}</th><th className="ds-num">{tr('Warnings')}</th></tr></thead>
            <tbody>{status.runs.map(r => <tr key={r.startedAt}><td>{bangkok(r.startedAt)}</td><td className="ds-num">{tr('{n} s',{n:seconds(r.startedAt, r.finishedAt)})}</td><td className="ds-num">{r.competitions}</td><td className="ds-num">{r.errors}</td></tr>)}</tbody>
          </table>
          {!status.runs.length && <p className="ds-empty">{tr('No updates recorded yet.')}</p>}
        </article>
      </div>

      <details className="ds-card ds-sources">
        <summary>{tr('Source files ({n})',{n:files})}</summary>
        <div className="ds-table-scroll"><table><thead><tr><th>{tr('File')}</th><th>{tr('Retrieved')}</th><th>SHA-256</th></tr></thead>
          <tbody>{status.files.map(f => <tr key={f.file}><td><a href={f.url} target="_blank" rel="noreferrer">{f.file.replace(/^data\/thaileague\//, "")}</a></td><td>{bangkok(f.retrievedAt)}</td><td><code>{f.sha256.slice(0, 12)}…</code></td></tr>)}</tbody>
        </table></div>
      </details>
    </section>
  );
}
