/**
 * What the public pages show of teams and listings (sprint 5): หาทีม (/jobs), a listing (/jobs/<id>), a team page
 * (/o/<id>) and the team directory (/teams). Held listings (see players-network-teams.ts) and hidden teams stay out.
 */
import { provinceIn, provinceWords } from "./thai-provinces";
import { sharedReads } from "./shared-reads.server";
import { usageReady } from "./usage-store.server";
import { LISTING_KINDS, REGION_TH, listingHeld, listingOpen, moneyLine, posTh, publicTeam, teamTypeTh, whenTh, type Listing, type PublicTeam, type Team } from "./players-network-teams";
import { allTeams, getListing, getTeam, getTeams, interestCounts, recentListings } from "./players-network-teams.server";
import { profileStatuses } from "./seeking-store.server";
import type { TeamListing } from "./players-network-search";
import { isSimListing, isSimTeam, simEnabled, simWorld } from "./players-network-sim";

const bangkokDay = (now = Date.now()) => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
const ago = (ms: number, now = Date.now()) => {
  const m = Math.max(1, Math.round((now - ms) / 60_000));
  return m < 60 ? `${m} นาที` : m < 1440 ? `${Math.round(m / 60)} ชม.` : `${Math.round(m / 1440)} วัน`;
};
export const teamSub = (t: Pick<Team, "type" | "region" | "province">) => [teamTypeTh(t.type), t.province || REGION_TH[t.region]].filter(Boolean).join(" · ");

export function listingCard(l: Listing, t: Team, interested: number): TeamListing {
  const m = moneyLine(l), province = l.province || provinceIn(l.where) || provinceIn(t.province);
  return {
    id: l.id, href: `/jobs/${l.id}`, teamHref: `/o/${t.id}`, kind: l.kind, team: t.name, teamSub: teamSub(t), verified: t.verified, title: l.title,
    where: province && provinceIn(l.where) !== province ? `${l.where} · ${province}` : l.where, province, region: t.region, when: whenTh(l), positions: [posTh(l.positions)], ages: `${l.ageMin}–${l.ageMax} ปี`,
    level: LISTING_KINDS.find(k => k.id === l.kind)?.th ?? "", cost: m.text, costWarn: m.warn, date: l.date, posted: ago(l.createdAt), interested,
  };
}

/** Open listings anyone can see, newest first; `kind` narrows to one kind. */
export async function publicListings(kind = ""): Promise<TeamListing[]> {
  if (!usageReady()) return [];
  const today = bangkokDay();
  const all = (await recentListings(300, process.env, sharedReads)).filter(l => listingOpen(l, today) && (!kind || l.kind === kind));
  if (!all.length) return [];
  const teams = await getTeams(all.map(l => l.team), process.env, sharedReads);
  const shown = all.filter(l => { const t = teams.get(l.team); return t && t.status === "active" && !listingHeld(l, t); });
  const counts = await interestCounts(shown.map(l => l.id), process.env, sharedReads);
  return shown.map(l => listingCard(l, teams.get(l.team)!, counts.get(l.id) ?? 0));
}

export type ListingPage = { listing: Listing; team: PublicTeam; card: TeamListing; open: boolean; held: boolean };
export async function listingPage(id: string): Promise<ListingPage | null> {
  if (isSimListing(id)) {
    if (!simEnabled()) return null;
    const w = simWorld(), l = w.listings.find(x => x.id === id), t = l && w.teams.find(x => x.id === l.team);
    return l && t ? { listing: l, team: publicTeam(t), card: listingCard(l, t, w.interest.get(l.id) ?? 0), open: true, held: false } : null;
  }
  if (!usageReady()) return null;
  const l = await getListing(id, process.env, sharedReads);
  const t = l ? await getTeam(l.team, process.env, sharedReads) : null;
  if (!l || !t || l.status === "removed" || t.status === "removed") return null;
  const count = (await interestCounts([l.id], process.env, sharedReads)).get(l.id) ?? 0;
  return { listing: l, team: publicTeam(t), card: listingCard(l, t, count), open: listingOpen(l, bangkokDay()) && t.status === "active", held: listingHeld(l, t) };
}

export type TeamPage = { team: PublicTeam; listings: TeamListing[]; hidden: boolean };
export async function teamPage(id: string): Promise<TeamPage | null> {
  if (isSimTeam(id)) {
    if (!simEnabled()) return null;
    const w = simWorld(), t = w.teams.find(x => x.id === id);
    return t ? { team: publicTeam(t), listings: w.listings.filter(l => l.team === id).map(l => listingCard(l, t, w.interest.get(l.id) ?? 0)), hidden: false } : null;
  }
  if (!usageReady()) return null;
  const t = await getTeam(id, process.env, sharedReads);
  if (!t || t.status === "removed") return null;
  const today = bangkokDay();
  const ls = (await recentListings(300, process.env, sharedReads)).filter(l => l.team === t.id && listingOpen(l, today) && !listingHeld(l, t));
  const counts = await interestCounts(ls.map(l => l.id), process.env, sharedReads);
  // Only players whose profile is up: a hidden or banned one would link to a missing page.
  const status = await profileStatuses(t.roster.map(r => r.handle), sharedReads).catch(() => null);
  const roster = status ? t.roster.filter(r => ["active", "found"].includes(status.get(r.handle) ?? "")) : t.roster;
  return { team: publicTeam({ ...t, roster }), listings: ls.map(l => listingCard(l, t, counts.get(l.id) ?? 0)), hidden: t.status !== "active" };
}

/** The team directory: active teams, verified first, then by kind and name. */
export async function publicTeams(type = "", q = ""): Promise<PublicTeam[]> {
  if (!usageReady()) return [];
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return (await allTeams(process.env, sharedReads)).filter(t => t.status === "active" && (!type || t.type === type) &&
    words.every(w => [t.name, t.province, provinceWords(provinceIn(t.province)), REGION_TH[t.region], teamTypeTh(t.type)].join(" ").toLowerCase().includes(w)))
    .sort((a, b) => Number(b.verified) - Number(a.verified) || a.name.localeCompare(b.name, "th")).map(publicTeam);
}

/** The dev site's made-up crowd (players-network-sim.ts): its listings and teams, marked demo. */
export function simListingCards(kind = ""): TeamListing[] {
  const w = simWorld(), teams = new Map(w.teams.map(t => [t.id, t]));
  return w.listings.filter(l => !kind || l.kind === kind).map(l => ({ ...listingCard(l, teams.get(l.team)!, w.interest.get(l.id) ?? 0), demo: true }));
}
export function simTeams(type = "", q = ""): PublicTeam[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return simWorld().teams.filter(t => (!type || t.type === type) && words.every(w => [t.name, t.province, provinceWords(provinceIn(t.province)), REGION_TH[t.region], teamTypeTh(t.type)].join(" ").toLowerCase().includes(w)))
    .sort((a, b) => Number(b.verified) - Number(a.verified) || a.name.localeCompare(b.name, "th")).map(publicTeam);
}
