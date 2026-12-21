/**
 * Back office › Players network (sprint 5): teams (blue tick requests first), and everything people reported —
 * posts, comments, team pages and listings — with what it points at, so the owner can act in one place.
 */
import { listReports, getPost, type Report } from "./players-network-social.server";
import { allTeams, getListing, getTeams, recentListings } from "./players-network-teams.server";
import { teamTypeTh } from "./players-network-teams";

export type AdminTeamRow = { id: string; name: string; type: string; region: string; verified: boolean; status: string; admins: { name: string; role: string }[];
  contact: string; ask: { at: number; note: string } | null; listings: number; roster: number; reports: number; createdAt: number };
export type AdminReportRow = { target: string; kind: "post" | "team" | "listing" | "seek"; label: string; href: string | null; count: number; reasons: string[]; last: number; comment?: string };
export type NetworkAdminReport = { teams: AdminTeamRow[]; reports: AdminReportRow[]; asks: number };

export async function networkAdminReport(): Promise<NetworkAdminReport> {
  const [teams, reports, listings] = await Promise.all([allTeams(), listReports(), recentListings(500)]);
  const byTarget = new Map<string, Report[]>();
  for (const r of reports) byTarget.set(r.post + (r.comment ? `#${r.comment}` : ""), [...(byTarget.get(r.post + (r.comment ? `#${r.comment}` : "")) ?? []), r]);
  const teamReports = (id: string) => reports.filter(r => r.post === id).length;
  const rows: AdminTeamRow[] = teams.map(t => ({ id: t.id, name: t.name, type: teamTypeTh(t.type), region: t.province || t.region, verified: t.verified, status: t.status,
    admins: t.admins.map(a => ({ name: a.name, role: a.role })), contact: t.contact, ask: t.verifyAsk, listings: listings.filter(l => l.team === t.id).length,
    roster: t.roster.length, reports: teamReports(t.id), createdAt: t.createdAt }))
    .sort((a, b) => Number(!!b.ask && !b.verified) - Number(!!a.ask && !a.verified) || b.reports - a.reports || b.createdAt - a.createdAt);
  const listingTeams = await getTeams([...byTarget.keys()].filter(k => k.startsWith("j-")).map(k => listings.find(l => l.id === k)?.team ?? "").filter(Boolean));
  const out: AdminReportRow[] = [];
  for (const [k, rs] of byTarget) {
    const target = rs[0].post, base = { target, count: rs.length, reasons: [...new Set(rs.map(r => r.reason).filter(Boolean))].slice(0, 5), last: Math.max(...rs.map(r => r.at)), comment: rs[0].comment };
    if (target.startsWith("t-")) { const t = teams.find(x => x.id === target); out.push({ ...base, kind: "team", label: t ? `ทีม: ${t.name}` : "ทีม (ลบแล้ว)", href: t ? `/o/${t.id}` : null }); }
    else if (target.startsWith("j-")) { const l = listings.find(x => x.id === target) ?? await getListing(target); out.push({ ...base, kind: "listing", label: l ? `ประกาศ: ${l.title} (${listingTeams.get(l.team)?.name ?? ""})` : "ประกาศ (ลบแล้ว)", href: l ? `/jobs/${l.id}` : null }); }
    else if (target.startsWith("seek-")) out.push({ ...base, kind: "seek", label: `โพสต์เปิดหาทีม ${target.slice(5)}`, href: `/p/${target.slice(5)}` });
    else { const p = await getPost(target).catch(() => null); out.push({ ...base, kind: "post", label: p ? `${rs[0].comment ? "ความเห็นใต้โพสต์" : "โพสต์"}ของ ${p.author.name}: ${p.body.slice(0, 80)}` : "โพสต์ (ลบแล้ว)", href: p?.author.handle ? `/p/${p.author.handle}` : null }); }
    void k;
  }
  return { teams: rows, reports: out.sort((a, b) => b.last - a.last), asks: rows.filter(r => r.ask && !r.verified).length };
}
