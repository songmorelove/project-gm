/** Back office › Members: the setup on this host, every member with their state, and the payments. */
import { googleConfig, membershipEnabled, memberSpace, mockPayments, sessionSecret, stateOf, trialSeconds, type Member, type Payment } from "./membership";
import { listMembers, listPayments, memberStoreKind } from "./membership-store.server";

export type MemberRow = Member & { state: ReturnType<typeof stateOf>; paid: number; payments: number };
export type MembersReport = {
  setup: { enabled: boolean; store: "store" | "memory" | null; space: string; google: boolean; sessions: boolean; mockPayments: boolean; trialSeconds: number };
  members: MemberRow[];
  payments: Payment[];
};

export async function membersReport(now = Date.now()): Promise<MembersReport> {
  const store = memberStoreKind();
  const setup = { enabled: membershipEnabled(), store, space: memberSpace(), google: googleConfig() !== null, sessions: sessionSecret() !== null, mockPayments: mockPayments(), trialSeconds: trialSeconds() };
  if (!store) return { setup, members: [], payments: [] };
  const [members, payments] = await Promise.all([listMembers(), listPayments()]);
  const limit = trialSeconds();
  return {
    setup,
    members: members.map(m => {
      const mine = payments.filter(p => p.member === m.id);
      return { ...m, state: stateOf(m, null, now, limit), paid: mine.reduce((a, p) => a + p.amount, 0), payments: mine.length };
    }),
    payments: payments.slice(0, 200),
  };
}
