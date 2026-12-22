"use client";
import { useState } from "react";
import { CheckCircle2, TriangleAlert, Clock3, CalendarClock, ExternalLink, ChevronRight, FileJson, Link2, Network } from "lucide-react";
import type { PipelineSummary } from "@/application/data-status.server";
import type { GrowthRow } from "@/application/players-network-admin";
import type { AdminDatabase, AdminUpdates, AdminRun } from "@/application/admin-data.server";
import { displayLocale } from "../application/display-locale.mjs";
import { useI18n } from "./i18n";
import { AdminHeader } from "./admin-shell";

const ACTIONS_URL = "https://github.com/songmorelove/project-gm/actions/workflows/update-data.yml";
const n = (v: number) => v.toLocaleString("en-US");
const pct = (a: number, b: number) => b ? `${Math.round((a / b) * 100)}%` : "—";
const mb = (bytes: number) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
const when = (iso: string | null) => iso ? new Intl.DateTimeFormat(displayLocale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" }).format(new Date(iso)) : "—";
const day = (date: string | null) => date ? new Intl.DateTimeFormat(displayLocale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")) : "—";
const duration = (s: number) => s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
const runPdfs = (r: AdminRun) => r.competitions.reduce((a, c) => ({ downloaded: a.downloaded + (c.pdfs?.downloaded ?? 0), cached: a.cached + (c.pdfs?.cached ?? 0), failed: a.failed + (c.pdfs?.failed ?? 0) }), { downloaded: 0, cached: 0, failed: 0 });

function Tile({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "ok" | "warn" }) {
  return <div className="adm-tile" data-tone={tone}><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>;
}

export type NetworkLine = { waiting: number; growth: GrowthRow[] };
const NETWORK_LABEL: Record<string, string> = { players: "Player profiles", teams: "Team pages", listings: "Listings" };

export function AdminOverview({ network, summary, updates, db }: { network: NetworkLine | null; summary: PipelineSummary; updates: AdminUpdates; db: AdminDatabase }) {
  const { t, locale } = useI18n();
  const last = updates.runs[0] ?? null;
  const held = db.datasets.flatMap(d => d.held.map(h => ({ ...h, competition: (locale === "th" ? d.nameTh : null) ?? d.name ?? String(d.id) })));
  const issues = summary.issues ?? [];
  const nextRuns = updates.schedule.map(s => s.nextRun).filter((v): v is string => Boolean(v)).sort();
  const seasons = [...new Set(db.datasets.map(d => d.seasonLabel).filter(Boolean))];
  return <div className="adm-page adm-overview">
    <AdminHeader title="Overview" note={t("Published data built {time} (Bangkok)", { time: when(summary.generatedAt ?? null) })} />
    {network && <section className="adm-card adm-n-home"><h2><Network size={18} aria-hidden />{t("Players network")}</h2>
      {network.growth.map(g => <p key={g.id}>{t(NETWORK_LABEL[g.id])} <b>{n(g.all)}</b> ({t("+{n} in 7 days", { n: n(g.week) })})</p>)}
      <a className="adm-btn" data-hot={network.waiting ? "" : undefined} href="/admin/network">{network.waiting ? t("{n} waiting for you", { n: network.waiting }) : t("Nothing waiting")}<ChevronRight size={16} aria-hidden /></a></section>}
    <section className="adm-tiles" aria-label={t("Headline numbers")}>
      <Tile label={t("Competitions")} value={n(summary.competitions)} note={t("{n} seasons", { n: seasons.length })} />
      <Tile label={t("Finished matches")} value={n(summary.finished)} note={t("Latest result {d}", { d: day(summary.latestResultDate) })} />
      <Tile label={t("Line-ups read")} value={n(summary.lineups)} note={t("{p} of finished matches", { p: pct(summary.lineups, summary.finished) })} />
      <Tile label={t("Match reports with events")} value={n(summary.withEvents)} note={t("{n} held back", { n: held.length })} tone={held.length ? "warn" : "ok"} />
      <Tile label={t("Automated checks")} value={`${summary.checksPassed}/${summary.checks}`} note={issues.length ? t("{n} disagree", { n: issues.length }) : t("All passed")} tone={issues.length ? "warn" : "ok"} />
      <Tile label={t("People")} value={n(db.people.total)} note={t("{n} with birth date", { n: n(db.people.withBirthDate) })} />
    </section>
    <div className="adm-grid">
      <section className="adm-card">
        <h2><Clock3 size={18} aria-hidden />{t("Automatic updates")}</h2>
        {last ? <dl className="adm-facts">
          <div><dt>{t("Last run")}</dt><dd>{when(last.startedAt)}</dd></div>
          <div><dt>{t("Took")}</dt><dd>{duration(last.seconds)}</dd></div>
          <div><dt>{t("Run status")}</dt><dd data-tone={last.errors ? "warn" : "ok"}>{last.errors ? t("{n} errors", { n: last.errors }) : t("No errors")}</dd></div>
          <div><dt>{t("Next run")}</dt><dd>{nextRuns.length ? when(nextRuns[0]) : "—"}</dd></div>
        </dl> : <p className="adm-empty">{t("No update has been logged yet.")}</p>}
        <div className="adm-links"><a href="/admin/updates">{t("Update history")}<ChevronRight size={16} aria-hidden /></a>
          <a href={ACTIONS_URL} target="_blank" rel="noreferrer">{t("Run now on GitHub")}<ExternalLink size={14} aria-hidden /></a></div>
      </section>
      <section className="adm-card adm-attn">
        <h2><TriangleAlert size={18} aria-hidden />{t("Needs attention")}</h2>
        {!issues.length && !held.length ? <p className="adm-empty"><CheckCircle2 size={16} aria-hidden /> {t("Nothing to fix.")}</p> :
          <ul className="adm-list">
            {issues.map((i, k) => <li key={"i" + k}><b>{(locale === "th" ? i.competitionTh : null) ?? i.competition}</b><span>{t(i.name)} · {i.detail}</span><em>{t("Official data, shown as published")}</em></li>)}
            {held.map((h, k) => <li key={"h" + k}><b>{h.match}</b><span>{h.competition} · {day(h.date)}</span><em>{t("Match report held back")}: {h.problem}</em></li>)}
          </ul>}
        <div className="adm-links"><a href="/admin/data">{t("Data checks")}<ChevronRight size={16} aria-hidden /></a></div>
      </section>
      <section className="adm-card">
        <h2><FileJson size={18} aria-hidden />{t("Database")}</h2>
        <dl className="adm-facts">
          <div><dt>{t("Data files")}</dt><dd>{n(db.files.length)} · {mb(db.files.reduce((a, f) => a + f.bytes, 0))}</dd></div>
          <div><dt>{t("Official source files")}</dt><dd>{n(db.sources.length)}</dd></div>
          <div><dt>{t("Players in 2+ competitions")}</dt><dd>{n(db.people.multiCompetition)}</dd></div>
          <div><dt>{t("Seasons")}</dt><dd>{seasons.join(" · ") || "—"}</dd></div>
        </dl>
        <div className="adm-links"><a href="/admin/database">{t("Open database")}<ChevronRight size={16} aria-hidden /></a></div>
      </section>
      <section className="adm-card">
        <h2><Link2 size={18} aria-hidden />{t("Shortcuts")}</h2>
        <ul className="adm-short">
          <li><a href="/home">{t("Home")}</a></li><li><a href="/#squad">{t("Squad")}</a></li><li><a href="/tactics">{t("Tactics")}</a></li>
          <li><a href="/#opposition">{t("Opposition Report")}</a></li><li><a href="/#calendar">{t("Matchday")}</a></li><li><a href="/dream-team">{t("Dream team")}</a></li>
        </ul>
      </section>
    </div>
  </div>;
}

export function AdminDatabaseView({ db }: { db: AdminDatabase }) {
  const { t, locale } = useI18n();
  const seasons = [...new Set(db.datasets.map(d => d.seasonLabel ?? "—"))];
  const [season, setSeason] = useState<string>("all");
  const rows = db.datasets.filter(d => season === "all" || (d.seasonLabel ?? "—") === season);
  const total = rows.reduce((a, d) => ({ matches: a.matches + d.matches, finished: a.finished + d.finished, players: a.players + d.players, lineups: a.lineups + d.lineups, events: a.events + d.withEvents, held: a.held + d.held.length, bytes: a.bytes + d.bytes }),
    { matches: 0, finished: 0, players: 0, lineups: 0, events: 0, held: 0, bytes: 0 });
  const groups = (["competition", "lineups", "people", "crests", "index", "other"] as const).map(g => ({ g, files: db.files.filter(f => f.group === g) })).filter(x => x.files.length);
  const GROUP: Record<string, string> = { competition: "Fixtures, results, squads, standings", lineups: "Line-ups and match events", people: "People index", crests: "Club crests", index: "Index and checks", other: "Other" };
  return <div className="adm-page adm-db">
    <AdminHeader title="Database" note={t("Published data store (files the update job commits). Read-only.")}>
      <div className="adm-seg" role="group" aria-label={t("Season")}>
        <button type="button" aria-pressed={season === "all"} onClick={() => setSeason("all")}>{t("All")}</button>
        {seasons.map(s => <button key={s} type="button" aria-pressed={season === s} onClick={() => setSeason(s)}>{s}</button>)}
      </div>
    </AdminHeader>
    <section className="adm-card adm-table-card">
      <h2>{t("By competition")}</h2>
      <div className="adm-scroll"><table className="adm-table">
        <thead><tr><th scope="col">{t("Competition")}</th><th scope="col">{t("Season")}</th><th scope="col" className="num">{t("Total matches")}</th><th scope="col" className="num">{t("Finished")}</th>
          <th scope="col" className="num">{t("Teams")}</th><th scope="col" className="num">{t("Players")}</th><th scope="col" className="num">{t("Line-ups")}</th><th scope="col" className="num">{t("Events")}</th>
          <th scope="col" className="num">{t("Held")}</th><th scope="col" className="num">{t("Checks")}</th><th scope="col">{t("Latest result")}</th><th scope="col" className="num">{t("Size")}</th></tr></thead>
        <tbody>{rows.map(d => <tr key={d.id}>
          <th scope="row"><span className="adm-kind">{d.kind ?? "—"}</span>{((locale === "th" ? d.nameTh : null) ?? d.name ?? String(d.id)).replace(/\s*\d{4}\/\d{2}$/, "")}<small>#{d.id}</small></th>
          <td>{d.seasonLabel ?? "—"}</td><td className="num">{n(d.matches)}</td><td className="num">{n(d.finished)}</td><td className="num">{n(d.teams)}</td><td className="num">{n(d.players)}</td>
          <td className="num" title={pct(d.lineups, d.finished)}>{n(d.lineups)}</td><td className="num">{n(d.withEvents)}</td>
          <td className="num" data-tone={d.held.length ? "warn" : undefined}>{d.held.length || "—"}</td>
          <td className="num" data-tone={d.checksPassed < d.checks ? "warn" : "ok"}>{d.checksPassed}/{d.checks}</td>
          <td>{day(d.latestResultDate)}</td><td className="num">{mb(d.bytes)}</td></tr>)}</tbody>
        <tfoot><tr><th scope="row">{t("Total")}</th><td></td><td className="num">{n(total.matches)}</td><td className="num">{n(total.finished)}</td><td></td><td className="num">{n(total.players)}</td>
          <td className="num">{n(total.lineups)}</td><td className="num">{n(total.events)}</td><td className="num">{total.held || "—"}</td><td></td><td></td><td className="num">{mb(total.bytes)}</td></tr></tfoot>
      </table></div>
    </section>
    <div className="adm-db-lower">
      <section className="adm-card">
        <h2>{t("Files")}</h2>
        <div className="adm-scroll"><table className="adm-table adm-compact"><tbody>{groups.map(({ g, files }) => <tr key={g}><th scope="row">{t(GROUP[g])}</th>
          <td className="num">{t("{n} files", { n: files.length })}</td><td className="num">{mb(files.reduce((a, f) => a + f.bytes, 0))}</td></tr>)}</tbody></table></div>
        <p className="adm-foot">{t("People index: {p} people in {f} files · {m} played in 2+ competitions", { p: n(db.people.total), f: db.people.files, m: n(db.people.multiCompetition) })}</p>
      </section>
      <section className="adm-card adm-sources">
        <h2>{t("Official sources")} <small>{n(db.sources.length)}</small></h2>
        <div className="adm-scroll"><table className="adm-table adm-compact">
          <thead><tr><th scope="col">{t("File")}</th><th scope="col">{t("Retrieved")}</th><th scope="col">SHA-256</th></tr></thead>
          <tbody>{db.sources.map(s => <tr key={s.season + s.file}><th scope="row"><a href={s.url} target="_blank" rel="noreferrer" title={s.url}>{s.file}</a>{s.items != null && <small>{t("{n} items", { n: n(s.items) })}</small>}</th>
            <td>{when(s.retrievedAt)}</td><td><code title={s.sha256}>{s.sha256.slice(0, 10)}…</code></td></tr>)}</tbody>
        </table></div>
      </section>
    </div>
  </div>;
}

export function AdminUpdatesView({ updates }: { updates: AdminUpdates }) {
  const { t } = useI18n();
  const bangkokTime = (cron: string) => { const m = /^(\d{1,2})\s+(\d{1,2})\s/.exec(cron); if (!m) return cron; const h = (Number(m[2]) + 7) % 24; return `${String(h).padStart(2, "0")}:${m[1].padStart(2, "0")}`; };
  return <div className="adm-page adm-updates">
    <AdminHeader title="Update history" note={t("Official data is downloaded (read-only) and committed by the scheduled job or update-data.bat. Every run is logged.")}>
      <a className="adm-btn" href={ACTIONS_URL} target="_blank" rel="noreferrer">{t("Run now on GitHub")}<ExternalLink size={14} aria-hidden /></a>
    </AdminHeader>
    <section className="adm-sched" aria-label={t("Schedule")}>
      {updates.schedule.map(s => <div key={s.cron} className="adm-tile"><span><CalendarClock size={16} aria-hidden /> {t("Every day {time}", { time: bangkokTime(s.cron) })}</span>
        <strong>{when(s.nextRun)}</strong><small>{t("Next run")}</small></div>)}
      <div className="adm-tile"><span>{t("Runs logged")}</span><strong>{n(updates.runs.length)}</strong><small>{t("{n} with errors", { n: updates.runs.filter(r => r.errors).length })}</small></div>
    </section>
    <section className="adm-card adm-table-card">
      <h2>{t("Runs")}</h2>
      <div className="adm-scroll"><table className="adm-table">
        <thead><tr><th scope="col">{t("Started")}</th><th scope="col" className="num">{t("Took")}</th><th scope="col" className="num">{t("Competitions")}</th>
          <th scope="col" className="num">{t("New PDFs")}</th><th scope="col" className="num">{t("From cache")}</th><th scope="col" className="num">{t("Failed")}</th><th scope="col">{t("Run status")}</th></tr></thead>
        <tbody>{updates.runs.map(r => { const p = runPdfs(r); return <tr key={r.startedAt}>
          <th scope="row"><details><summary>{when(r.startedAt)}</summary>
            <ul className="adm-run-detail">{r.competitions.map(c => <li key={c.id}><b>{c.name}</b> <small>#{c.id}</small> · {t("{f}/{m} finished", { f: n(c.finished), m: n(c.matches) })} · {t("{p} players", { p: n(c.players) })}{c.pdfs ? ` · PDF ${c.pdfs.downloaded}/${c.pdfs.cached}/${c.pdfs.failed}` : ""}</li>)}</ul>
          </details></th>
          <td className="num">{duration(r.seconds)}</td><td className="num">{r.competitions.length}</td>
          <td className="num">{n(p.downloaded)}</td><td className="num">{n(p.cached)}</td><td className="num" data-tone={p.failed ? "warn" : undefined}>{p.failed || "—"}</td>
          <td data-tone={r.errors ? "warn" : "ok"}>{r.errors ? t("{n} errors", { n: r.errors }) : t("OK")}</td></tr>; })}</tbody>
      </table></div>
    </section>
  </div>;
}
