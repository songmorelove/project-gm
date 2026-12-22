/**
 * Back office › Players network: reads everything the console shows (players-network-admin.ts builds it). About a
 * dozen commands an open, whatever the number of people, so it does not eat into the free plan's month.
 */
import { listMembers } from "./membership-store.server";
import { buildConsole, type NetworkConsole } from "./players-network-admin";
import { photosOf } from "./players-network-photo.server";
import { FEED_MAX, listReports, recentPosts, socialOf } from "./players-network-social.server";
import { allTeams, interestLists, recentListings } from "./players-network-teams.server";
import { countLooks, listBanned, listProfiles, listReports as listSeekReports } from "./seeking-store.server";

export async function networkConsole(now = Date.now()): Promise<NetworkConsole> {
  const [profiles, seekReports, looks, teams, listings, posts, reports, members, banned] = await Promise.all([
    listProfiles(), listSeekReports(), countLooks(), allTeams(), recentListings(500), recentPosts(FEED_MAX), listReports(), listMembers(), listBanned()]);
  const [photos, interest, social] = await Promise.all([
    photosOf(profiles.map(p => p.id)), interestLists(listings.map(l => l.id)), socialOf([...posts.map(p => p.id), ...profiles.map(p => `seek-${p.id}`)])]);
  return buildConsole({ now, profiles, seekReports, looks, photos, teams, listings, interest, posts, likes: social.likes, comments: social.comments, reports, members, banned });
}
