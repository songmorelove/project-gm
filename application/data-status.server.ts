import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Read-only summary of the official data pipeline outputs on disk (data/public + data/thaileague). */
export type DataCheck = { name: string; ok: boolean; detail: string };
export type DatasetStatus = {
  id: number; name: string | null; nameTh: string | null; latestResultDate: string | null;
  matches: number; finished: number; teams: number; players: number; checks: DataCheck[];
};
export type SyncRun = { startedAt: string; finishedAt: string; competitions: number; errors: number };
export type SourceFile = { file: string; url: string; retrievedAt: string; sha256: string; items?: number };
export type DataStatus = {
  generatedAt: string | null; datasets: DatasetStatus[]; runs: SyncRun[]; files: SourceFile[];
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
  const season = index?.season ?? (existsSync(base) ? readdirSync(base).filter(d => /^\d+$/.test(d)).sort().at(-1) : undefined);
  const manifest = season ? readJson<{ startedAt: string; finishedAt: string; source: string; files: SourceFile[] }>(join(base, String(season), 'manifest.json')) : null;
  return {
    generatedAt: index?.generatedAt ?? null,
    datasets: index?.datasets ?? [],
    runs: runs.slice(0, 8),
    files: manifest?.files ?? [],
    lastRun: manifest ? { startedAt: manifest.startedAt, finishedAt: manifest.finishedAt, source: manifest.source } : null,
  };
}
