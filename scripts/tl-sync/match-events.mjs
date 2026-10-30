/**
 * Read goals, cards and substitutions from an official Thai League "MATCH REPORT" PDF (English).
 *
 * The events table prints the player and minute as text; the event kind is a small icon image.
 * Icons are classified from their pixels (colour and how much of the icon is filled), never from
 * their position in the file. Penalty and own-goal marks come from the line-up block, where the
 * report prints "35' (OG)" or "90+4' (P)" next to the player.
 *
 * Nothing is guessed: an unknown icon, a row that does not fit the layout, or events that do not
 * reconcile with the line-up and the final score make the whole match "not readable", and the
 * app keeps showing the line-up only.
 */
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

const MINUTE = /^(\d{1,3})(?:\+(\d{1,2}))?'$/;
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

/** RGBA pixels -> 'goal' | 'yellow' | 'red' | 'sub_in' | 'sub_out' | null. */
export function classifyIcon({ data, width, height }) {
  const channels = data.length / (width * height);
  let r = 0, g = 0, b = 0, ink = 0;
  for (let p = 0; p < width * height; p++) {
    const alpha = channels === 4 ? data[p * channels + 3] : 255;
    const [pr, pg, pb] = [data[p * channels], data[p * channels + 1], data[p * channels + 2]];
    if (alpha < 128 || (pr > 235 && pg > 235 && pb > 235)) continue;
    r += pr; g += pg; b += pb; ink++;
  }
  if (!ink) return null;
  [r, g, b] = [r / ink, g / ink, b / ink];
  const fill = ink / (width * height);
  if (r > 200 && g > 180 && b < 80) return 'yellow';
  if (b > 200 && r < 60) return 'sub_in';
  if (r > 190 && g < 60 && b < 60) return fill > 0.55 ? 'red' : 'sub_out';
  if (r < 90 && g < 90 && b < 90 && Math.abs(r - g) < 15 && Math.abs(g - b) < 15) return 'goal';
  return null;
}

/** PDF bytes -> { rows: [{page, y, items:[{s,x,y}]}], icons: [{page, x, y, kind}] }. */
export async function readReportLayout(bytes) {
  const doc = await getDocument({ data: new Uint8Array(bytes), verbosity: 0, isEvalSupported: false }).promise;
  const rows = [], icons = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items = content.items.filter(it => it.str?.trim()).map(it => ({ s: it.str.trim(), x: it.transform[4], y: it.transform[5] }));
      const pageRows = [];
      for (const it of items.sort((a, b) => b.y - a.y || a.x - b.x)) {
        const row = pageRows.find(r => Math.abs(r.y - it.y) < 2.5);
        if (row) row.items.push(it); else pageRows.push({ page: n, y: it.y, items: [it] });
      }
      for (const r of pageRows) { r.items.sort((a, b) => a.x - b.x); rows.push(r); }

      const ops = await page.getOperatorList();
      let ctm = [1, 0, 0, 1, 0, 0]; const stack = []; const placed = [];
      for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i], args = ops.argsArray[i];
        if (fn === OPS.save) stack.push(ctm);
        else if (fn === OPS.restore) ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0];
        else if (fn === OPS.transform) ctm = mul(ctm, args);
        else if (fn === OPS.paintImageXObject && Math.abs(ctm[0]) < 12) placed.push({ id: args[0], x: ctm[4], y: ctm[5] });
      }
      const kinds = new Map();
      for (const { id } of placed) {
        if (kinds.has(id)) continue;
        const store = id.startsWith('g_') ? page.commonObjs : page.objs;
        const img = await new Promise(resolve => store.get(id, resolve));
        kinds.set(id, img?.data ? classifyIcon(img) : null);
      }
      for (const p of placed) icons.push({ page: n, x: p.x, y: p.y, kind: kinds.get(p.id) });
    }
  } finally { await doc.destroy(); }
  return { rows, icons };
}

const minuteValue = text => { const m = text.match(MINUTE); return m[2] ? `${m[1]}+${m[2]}` : Number(m[1]); };
const minuteOrder = m => typeof m === 'number' ? m * 100 : Number(m.split('+')[0]) * 100 + Number(m.split('+')[1]);

/** Layout -> raw events + (OG)/(P) marks. Throws when the layout is not the known one. */
export function parseMatchEvents({ rows, icons }) {
  const start = rows.findIndex(r => r.items.some(i => i.s === 'Match Events'));
  if (start < 0) throw new Error('No "Match Events" table');

  // Line-up block (above the events table on page 1): "[ 47 ] DF NAME (SHORT) 35' (OG)".
  // A two-line entry prints its "[ n ]" either on the first line or centred on the second line.
  const marks = [];
  const block = rows.slice(0, start).filter(r => r.page === rows[start].page);
  for (const side of ['home', 'away']) {
    const cells = block.map(row => row.items.filter(i => side === 'home' ? i.x < 297 : i.x >= 297).map(i => i.s).join(' '));
    const numberOf = text => text.match(/^\[\s*(\d{1,3})\s*\]/)?.[1];
    let last = null;
    cells.forEach((text, index) => {
      if (numberOf(text)) last = Number(numberOf(text));
      // The mark can wrap onto the next line: "... 61'" then "(OG) 62".
      const wrapped = text.match(/^\((OG|P)\)/);
      const before = [cells[index - 1], cells[index - 2]].map(c => c?.match(/(\d{1,3}(?:\+\d{1,2})?)'\s*$/)).find(Boolean);
      if (wrapped && before && last !== null) marks.push({ side, player: last, minute: minuteValue(before[1] + "'"), mark: wrapped[1] });
      for (const m of text.matchAll(/(\d{1,3}(?:\+\d{1,2})?)'\s*\((OG|P)\)/g)) {
        const next = cells[index + 1] ?? '';
        const below = !numberOf(text) && /^\[\s*\d{1,3}\s*\]\s*(GK|DF|MF|FW)?\s*$/.test(next) ? Number(numberOf(next)) : null;
        const player = numberOf(text) ? Number(numberOf(text)) : below ?? last;
        if (player === null) throw new Error(`(${m[2]}) mark without a player`);
        marks.push({ side, player, minute: minuteValue(m[1] + "'"), mark: m[2] });
      }
    });
  }

  // Goal icons in the line-up block, each with the minute printed to its right ("66'"). The events
  // table sometimes also lists goals the referee did not award; the block shows only counted goals.
  const blockGoals = [];
  for (const c of icons.filter(c => c.page === rows[start].page && c.kind === 'goal' && c.y > rows[start].y + 10)) {
    const row = block.find(r => Math.abs(r.y - c.y) < 3);
    const text = row?.items.find(i => i.x > c.x && i.x < c.x + 14)?.s;
    const minute = text?.match(/^(\d{1,3}(?:\+\d{1,2})?)'/); // "65'" or "65' (P)"
    if (minute) blockGoals.push({ side: c.x < 297 ? 'home' : 'away', minute: minuteValue(minute[1] + "'") });
  }

  const raw = [], special = { home: 0, away: 0 };
  const tableRows = rows.slice(start + 1);
  const minuteOf = row => row.items.filter(i => MINUTE.test(i.s) && i.x > 220 && i.x < 400);
  tableRows.forEach((row, index) => {
    const minuteItems = minuteOf(row);
    if (minuteItems.length !== 1) return;
    const mx = minuteItems[0].x;
    // Minute 0' rows are the penalty shoot-out, which is not part of the match score.
    if (minuteValue(minuteItems[0].s) === 0) return;
    const sideText = (r, side) => r.items.filter(i => side === 'home' ? i.x < mx - 5 : i.x > mx + 20).map(i => i.s).join(' ');
    let left = sideText(row, 'home'), right = sideText(row, 'away');
    // A long name wraps onto two lines; the minute can sit on either line or between them.
    if (!/\[\d{1,3}\]/.test(left + right)) {
      const near = [tableRows[index - 1], tableRows[index + 1]].filter(r => r && r.page === row.page && Math.abs(r.y - row.y) < 9 && !minuteOf(r).length);
      for (const r of near) { left = [sideText(r, 'home'), left].filter(Boolean).join(' '); right = [sideText(r, 'away'), right].filter(Boolean).join(' '); }
    }
    if (Boolean(left) === Boolean(right)) throw new Error(`Event row on both or neither side at ${minuteItems[0].s}`);
    const side = left ? 'home' : 'away';
    // An awarded result ("SPECIAL SCORE") is a goal for that side with no scorer.
    if (/^SPECIAL SCORE$/i.test((left || right).trim())) { special[side]++; return; }
    const number = (left || right).match(/\[(\d{1,3})\]/);
    if (!number) throw new Error(`Event row without a shirt number: ${left || right}`);
    // Icons sit in fixed slots either side of the minute column (the column moves between reports).
    const icon = icons.filter(c => c.page === row.page && Math.abs(c.y - row.y) < 3 &&
      (side === 'home' ? c.x > mx - 40 && c.x < mx - 15 : c.x > mx + 22 && c.x < mx + 48));
    if (icon.length !== 1 || !icon[0].kind) throw new Error(`Unreadable event icon at ${minuteItems[0].s} (${left || right})`);
    const name = (left || right).split('[')[0].replace(/\s+/g, ' ').trim();
    raw.push({ minute: minuteValue(minuteItems[0].s), side, player: Number(number[1]), name, kind: icon[0].kind });
  });
  return { raw, marks, special, blockGoals };
}

/**
 * Raw rows -> report events in the app's shape, checked against the line-up and the score.
 * lineups: { home: [{number, starter}], away: [...] }. Returns { events } or { problem }.
 */
export function buildEvents(parsed, match) {
  // A report can print a different shirt number than the official starting list for the same
  // player (re-registered numbers). Use the starting-list number when the full name matches one player.
  const key = n => String(n ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
  parsed = { ...parsed, raw: parsed.raw.map(e => {
    const team = match.lineups[e.side];
    if (!e.name || team.some(p => p.number === e.player)) return e;
    const same = team.filter(p => key(p.name) === key(e.name));
    return same.length === 1 ? { ...e, player: same[0].number } : e;
  }) };
  const first = reconcile(parsed, match);
  if (!first.problem?.startsWith('goals ') || !parsed.blockGoals) return first;
  // Second reading: keep only the table goals the line-up block confirms (same side and minute).
  const left = [...parsed.blockGoals];
  const raw = parsed.raw.filter(e => {
    if (e.kind !== 'goal') return true;
    const i = left.findIndex(g => g.side === e.side && String(g.minute) === String(e.minute));
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
  const second = reconcile({ ...parsed, raw }, match);
  if (!second.problem) return second;
  // Third reading: a "SPECIAL SCORE" row (a goal with no scorer) that the official score leaves out
  // (Ayutthaya PK v Chamchuri 2026/27: a home row at 25', final score 0-1) is dropped too, only when
  // the confirmed goals alone then equal the official score.
  const special = parsed.special ?? { home: 0, away: 0 };
  if (!special.home && !special.away) return first;
  const third = reconcile({ ...parsed, raw, special: { home: 0, away: 0 } }, match);
  return third.problem ? first : third;
}

function reconcile({ raw, marks, special = { home: 0, away: 0 } }, { lineups, homeScore, awayScore }) {
  const events = [];
  const shown = new Set();
  // Substitutions: per side and minute, the n-th "in" pairs with the n-th "out".
  const subs = new Map();
  for (const e of raw) {
    if (e.kind === 'sub_in' || e.kind === 'sub_out') {
      const key = `${e.side}|${e.minute}`;
      const s = subs.get(key) ?? { minute: e.minute, side: e.side, ins: [], outs: [], rows: [] };
      if (e.kind === 'sub_in') { s.ins.push(e.player); s.rows.push(raw.indexOf(e)); } else s.outs.push(e.player);
      subs.set(key, s);
    }
  }
  for (const s of subs.values()) {
    if (s.ins.length !== s.outs.length) return { problem: `substitution pairs do not match at ${s.minute}' (${s.side})` };
    s.ins.forEach((player, i) => events.push({ order: s.rows[i], minute: s.minute, side: s.side, type: 'substitution', player, out: s.outs[i] }));
  }
  for (const [index, e] of raw.entries()) {
    if (e.kind === 'sub_in' || e.kind === 'sub_out') continue;
    let type = e.kind;
    if (e.kind === 'goal') {
      const mark = marks.find(m => m.side === e.side && m.player === e.player && String(m.minute) === String(e.minute));
      type = mark?.mark === 'OG' ? 'own_goal' : mark?.mark === 'P' ? 'penalty_goal' : 'goal';
    }
    // A second yellow is printed as another yellow icon; a red icon is a direct red card.
    if (e.kind === 'yellow') { if (shown.has(`${e.side}|${e.player}`)) type = 'second_yellow'; shown.add(`${e.side}|${e.player}`); }
    if (e.kind === 'red') type = 'red_card';
    events.push({ order: index, minute: e.minute, side: e.side, type, player: e.player });
  }
  events.sort((a, b) => minuteOrder(a.minute) - minuteOrder(b.minute) || a.order - b.order);

  // Reconcile with the line-up and the official score.
  const squad = side => new Map(lineups[side].map(p => [p.number, p]));
  for (const e of events) {
    const team = squad(e.side);
    if (!team.has(e.player) || (e.out !== undefined && !team.has(e.out))) return { problem: `player ${e.player} not in the ${e.side} line-up` };
    if (e.type === 'substitution' && (team.get(e.player).starter)) return { problem: `substitute ${e.player} was a starter` };
  }
  const credit = { home: special.home, away: special.away };
  for (const e of events) {
    if (e.type === 'goal' || e.type === 'penalty_goal') credit[e.side]++;
    if (e.type === 'own_goal') credit[e.side === 'home' ? 'away' : 'home']++;
  }
  if (credit.home !== homeScore || credit.away !== awayScore) return { problem: `goals ${credit.home}-${credit.away} do not match the score ${homeScore}-${awayScore}` };
  for (const m of marks) {
    if (!events.some(e => e.side === m.side && e.player === m.player && String(e.minute) === String(m.minute) && e.type === (m.mark === 'OG' ? 'own_goal' : 'penalty_goal')))
      return { problem: `(${m.mark}) mark at ${m.minute}' has no matching goal` };
  }
  return { events: events.map(({ order, ...e }) => e) };
}

export async function readMatchEvents(bytes, match) {
  try {
    return buildEvents(parseMatchEvents(await readReportLayout(bytes)), match);
  } catch (error) {
    return { problem: error.message };
  }
}
