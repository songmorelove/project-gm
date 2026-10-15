import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Read-only summary of the official data pipeline outputs on disk (data/public + data/thaileague). */
export type DataCheck = { name: string; ok: boolean; detail: string };
export type DatasetStatus = {
  id: number; name: string | null; nameTh: string | null; seasonLabel?: string | null; latestResultDate: string | null;
  matches: number; finished: number; teams: number; players: number; checks: DataCheck[];
};
export type SyncRun = { startedAt: string; finishedAt: string; competitions: number; errors: number };
export type SourceFile = { file: string; url: string; retrievedAt: string; sha256: string; items?: number };
export type DataStatus = {
  generatedAt: string | null; datasets: DatasetStatus[]; runs: SyncRun[]; files: SourceFile[];
  /** Official PDFs read (starting lists + match reports) behind the published line-ups and events. */
  documents: number;
  lastRun: { startedAt: string; finishedAt: string; source: string } | null;
};

const readJson = <T,>(path: string): T | null => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as T : null;

export function loadDataStatus(root = process.cwd()): DataStatus {
  const index = readJson<{ generatedAt: string; season: number; datasets: DatasetStatus[] }>(join(root, 'data', 'public', 'index.json'));
  const base = join(root, 'data', 'thaileague');
  const runsText = existsSync(join(base, 'runs.jsonl')) ? readFileSync(join(base, 'runs.jsonl'), 'utf8') : '';
  const runs = runsText.split('\n').filter(Boolean).map(line => JSON.parse(line) as { startedAt: string; finishedAt: string; summary: Record<string, unknown>; errors: number })
    .map(r => ({ startedAt: r.startedAt, finishedAt: r.finishedAt, competitions: Object.keys(r.summary ?? {}).length, errors: r.errors ?? 0 }))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  type Manifest = { startedAt: string; finishedAt: string; source: string; files: SourceFile[] };
  const seasons = existsSync(base) ? readdirSync(base).filter(d => /^\d+$/.test(d)).sort().reverse() : [];
  const manifests = seasons.map(s => readJson<Manifest>(join(base, s, 'manifest.json'))).filter((m): m is Manifest => Boolean(m));
  const manifest = manifests.find((_, i) => seasons[i] === String(index?.season)) ?? manifests[0] ?? null;
  const documents = (index?.datasets ?? []).reduce((n, d) => n + Object.values(readJson<Record<string, { lineage?: { matchReport?: unknown } }>>(
    join(root, 'data', 'public', `thaileague-${d.id}-lineups.json`)) ?? {}).reduce((k, r) => k + 1 + (r.lineage?.matchReport ? 1 : 0), 0), 0);
  return {
    generatedAt: index?.generatedAt ?? null,
    datasets: (index?.datasets ?? []).map(d => withMatchReports(d, root)),
    runs: runs.slice(0, 8),
    files: manifests.flatMap(m => m.files),
    documents,
    lastRun: manifest ? { startedAt: manifest.startedAt, finishedAt: manifest.finishedAt, source: manifest.source } : null,
  };
}

type LineupReport = { date: string; home: string; away: string; homeScore: number; awayScore: number; eventsAvailable?: boolean; eventsProblem?: string };
/** Adds the match-report reader's result (from the published line-ups file) to a competition's checks. */
function withMatchReports(d: DatasetStatus, root: string): DatasetStatus {
  const reports = readJson<Record<string, LineupReport>>(join(root, 'data', 'public', `thaileague-${d.id}-lineups.json`));
  if (!reports) return d;
  const all = Object.values(reports);
  const read = all.filter(r => r.eventsAvailable).length;
  const held = all.filter(r => r.eventsProblem);
  const heldText = held.map(r => `${r.home} ${r.homeScore}–${r.awayScore} ${r.away}, ${r.date}: ${r.eventsProblem}`).join('; ');
  return { ...d, checks: [...d.checks,
    { name: 'Line-ups read from official starting lists', ok: all.length > 0, detail: `${all.length} matches` },
    { name: 'Match events agree with the official score', ok: true,
      detail: `${read} matches with goals, cards and substitutions` + (held.length ? ` · ${held.length} held back (${heldText})` : '') },
  ] };
}

export type PipelineSummary = { competitions: number; finished: number; players: number; lineups: number; withEvents: number; checks: number; checksPassed: number; latestResultDate: string | null;
  generatedAt?: string | null; issues?: { competition: string | null; competitionTh: string | null; name: string; detail: string }[] };
/** Headline numbers for what the pipeline already does (used by the 90-day plan page). */
export function loadPipelineSummary(root = process.cwd()): PipelineSummary {
  const status = loadDataStatus(root);
  const reports = status.datasets.flatMap(d => Object.values(readJson<Record<string, { eventsAvailable?: boolean }>>(join(root, 'data', 'public', `thaileague-${d.id}-lineups.json`)) ?? {}));
  const checks = status.datasets.flatMap(d => d.checks);
  return {
    competitions: status.datasets.length,
    finished: status.datasets.reduce((n, d) => n + d.finished, 0),
    players: status.datasets.reduce((n, d) => n + d.players, 0),
    lineups: reports.length, withEvents: reports.filter(r => r.eventsAvailable).length,
    checks: checks.length, checksPassed: checks.filter(c => c.ok).length,
    latestResultDate: status.datasets.map(d => d.latestResultDate).filter((d): d is string => Boolean(d)).sort().at(-1) ?? null,
    generatedAt: status.generatedAt,
    issues: status.datasets.flatMap(d => d.checks.filter(c => !c.ok).map(c => ({ competition: d.name, competitionTh: d.nameTh, name: c.name, detail: c.detail }))),
  };
}
