export const HISTORY_PAGE_SIZE = 5;

export function parseHistoryPage(value) {
  if (value === null) return 0;
  return /^(0|[1-9]\d{0,4})$/.test(value) ? Number(value) : null;
}

export class HistoryPageChangedError extends Error {}

// Validate one ordered, bounded provider page, not a claimed complete career.
export function readHistoryPage(rows, contentRange, {playerId, readerClubId, page}) {
  const offset = page * HISTORY_PAGE_SIZE;
  const range = contentRange?.match(/^(?:(\d+)-(\d+)|\*)\/(\d+)$/);
  if (!Array.isArray(rows) || !range || !Number.isSafeInteger(Number(range[3]))) throw Error('Invalid range');
  const total = Number(range[3]);
  if (page > 0 && offset >= total) throw new HistoryPageChangedError('History changed');
  const expected = Math.min(HISTORY_PAGE_SIZE, total - offset);
  if (rows.length !== expected || (expected ? Number(range[1]) !== offset || Number(range[2]) !== offset + expected - 1 : range[1] !== undefined)) throw Error('Incomplete page');
  const seen = new Set();
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const matches = rows.map(row => {
    const r = row.report, children = row.project_gm_public_match_performances;
    if (row.reader_club_id !== readerClubId || row.published !== true || !r || !Array.isArray(children) || children.length !== 1) throw Error('Audience mismatch');
    const p = children[0].performance;
    if (children[0].player_id !== playerId || p?.canonicalPlayerId !== playerId) throw Error('Player mismatch');
    const reference = JSON.stringify(['thaileague', r.season, r.tournament, r.sourceMatchNumber]);
    if (!/^\d{4}\/\d{2}$/.test(r.season ?? '') || !count(r.tournament) || !r.tournament || !count(r.sourceMatchNumber) || !r.sourceMatchNumber || row.source_reference !== reference || p.fixtureReference !== reference || !count(row.revision) || !row.revision || p.revision !== row.revision || seen.has(reference)) throw Error('Match identity mismatch');
    seen.add(reference);
    if (typeof r.home !== 'string' || typeof r.away !== 'string' || !r.home.trim() || !r.away.trim() || r.home === r.away || ![r.home, r.away].includes(p.club)) throw Error('Team mismatch');
    if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(Date.parse(r.date)) || new Date(r.date).toISOString().slice(0, 10) !== r.date) throw Error('Invalid date');
    if (![r.homeScore, r.awayScore, p.goals, p.ownGoals].every(count) || typeof p.starter !== 'boolean' || typeof p.appeared !== 'boolean' || (p.starter && !p.appeared) || (!p.appeared && (p.goals !== 0 || p.ownGoals !== 0))) throw Error('Invalid performance');
    if ((p.minutes !== null && !count(p.minutes)) || (p.assists !== null && !count(p.assists))) throw Error('Invalid optional statistics');
    return {canonicalPlayerId:playerId, sourceReference:reference, revision:row.revision, date:r.date, opponent:p.club === r.home ? r.away : r.home, home:r.home, away:r.away, homeScore:r.homeScore, awayScore:r.awayScore, selection:p.starter ? 'Started' : p.appeared ? 'Substitute used' : 'Unused substitute', goals:p.goals, ownGoals:p.ownGoals, minutes:p.minutes, assists:p.assists};
  });
  for (let i = 1; i < matches.length; i++) {
    const a = matches[i - 1], b = matches[i];
    if (a.date < b.date || (a.date === b.date && a.sourceReference > b.sourceReference)) throw Error('Unordered page');
  }
  return {matches, page, pageSize:HISTORY_PAGE_SIZE, total, hasPrevious:page > 0, hasNext:offset + matches.length < total};
}
