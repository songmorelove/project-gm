"use client";
// Back office › Usage (27 Oct, owner): anonymous visitors, their visits, the pages they opened and what they pressed.
import { useState, useSyncExternalStore } from "react";
import { Monitor, Smartphone, MousePointerClick, Eye, ChevronDown, Pencil, Check } from "lucide-react";
import { AdminHeader } from "./admin-shell";
import { useI18n } from "./i18n";
import { describePage, type UsageEvent, type UsageSummary, type UsageVisitor } from "@/application/usage";

const RANGES = [1, 7, 14, 30, 90];
/** Whether this browser is left out of the counts (read from localStorage, so only after the page is in the browser). */
const readNoTrack = () => { try { return localStorage.getItem("gm-no-track") === "1"; } catch { return false; } };
const subscribeNoTrack = (fn: () => void) => { addEventListener("gm-no-track", fn); addEventListener("storage", fn); return () => { removeEventListener("gm-no-track", fn); removeEventListener("storage", fn); }; };

export function AdminUsageView({ live = true, connected, range, summary, error }: { live?: boolean; connected: boolean; range: number; summary: UsageSummary | null; error: string | null }) {
  const { t, locale } = useI18n();
  const fmt = (ms: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { timeZone: "Asia/Bangkok", ...o }).format(ms);
  const when = (ms: number) => fmt(ms, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const dur = (s: number) => s < 60 ? t("{n} sec", { n: s }) : s < 3600 ? t("{m} min {s} sec", { m: Math.floor(s / 60), s: s % 60 }) : t("{h} h {m} min", { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60) });
  const page = (path: string) => { const d = describePage(path); return t(d.section) + (d.detail ? ` · ${d.detail.split(" · ").map(x => t(x)).join(" · ")}` : ""); };
  const noTrack = useSyncExternalStore(subscribeNoTrack, readNoTrack, () => null);
  const toggleNoTrack = () => { try { if (noTrack) localStorage.removeItem("gm-no-track"); else localStorage.setItem("gm-no-track", "1"); dispatchEvent(new Event("gm-no-track")); } catch { /* storage blocked */ } };

  const head = <AdminHeader title="Usage" note={t("Anonymous: each browser is one visitor. Pages opened, buttons pressed and time spent; nothing typed is recorded.")}>
    {!live && <p className="adm-u-dev-note">{t("Dev link: visits here are not counted. The figures are from the live site.")}</p>}
    <nav className="adm-seg" aria-label={t("Range")}>{RANGES.map(r => <a key={r} href={`/admin/usage?days=${r}`} aria-current={r === range ? "page" : undefined}>{r === 1 ? t("Today") : t("{n} days", { n: r })}</a>)}</nav>
  </AdminHeader>;
  const self = <section className="adm-card adm-u-self"><div><h2>{t("This browser")}</h2><p>{noTrack ? t("Not counted: your own visits from this browser are left out.") : t("Counted: visits from this browser are recorded like anyone else's.")}</p></div>
    <button type="button" className="adm-btn" onClick={toggleNoTrack} disabled={noTrack === null}>{noTrack ? t("Count this browser again") : t("Don't count this browser")}</button></section>;

  if (!connected) return <div className="adm-page">{head}
    <section className="adm-card adm-u-setup"><h2>{t("Connect the usage store (one time, about 2 minutes)")}</h2>
      <ol><li>{t("Open the project on vercel.com → Storage → Create Database → Upstash (Redis), free plan, region Singapore.")}</li>
        <li>{t("Connect it to the project-gm project for Production (and Preview if you like). Vercel adds KV_REST_API_URL and KV_REST_API_TOKEN by itself.")}</li>
        <li>{t("Redeploy (Deployments → … → Redeploy). Visits are recorded from then on and appear here.")}</li></ol>
      <p className="adm-foot">{t("Until then the site works as before and nothing is recorded.")}</p></section>{self}</div>;
  if (error || !summary) return <div className="adm-page">{head}<section className="adm-card"><h2>{t("Couldn't read the usage store")}</h2><p className="adm-foot">{error}</p></section>{self}</div>;

  const s = summary, maxDay = Math.max(1, ...s.days.map(d => d.visitors));
  return <div className="adm-page adm-usage">{head}
    <section className="adm-tiles" aria-label={t("Headline numbers")}>
      <div className="adm-tile"><span>{t("Visitors")}</span><strong>{s.visitors.length}</strong><small>{t("different browsers")}</small></div>
      <div className="adm-tile"><span>{t("Visits")}</span><strong>{s.sessions}</strong><small>{t("a visit ends after 30 idle minutes")}</small></div>
      <div className="adm-tile"><span>{t("Pages opened")}</span><strong>{s.views}</strong><small>{t("{n} buttons pressed", { n: s.clicks })}</small></div>
      <div className="adm-tile"><span>{t("Average visit")}</span><strong>{dur(s.avgSessionSeconds)}</strong><small>{range === 1 ? t("Today") : t("last {n} days", { n: range })}</small></div>
    </section>
    {range > 1 && <section className="adm-card adm-u-days"><h2>{t("Visitors per day")}</h2>
      <div className="adm-u-bars">{s.days.map(d => <div key={d.day} title={`${d.day}: ${d.visitors} · ${d.views}`}><b>{d.visitors || ""}</b><span style={{ height: `${Math.max(2, d.visitors / maxDay * 100)}%` }} data-zero={!d.visitors || undefined} /><small>{fmt(Date.parse(d.day + "T12:00:00+07:00"), { day: "numeric", month: range > 14 ? undefined : "short" })}</small></div>)}</div></section>}
    <div className="adm-grid adm-u-grid">
      <section className="adm-card"><h2>{t("Pages")}</h2>
        {s.pages.length ? <div className="adm-scroll"><table className="adm-table adm-compact"><thead><tr><th>{t("Page")}</th><th>{t("Opened")}</th><th>{t("Visitors")}</th><th>{t("Avg time")}</th></tr></thead>
          <tbody>{s.pages.map(p => <tr key={p.section}><th scope="row">{t(p.section)}</th><td>{p.views}</td><td>{p.visitors}</td><td>{p.avgSeconds == null ? "—" : dur(p.avgSeconds)}</td></tr>)}</tbody></table></div> : <p className="adm-empty">{t("No visits yet.")}</p>}</section>
      <section className="adm-card"><h2>{t("Most pressed")}</h2>
        {s.actions.length ? <div className="adm-scroll"><table className="adm-table adm-compact"><thead><tr><th>{t("Button or link")}</th><th>{t("Page")}</th><th>{t("Times")}</th><th>{t("Visitors")}</th></tr></thead>
          <tbody>{s.actions.slice(0, 15).map(a => <tr key={a.section + a.label}><th scope="row">{a.label}</th><td>{t(a.section)}</td><td>{a.count}</td><td>{a.visitors}</td></tr>)}</tbody></table></div> : <p className="adm-empty">{t("No visits yet.")}</p>}</section>
    </div>
    <section className="adm-card adm-u-people"><h2>{t("Visitors")} <small>{t("newest first · open one to see each visit")}</small></h2>
      {s.visitors.length ? s.visitors.map(v => <Visitor key={v.id} v={v} when={when} dur={dur} page={page} fmt={fmt} />) : <p className="adm-empty">{t("No visits yet.")}</p>}
    </section>
    {self}
  </div>;
}

function Visitor({ v, when, dur, page, fmt }: { v: UsageVisitor; when: (ms: number) => string; dur: (s: number) => string; page: (p: string) => string; fmt: (ms: number, o: Intl.DateTimeFormatOptions) => string }) {
  const { t } = useI18n();
  const [label, setLabel] = useState(v.label ?? ""), [editing, setEditing] = useState(false), [saved, setSaved] = useState(v.label ?? "");
  const save = async () => { const r = await fetch("/api/admin/usage-label", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ visitor: v.id, label }) }).catch(() => null); if (r?.ok) { setSaved(label.trim()); setEditing(false); } };
  const Dev = v.device?.mobile ? Smartphone : Monitor;
  const name = saved || t("Visitor {n}", { n: v.n });
  return <details className="adm-u-person">
    <summary>
      <span className="adm-u-name"><Dev size={16} aria-hidden /><b>{name}</b>{saved && <small>{t("Visitor {n}", { n: v.n })}</small>}</span>
      <span className="adm-u-dev">{v.device ? `${v.device.os} · ${v.device.browser}` : "—"}{v.city ? ` · ${v.city}` : ""}</span>
      <span>{t("Last seen {when}", { when: when(v.last) })}</span>
      <span>{t("{n} visits", { n: v.sessions.length })} · {t("{n} pages", { n: v.views })} · {dur(v.seconds)}</span>
      <span className="adm-u-top">{v.topSections.map(x => t(x.section)).join(" · ")}</span>
      <ChevronDown size={16} aria-hidden className="adm-u-chev" />
    </summary>
    <div className="adm-u-body">
      <p className="adm-u-label">{editing ? <><input value={label} maxLength={40} placeholder={t("e.g. Head coach")} onChange={e => setLabel(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void save(); }} aria-label={t("Name this visitor")} />
        <button type="button" className="adm-btn" onClick={() => void save()}><Check size={14} aria-hidden />{t("Save")}</button></>
        : <button type="button" className="adm-btn adm-btn-quiet" onClick={() => setEditing(true)}><Pencil size={14} aria-hidden />{saved ? t("Rename") : t("Name this visitor")}</button>}
        <small>{t("First seen {when}", { when: when(v.first) })}{v.device ? ` · ${v.device.width}px · ${v.device.lang}` : ""}</small></p>
      {v.sessions.map(s => <section key={s.id} className="adm-u-visit">
        <h3>{when(s.start)} <small>{dur(s.seconds)} · {t("{n} pages", { n: s.views })} · {t("{n} buttons pressed", { n: s.clicks })}</small></h3>
        <ol>{s.events.filter((e: UsageEvent) => e.type !== "leave").map((e: UsageEvent, i: number) => <li key={i} data-type={e.type}>
          <time>{fmt(e.at ?? e.t, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</time>
          {e.type === "view" ? <Eye size={14} aria-hidden /> : <MousePointerClick size={14} aria-hidden />}
          {e.type === "view" ? <span>{t("Opened")} <b>{page(e.path)}</b></span> : <span>{t("Pressed")} <b>“{e.label}”</b> <small>{t("on {page}", { page: page(e.path) })}</small></span>}
        </li>)}</ol>
      </section>)}
    </div>
  </details>;
}
