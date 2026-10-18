import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { loadDataStatus, type DataCheck } from './data-status.server';

/**
 * Read-only views of the published data store for the back office (/admin). Everything comes from the files the
 * pipeline commits (data/public, data/thaileague, the update workflow). No database is read or written here.
 */
const readJson = <T,>(path: string): T | null => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as T : null;

type IndexDataset = { id: number; season: number; seasonLabel?: string | null; kind?: string | null; name: string | null; nameTh: string | null;
  file?: string; lineupsFile?: string; latestResultDate: string | null; matches: number; finished: number; teams: number; players: number; checks: DataCheck[] };
type LineupRow = { date?: string; home?: string; away?: string; homeScore?: number; awayScore?: number; eventsAvailable?: boolean; eventsProblem?: string };

export type AdminDataset = {
  id: number; seasonLabel: string | null; kind: string | null; name: string | null; nameTh: string | null;
  matches: number; finished: number; teams: number; players: number; latestResultDate: string | null;
  lineups: number; withEvents: number; held: { match: string; date: string | null; problem: string }[];
  checks: number; checksPassed: number; bytes: number;
};
export type AdminFile = { file: string; group: 'competition' | 'lineups' | 'people' | 'crests' | 'index' | 'other'; bytes: number };
export type AdminSource = { season: string; file: string; url: string; retrievedAt: string; sha256: string; items?: number };
export type AdminDatabase = {
  generatedAt: string | null; datasets: AdminDataset[]; files: AdminFile[]; sources: AdminSource[];
  people: { total: number; withBirthDate: number; multiCompetition: number; files: number };
};

const size = (path: string) => existsSync(path) ? statSync(path).size : 0;
const groupOf = (f: string): AdminFile['group'] => /-lineups\.json$/.test(f) ? 'lineups' : /^thaileague-\d+\.json$/.test(f) ? 'competition'
  : /^people-\d+\.json$/.test(f) ? 'people' : f === 'club-crests.json' ? 'crests' : f === 'index.json' ? 'index' : 'other';

export function loadAdminDatabase(root = process.cwd()): AdminDatabase {
  const pub = join(root, 'data', 'public');
  const index = readJson<{ generatedAt: string; datasets: IndexDataset[] }>(join(pub, 'index.json'));
  // Same checks as the Data checks page (index checks + the match-report reader's two).
  const checksOf = new Map(loadDataStatus(root).datasets.map(d => [d.id, d.checks]));
  const datasets = (index?.datasets ?? []).map((d): AdminDataset => {
    const lineupsFile = d.lineupsFile ?? `thaileague-${d.id}-lineups.json`;
    const rows = Object.values(readJson<Record<string, LineupRow>>(join(pub, lineupsFile)) ?? {});
    return {
      id: d.id, seasonLabel: d.seasonLabel ?? null, kind: d.kind ?? null, name: d.name, nameTh: d.nameTh,
      matches: d.matches, finished: d.finished, teams: d.teams, players: d.players, latestResultDate: d.latestResultDate,
      lineups: rows.length, withEvents: rows.filter(r => r.eventsAvailable).length,
      held: rows.filter(r => r.eventsProblem).map(r => ({ match: `${r.home ?? '—'} ${r.homeScore ?? '—'}–${r.awayScore ?? '—'} ${r.away ?? '—'}`, date: r.date ?? null, problem: r.eventsProblem! })),
      checks: (checksOf.get(d.id) ?? d.checks).length, checksPassed: (checksOf.get(d.id) ?? d.checks).filter(c => c.ok).length,
      bytes: size(join(pub, d.file ?? `thaileague-${d.id}.json`)) + size(join(pub, lineupsFile)),
    };
  });
  const names = existsSync(pub) ? readdirSync(pub).filter(f => f.endsWith('.json')).sort() : [];
  const files = names.map(file => ({ file, group: groupOf(file), bytes: size(join(pub, file)) }));
  let total = 0, withBirthDate = 0, multiCompetition = 0;
  const peopleFiles = names.filter(f => groupOf(f) === 'people');
  for (const f of peopleFiles) {
    const people = Object.values(readJson<Record<string, { dateOfBirth?: string | null; entries?: { tournament?: number }[] }>>(join(pub, f)) ?? {});
    total += people.length;
    withBirthDate += people.filter(p => p.dateOfBirth).length;
    multiCompetition += people.filter(p => new Set((p.entries ?? []).map(e => e.tournament)).size > 1).length;
  }
  const base = join(root, 'data', 'thaileague');
  const seasons = existsSync(base) ? readdirSync(base).filter(d => /^\d+$/.test(d)).sort().reverse() : [];
  const sources = seasons.flatMap(season => (readJson<{ files: Omit<AdminSource, 'season'>[] }>(join(base, season, 'manifest.json'))?.files ?? [])
    .map(f => ({ season, ...f })));
  return { generatedAt: index?.generatedAt ?? null, datasets, files, sources, people: { total, withBirthDate, multiCompetition, files: peopleFiles.length } };
}

export type AdminRunCompetition = { id: string; name: string; season: number | null; matches: number; finished: number; teams: number; players: number;
  latestResult: string | null; pdfs: { downloaded: number; cached: number; failed: number } | null };
export type AdminRun = { startedAt: string; finishedAt: string; seconds: number; errors: number; seasons: number[]; competitions: AdminRunCompetition[] };
export type AdminSchedule = { cron: string; note: string; nextRun: string | null };
export type AdminUpdates = { runs: AdminRun[]; schedule: AdminSchedule[]; workflow: string | null };

/** Next time a simple "m h * * *" (UTC) cron fires after `from`. Other shapes return null rather than a guess. */
export function nextDaily(cron: string, from = new Date()): string | null {
  const m = /^(\d{1,2})\s+(\d{1,2})\s+\*\s+\*\s+\*$/.exec(cron.trim());
  if (!m) return null;
  const at = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), Number(m[2]), Number(m[1])));
  if (at.getTime() <= from.getTime()) at.setUTCDate(at.getUTCDate() + 1);
  return at.toISOString();
}

export function loadAdminUpdates(root = process.cwd(), now = new Date()): AdminUpdates {
  const path = join(root, 'data', 'thaileague', 'runs.jsonl');
  const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
  type Raw = { startedAt: string; finishedAt: string; seasons?: number[]; errors?: number; summary?: Record<string, { season?: number; name?: string; matches?: number; finished?: number; teams?: number; players?: number; latestResult?: string | null; pdfs?: { downloaded?: number; cached?: number; failed?: number } }> };
  const runs = text.split('\n').filter(Boolean).map(line => JSON.parse(line) as Raw).map((r): AdminRun => ({
    startedAt: r.startedAt, finishedAt: r.finishedAt, errors: r.errors ?? 0, seasons: r.seasons ?? [],
    seconds: Math.max(0, Math.round((Date.parse(r.finishedAt) - Date.parse(r.startedAt)) / 1000)),
    competitions: Object.entries(r.summary ?? {}).map(([id, c]) => ({ id, name: c.name ?? id, season: c.season ?? null,
      matches: c.matches ?? 0, finished: c.finished ?? 0, teams: c.teams ?? 0, players: c.players ?? 0, latestResult: c.latestResult ?? null,
      pdfs: c.pdfs ? { downloaded: c.pdfs.downloaded ?? 0, cached: c.pdfs.cached ?? 0, failed: c.pdfs.failed ?? 0 } : null })),
  })).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const wf = join(root, '.github', 'workflows', 'update-data.yml');
  const yml = existsSync(wf) ? readFileSync(wf, 'utf8') : '';
  const schedule = [...yml.matchAll(/cron:\s*"([^"]+)"\s*(?:#\s*(.*))?/g)].map(m => ({ cron: m[1], note: (m[2] ?? '').trim(), nextRun: nextDaily(m[1], now) }));
  return { runs, schedule, workflow: yml ? 'update-data.yml' : null };
}
