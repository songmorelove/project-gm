/**
 * The back office filled with the dev site's made-up crowd (players-network-sim.ts), so the owner can see how the
 * page works before real people come. Dev only, to look at only: nothing here is in the database, so no button works.
 */
import { buildConsole, type NetworkConsole } from "./players-network-admin";
import type { NetworkVisits } from "./players-network-admin";
import { simWorld } from "./players-network-sim";
import { emptyInput, type SeekInput, type SeekProfile } from "./seeking";
import type { Comment, StoredPost } from "./players-network-social.server";

const HOUR = 3_600_000, DAY = 24 * HOUR;
const GROUP: Record<string, SeekInput["position"]> = { GK: "GK", CB: "DF", LB: "DF", RB: "DF", LW: "FW", RW: "FW", ST: "FW" };

export function sampleConsole(now = Date.now()): NetworkConsole {
  const w = simWorld(now), year = new Date(now).getUTCFullYear();
  // More people the nearer to today: person 1 joined just now, person 1,000 about 40 days ago.
  const joined = (i: number, n: number) => now - Math.round((i / n) ** 1.6 * 40 * DAY) - 10 * 60_000;
  const profiles: SeekProfile[] = w.people.map((p, i) => ({ ...emptyInput(), id: p.handle, owner: `m-${p.handle}`, name: p.name, dob: `${year - (p.age ?? 20) - 1}-12-31`, position: GROUP[p.positions[0]] ?? "MF",
    bio: p.bio ?? "", consent: true, status: i % 90 === 40 ? "hidden" : i % 70 === 30 ? "found" : "active", createdAt: joined(i, w.people.length), updatedAt: joined(i, w.people.length), expiresAt: joined(i, w.people.length) + 60 * DAY }));
  const teams = w.teams.map((t, i) => ({ ...t, contact: "ช่องทางติดต่อตัวอย่าง", createdAt: joined(i, w.teams.length), verified: t.verified && i > 1,
    verifyAsk: i === 0 || (!t.verified && i % 9 === 0) ? { at: now - (i + 2) * HOUR, note: "ส่งลิงก์เพจทางการของทีมมาให้ตรวจ" } : null }));
  const listings = w.listings.map(l => ({ ...l, dateEnd: l.dateEnd || l.date }));
  const interest = new Map(listings.map(l => [l.id, Array.from({ length: w.interest.get(l.id) ?? 0 }, (_, k) => ({ at: Math.min(now, l.createdAt + (k + 1) * 5 * HOUR) }))]));
  const posts: StoredPost[] = w.feed.filter(p => p.author.handle).map((p, i) => ({ id: p.id, at: now - Math.round(i ** 1.5 * 0.4 * HOUR) - 5 * 60_000, owner: `m-${p.author.handle}`,
    author: { handle: p.author.handle!, name: p.author.name, sub: p.author.sub, minor: false }, body: p.body, clip: null }));
  const comments = new Map<string, Comment[]>(posts.slice(0, 40).map((p, i) => [p.id, Array.from({ length: i % 4 }, (_, k) => ({ id: `c${k}`, at: p.at + (k + 1) * 60_000, owner: `m-${w.people[i * 3 + k].handle}`,
    name: w.people[i * 3 + k].name, handle: w.people[i * 3 + k].handle, body: ["สู้ๆ ครับ", "ทักแชทไปแล้วนะครับ", "โอนค่าสมัครมาก่อน เดี๋ยวพาไปคัดตัว"][k] }))]));
  const scam = posts.slice(0, 40).find(p => comments.get(p.id)?.length === 3);
  return buildConsole({ now, profiles, teams, listings, interest, posts, comments, likes: new Map(posts.map((p, i) => [p.id, Array(i * 7 % 60).fill("m")])),
    looks: new Map(w.people.map((p, i) => [p.handle, i * 13 % 25])), photos: new Map(w.people.filter(p => p.photo).map(p => [p.handle, p.photo!])),
    seekReports: [{ id: w.people[4].handle, reason: "fake: ใช้รูปคนอื่น", at: now - 3 * HOUR, by: null }, { id: w.people[4].handle, reason: "fake", at: now - 9 * HOUR, by: null }],
    reports: [{ at: now - HOUR, by: "m", post: listings[2].id, reason: "ให้โอนค่าสมัครก่อน" }, ...(scam ? [{ at: now - 2 * HOUR, by: "m", post: scam.id, comment: "c2", reason: "หลอกให้โอนเงิน" }] : [])],
    members: profiles.flatMap((p, i) => [{ id: p.owner, name: p.name, email: "", createdAt: p.createdAt }, ...(i % 3 === 0 ? [{ id: `x${i}`, name: "", email: "", createdAt: p.createdAt }] : [])]), banned: new Map() });
}

/** Made-up visits for the overview's sample, in the shape usageOverview() gives. */
export function sampleVisits(): NetworkVisits {
  return { today: { visitors: 214, profile: 61, views: 1180 }, week: { visitors: 1190, profile: 342, views: 6840 }, phone: 88, bots: 37,
    pages: [["Players feed", 2310, 804], ["Trials and openings", 1520, 611], ["Find players", 1105, 402], ["Player profile page", 830, 377], ["Profile form", 512, 298], ["Team page (network)", 341, 190], ["Create a team page", 58, 41]]
      .map(([section, views, visitors]) => ({ section: String(section), views: Number(views), visitors: Number(visitors) })) };
}
