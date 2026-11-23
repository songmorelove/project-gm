/** Back office › Members: the setup on this host, every member with their state, and the payments. */
import { googleConfig, membershipEnabled, membershipMode, memberSpace, mockPayments, sessionSecret, stateOf, trialSeconds, type Member, type MembershipMode, type Payment } from "./membership";
import { getDataMany, listMembers, listPayments, memberStoreKind } from "./membership-store.server";
import { publicClubs } from "./public-football-context";

/** What a member keeps (free mode): how many dream teams and followed schools, and their favourite club's name. */
export type MemberKept = { teams: number; schools: number; club: string | null };
export type MemberRow = Member & { state: ReturnType<typeof stateOf>; paid: number; payments: number; kept: MemberKept | null };
export type MembersReport = {
  mode: MembershipMode;
  setup: { enabled: boolean; store: "store" | "memory" | null; space: string; google: boolean; sessions: boolean; mockPayments: boolean; trialSeconds: number };
  members: MemberRow[];
  /** members shown with what they keep (the newest first), out of all of them */ shown: number;
  counts: { all: number; newThisWeek: number; activeThisWeek: number; withTeams: number };
  payments: Payment[];
};
/** Members listed with what they keep (one store read each, in one round trip). */
export const MEMBERS_SHOWN = 500;
const DAY_MS = 86_400_000;

const clubName = (id: string | null) => { if (!id) return null; const c = publicClubs.find(x => x.id === id); return c ? (c.nameTh ?? c.name) : id; };

export async function membersReport(now = Date.now()): Promise<MembersReport> {
  const store = memberStoreKind(), mode = membershipMode();
  const setup = { enabled: membershipEnabled(), store, space: memberSpace(), google: googleConfig() !== null, sessions: sessionSecret() !== null, mockPayments: mockPayments(), trialSeconds: trialSeconds() };
  if (!store) return { mode, setup, members: [], shown: 0, counts: memberCounts([], now), payments: [] };
  const [members, payments] = await Promise.all([listMembers(), mode === "free" ? Promise.resolve([] as Payment[]) : listPayments()]);
  const limit = trialSeconds();
  const shown = members.slice(0, MEMBERS_SHOWN);
  const kept = mode === "free" ? await getDataMany(shown.map(m => m.id)) : [];
  const rows: MemberRow[] = members.map((m, i) => {
    const mine = payments.filter(p => p.member === m.id), k = kept[i];
    return { ...m, state: stateOf(m, null, now, limit), paid: mine.reduce((a, p) => a + p.amount, 0), payments: mine.length,
      kept: k ? { teams: k.teams.length, schools: k.schools.length, club: clubName(k.club) } : null };
  });
  return { mode, setup, shown: shown.length, counts: memberCounts(rows, now), members: rows, payments: payments.slice(0, 200) };
}

/** Headline numbers for the free plan. */
export function memberCounts(rows: readonly MemberRow[], now = Date.now()) {
  const week = now - 7 * DAY_MS;
  return { all: rows.length, newThisWeek: rows.filter(m => m.createdAt >= week).length, activeThisWeek: rows.filter(m => Math.max(m.lastSeen, m.createdAt) >= week).length,
    withTeams: rows.filter(m => (m.kept?.teams ?? 0) > 0).length };
}
