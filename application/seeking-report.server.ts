// Back office › Players seeking a team: every profile (contact details included, for the owner's checks), its flags,
// its reports and how many people opened its contact details.
import { ageOn, flagsOf, type SeekFlag, type SeekProfile, type SeekReport } from "./seeking";
import { countLooks, listProfiles, listReports } from "./seeking-store.server";
import { bangkokDay } from "./seeking-http.server";

export type SeekingRow = SeekProfile & { age: number | null; flags: SeekFlag[]; reports: SeekReport[]; looks: number };
export type SeekingReport = { rows: SeekingRow[]; total: number; live: number; newToday: number; now: number };

export async function seekingReport(now = Date.now()): Promise<SeekingReport> {
  const [profiles, reports, looks] = await Promise.all([listProfiles(), listReports(), countLooks()]);
  const today = bangkokDay(now);
  const rows = profiles.map(p => {
    const mine = reports.filter(r => r.id === p.id);
    return { ...p, age: ageOn(p.dob, today), flags: flagsOf(p, profiles, mine.length, today, now), reports: mine, looks: looks.get(p.id) ?? 0 };
  });
  return { rows, total: rows.length, live: rows.filter(r => r.status === "active" && r.expiresAt > now).length,
    newToday: rows.filter(r => bangkokDay(r.createdAt) === today).length, now };
}
