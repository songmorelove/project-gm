/**
 * One identity per player across competitions and seasons.
 *
 * The official squads carry a person id that is the same in every Thai League competition and season,
 * so those rows join on it. Rows rebuilt from starting lists (players no longer registered) carry no id:
 * they join an official person only when the evidence is unambiguous (same full name, or same date of
 * birth and a shared name), otherwise they stay their own person, scoped to the club unless the date of
 * birth is known. Nothing is guessed: a doubtful link stays two people.
 */

const STAT_KEYS = ['appearances', 'starts', 'minutes', 'goals', 'assists', 'yellowCards', 'redCards'];

export const nameWords = name => String(name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase().split(/[^A-Z]+/).filter(w => w.length > 1);
export const nameKey = name => [...new Set(nameWords(name))].sort().join(' ');

/** Sum one season's competitions; a figure missing in any competition makes the total unknown. */
export function seasonTotals(entries) {
  const out = {};
  for (const k of STAT_KEYS) {
    const values = entries.map(e => e.stats?.[k]);
    out[k] = values.length && values.every(v => typeof v === 'number') ? values.reduce((a, b) => a + b, 0) : null;
  }
  return out;
}

/**
 * datasets: published competition datasets (with .competition and .squads). Adds personKey and
 * seasonTotals to every squad row (in place) and returns the person index.
 */
export function buildPeople(datasets) {
  const people = new Map();
  const rows = [];
  for (const d of datasets) {
    const c = d.competition ?? {};
    for (const squad of Object.values(d.squads ?? {})) for (const row of squad) rows.push({ row, d, c });
  }
  // Official people first, indexed for the id-less rows.
  const byName = new Map(), byBirth = new Map();
  for (const { row } of rows) {
    if (row.providerPersonId == null) continue;
    const key = `p${row.providerPersonId}`;
    if (people.has(key)) continue;
    people.set(key, { key, personId: row.providerPersonId, name: row.name, birth: row.dateOfBirth ?? null });
    const n = nameKey(row.name);
    if (n) byName.set(n, [...(byName.get(n) ?? []), key]);
    if (row.dateOfBirth) byBirth.set(row.dateOfBirth, [...(byBirth.get(row.dateOfBirth) ?? []), key]);
  }
  const official = key => people.get(key);
  const linkKey = row => {
    if (row.providerPersonId != null) return `p${row.providerPersonId}`;
    const n = nameKey(row.name), dob = row.dateOfBirth ?? null;
    if (!n) return `l:#${row.team}|${row.shirtNumber}`;
    const agrees = key => !dob || !official(key).birth || official(key).birth === dob;
    const sameName = (byName.get(n) ?? []).filter(agrees);
    if (sameName.length === 1) return sameName[0];
    if (dob) {
      const words = new Set(nameWords(row.name).filter(w => w.length > 2));
      const sameBirth = (byBirth.get(dob) ?? []).filter(key => nameWords(official(key).name).some(w => words.has(w)));
      if (sameBirth.length === 1) return sameBirth[0];
    }
    return `l:${n}|${dob ?? row.team}`;
  };

  const index = new Map();
  for (const { row, d, c } of rows) {
    const key = linkKey(row);
    row.personKey = key;
    const person = index.get(key) ?? {
      key, personId: row.providerPersonId ?? null, name: null, nameTh: null, dateOfBirth: null, nationality: null,
      nationalityCode: null, photo: null, heightCm: null, position: null, entries: [],
    };
    // Official rows describe the person; rebuilt rows only fill what is still unknown.
    const officialRow = row.providerPersonId != null;
    for (const f of ['name', 'nameTh', 'dateOfBirth', 'nationality', 'nationalityCode', 'photo', 'heightCm', 'position']) {
      if (row[f] != null && (person[f] == null || (officialRow && person.personId === null))) person[f] = row[f];
    }
    if (officialRow) person.personId = row.providerPersonId;
    if (!person.entries.some(e => e.tournament === d.tournament && e.teamId === row.teamId)) {
      person.entries.push({
        seasonLabel: c.seasonLabel ?? null, tournament: d.tournament, kind: c.kind ?? null, competition: c.name ?? null,
        competitionTh: c.nameTh ?? null, teamId: row.teamId, team: row.team, shirtNumber: row.shirtNumber ?? null,
        source: officialRow ? 'official-squad' : 'match-reports', stats: row.stats ?? null,
      });
    }
    index.set(key, person);
  }
  const ORDER = { T1: 1, T2: 2, T3: 3, cup: 4 };
  for (const person of index.values()) person.entries.sort((a, b) =>
    String(b.seasonLabel).localeCompare(String(a.seasonLabel)) || (ORDER[a.kind] ?? 9) - (ORDER[b.kind] ?? 9) || a.tournament - b.tournament);
  // Squad rows get the player's season for that club across every competition (league + cups).
  const club = name => String(name ?? '').toUpperCase().replace(/\s+/g, ' ').trim();
  for (const { row, c } of rows) {
    const mine = index.get(row.personKey).entries.filter(e => e.seasonLabel === c.seasonLabel && club(e.team) === club(row.team));
    row.seasonTotals = seasonTotals(mine);
    row.seasonCompetitions = mine.map(e => e.tournament);
  }
  return [...index.values()].sort((a, b) => a.key.localeCompare(b.key));
}
