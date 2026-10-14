/**
 * Read an official Thai League "STARTING LIST" PDF (English) into structured line-ups.
 * Pure Node (pdfjs-dist), no OCR, no guessing: rows are read from the PDF text layer
 * by position, and the result is validated (11 starters per team, unique shirt numbers,
 * one captain). Anything that does not fit the known layout throws instead of guessing.
 */
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const POSITIONS = new Set(['GK', 'DF', 'MF', 'FW']);
const DOB = /^(\d{2})-(\d{2})-(\d{4})$/;

/** PDF bytes -> rows of {x, s} text items, top to bottom, page by page. */
export async function pdfRows(bytes) {
  const doc = await getDocument({ data: new Uint8Array(bytes), verbosity: 0, isEvalSupported: false }).promise;
  const rows = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    const items = content.items.filter(it => it.str?.trim()).map(it => ({ s: it.str.trim(), x: it.transform[4], y: it.transform[5] }));
    const pageRows = [];
    for (const it of items.sort((a, b) => b.y - a.y || a.x - b.x)) {
      const row = pageRows.find(r => Math.abs(r.y - it.y) < 2.5);
      if (row) row.items.push(it); else pageRows.push({ y: it.y, items: [it] });
    }
    for (const r of pageRows) rows.push({ page: n, items: r.items.sort((a, b) => a.x - b.x) });
  }
  await doc.destroy();
  return rows;
}

function playerRow(items) {
  const [first, nameItem, ...rest] = items;
  if (!first || first.x > 45 || !/^\d{1,3}$/.test(first.s) || !nameItem) return null;
  const posIndex = rest.findIndex(it => POSITIONS.has(it.s) && it.x >= 255 && it.x < 300);
  if (posIndex < 0) return null;
  const flags = rest.slice(0, posIndex).map(it => it.s);
  const after = rest.slice(posIndex + 1);
  const dobItem = after.find(it => DOB.test(it.s));
  const jersey = after.filter(it => !DOB.test(it.s) && it.x < (dobItem?.x ?? 400)).map(it => it.s).join(' ') || null;
  const d = dobItem?.s.match(DOB);
  return {
    number: Number(first.s), name: nameItem.s.replace(/\s+/g, ' '), position: rest[posIndex].s,
    captain: flags.includes('(C)'), foreign: flags.includes('F'), u21: flags.includes('U21'),
    shirtName: jersey, dateOfBirth: d ? `${d[3]}-${d[2]}-${d[1]}` : null,
  };
}

/**
 * A very long name wraps: the first part prints on the line above the shirt number and the rest
 * (with any flags) on the line below, leaving the number row without a name. Join those lines.
 */
function mergeWrappedNames(rows) {
  const nameOnly = r => r && r.items[0].x > 45 && r.items[0].x < 60 && r.items.every(i => i.x < 255);
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i], [first, second] = row.items;
    const bare = first && first.x < 45 && /^\d{1,3}$/.test(first.s) && second && second.x >= 255;
    if (!bare) { out.push(row); continue; }
    const yOf = r => r.items[0].y;
    const near = r => r && r.page === row.page && Math.abs(yOf(r) - yOf(row)) < 9 && nameOnly(r);
    const above = near(out[out.length - 1]) ? out.pop() : null;
    const below = near(rows[i + 1]) ? rows[++i] : null;
    const parts = [above, below].filter(Boolean).flatMap(r => r.items);
    const name = parts.filter(it => it.x < 60).map(it => it.s).join(' ');
    if (!name) { if (above) out.push(above); if (below) i--; out.push(row); continue; }
    const flags = parts.filter(it => it.x >= 60);
    out.push({ ...row, items: [first, { s: name, x: 50, y: first.y }, ...flags, ...row.items.slice(1)].sort((a, b) => a.x - b.x) });
  }
  return out;
}

/** Rows (from pdfRows) -> { matchNumber, date, kickoff, teams: [{ name, headCoach, starters, substitutes }] }. */
export function parseStartingList(rows) {
  rows = mergeWrappedNames(rows);
  const text = rows.map(r => r.items.map(i => i.s).join(' '));
  if (!text.some(t => /STARTING LIST/.test(t))) throw new Error('Not a starting list');
  const matchNumber = Number(text.join('\n').match(/Match No\.\s*(\d+)/)?.[1]) || null;
  const dateLine = text.find(t => /\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) \d{4}/.test(t));
  const dm = dateLine?.match(/(\d{1,2}) (\w+) (\d{4})(?:\s+(\d{2}:\d{2}))?/);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const date = dm ? `${dm[3]}-${String(months.indexOf(dm[2]) + 1).padStart(2, '0')}-${dm[1].padStart(2, '0')}` : null;

  // Title line: "HOME CLUB   VS   AWAY CLUB".
  const norm = t => t.replace(/\s+/g, ' ').trim().toUpperCase();
  const vsRow = rows.find(r => r.items.some(i => i.s === 'VS'));
  const titleTeams = new Set(vsRow ? vsRow.items.filter(i => i.s !== 'VS').map(i => norm(i.s)) : []);
  const teams = [];
  let team = null, section = 'starters', closed = true, lastLeft = null;
  for (const row of rows) {
    const [first, second] = row.items;
    if (!first) continue;
    // The column header ("#  Name  Pos ...") opens a team block; its name is the last left-margin
    // line above it (used when the name differs from the title line and no kit colours are printed).
    if (first.s === '#' && closed && lastLeft) {
      const existing = teams.find(t => t.name === lastLeft);
      if (!existing) { team = { name: lastLeft, headCoach: null, starters: [], substitutes: [] }; teams.push(team); section = 'starters'; closed = false; }
      continue;
    }
    if (first.x < 45 && !/^\d/.test(first.s) && !/:/.test(first.s) && !/^(#|Substitutes|Competition Statistic)$/.test(first.s) && row.items.length <= 2) lastLeft = first.s.replace(/\s+/g, ' ');
    // Team header: one of the two clubs named in the title line, at the left margin (kit colours,
    // when printed, sit on the right: "RED, RED, RED").
    const headerName = first.x < 45 && !/^\d/.test(first.s) && (titleTeams.has(norm(first.s)) || (second && second.x > 380 && /,/.test(second.s)));
    if (headerName) {
      const name = first.s.replace(/\s+/g, ' ');
      const existing = teams.find(t => t.name === name);
      if (existing) { team = existing; } // same team continues on the next page (keeps its section)
      else { team = { name, headCoach: null, starters: [], substitutes: [] }; teams.push(team); section = 'starters'; }
      closed = false;
      continue;
    }
    if (!team) continue;
    if (first.s === 'Substitutes') { section = 'substitutes'; continue; }
    if (/^Head Coach:?$/.test(first.s)) { closed = true; team.headCoach = /^Team Manager/.test(second?.s ?? '') ? null : second?.s.replace(/\s*\(\s*\w+\s*\)\s*$/, '').trim() || null; continue; }
    const player = playerRow(row.items);
    if (player) team[section].push(player);
  }
  return { matchNumber, date, kickoff: dm?.[4] ?? null, teams };
}

/** Throws when the line-up does not look like an official team sheet. */
export function validateStartingList(sheet) {
  if (sheet.teams.length !== 2) throw new Error(`Expected 2 teams, found ${sheet.teams.length}`);
  for (const t of sheet.teams) {
    if (t.starters.length !== 11) throw new Error(`${t.name}: ${t.starters.length} starters`);
    const numbers = [...t.starters, ...t.substitutes].map(p => p.number);
    if (new Set(numbers).size !== numbers.length) throw new Error(`${t.name}: duplicate shirt number`);
    // Some clubs' sheets print their goalkeeper with an outfield position; positions are shown as printed.
    if (t.starters.filter(p => p.position === 'GK').length > 1) throw new Error(`${t.name}: starting goalkeeper count`);
    if ([...t.starters, ...t.substitutes].filter(p => p.captain).length > 1) throw new Error(`${t.name}: more than one captain`);
  }
  return sheet;
}

export async function readStartingList(bytes) {
  return validateStartingList(parseStartingList(await pdfRows(bytes)));
}
