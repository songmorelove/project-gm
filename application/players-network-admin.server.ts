/**
 * Back office › Players network: reads everything the console shows (players-network-admin.ts builds it). About a
 * dozen commands an open, whatever the number of people, so it does not eat into the free plan's month.
 */
import { listMembers } from "./membership-store.server";
import { buildConsole, type NetworkConsole, type NetworkVisits } from "./players-network-admin";
import { photosOf } from "./players-network-photo.server";
import { FEED_MAX, listReports, recentPosts, socialOf } from "./players-network-social.server";
import { allTeams, interestLists, recentListings } from "./players-network-teams.server";
import { NETWORK_SECTIONS, type UsageOverview } from "./usage";
import { usageReady } from "./usage-store.server";
import { usageOverview } from "./usage-summary.server";
import { countLooks, listBanned, listProfiles, listReports as listSeekReports } from "./seeking-store.server";

export async function networkConsole(now = Date.now()): Promise<NetworkConsole> {
  const [profiles, seekReports, looks, teams, listings, posts, reports, members, banned] = await Promise.all([
    listProfiles(), listSeekReports(), countLooks(), allTeams(), recentListings(500), recentPosts(FEED_MAX), listReports(), listMembers(), listBanned()]);
  const [photos, interest, social] = await Promise.all([
    photosOf(profiles.map(p => p.id)), interestLists(listings.map(l => l.id)), socialOf([...posts.map(p => p.id), ...profiles.map(p => `seek-${p.id}`)])]);
  return buildConsole({ now, profiles, seekReports, looks, photos, teams, listings, interest, posts, likes: social.likes, comments: social.comments, reports, members, banned });
}

/** Who opened the network's pages, today and over the last 7 days; null without a usage store. Always the live site's
 *  figures: the dev site does not count its own visits. */
export async function networkVisits(now = Date.now()): Promise<NetworkVisits | null> {
  if (!usageReady()) return null;
  const [day, week] = await Promise.all([usageOverview(1, now), usageOverview(7, now)]);
  const pages = (o: UsageOverview) => o.pages.filter(p => NETWORK_SECTIONS.has(p.section));
  const of = (o: UsageOverview) => ({ ...o.network, views: pages(o).reduce((n, p) => n + p.views, 0) });
  return { today: of(day), week: of(week), phone: week.visitorDays ? Math.round(week.mobile / week.visitorDays * 100) : null, bots: week.bots,
    pages: pages(week).map(p => ({ section: p.section, views: p.views, visitors: p.visitors })).sort((a, b) => b.views - a.views) };
}
