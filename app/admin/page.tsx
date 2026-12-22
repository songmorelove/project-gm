import { AdminHome, type HomeData } from "../admin-home";
import { networkConsole, networkVisits } from "@/application/players-network-admin.server";
import { sampleConsole, sampleVisits } from "@/application/players-network-admin-sample";
import { latestOf } from "@/application/players-network-admin";
import { mailState } from "@/application/players-network-mail.server";
import { photoReady } from "@/application/players-network-photo.server";
import { simEnabled } from "@/application/players-network-sim";
import { feedbackStoreKind, listFeedback } from "@/application/feedback-store.server";
import { signInReady } from "@/application/member-status.server";
import { countsUsage, quotaShare } from "@/application/usage";
import { storeMeter } from "@/application/usage-store.server";
import { alertTopic } from "@/application/visit-alert.server";

export const dynamic = "force-dynamic";

// Back office › Overview (22 Dec 2026, owner: what must the back office have for the site to be ready): the players
// network first. What waits, who came, who signed up, what is new, and whether this host is set up. Each part is read
// on its own, so one that cannot be read leaves the rest of the page. ?sample=1 (dev only) fills it with made-up people.
export default async function AdminHomePage({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  const canSample = simEnabled(), sample = canSample && (await searchParams).sample === "1", now = Date.now();
  const orNull = <T,>(p: Promise<T>): Promise<T | null> => p.catch(() => null);
  const [net, visits, feedback, meter, mail] = await Promise.all([
    sample ? sampleConsole(now) : orNull(networkConsole(now)), sample ? sampleVisits() : orNull(networkVisits(now)),
    feedbackStoreKind() ? orNull(listFeedback().then(rows => rows.filter(r => !r.done).length)) : null, orNull(storeMeter(now)), orNull(mailState(now))]);
  const waiting = (type: string) => net ? net.queue.filter(q => q.type === type).length : null;
  const data: HomeData = {
    todo: { report: waiting("report"), tick: waiting("tick"), held: waiting("held"), feedback }, growth: net?.growth ?? null, latest: net ? latestOf(net) : null, visits, now,
    ready: { alerts: !!alertTopic(), signIn: signInReady(), photos: photoReady(), mail, quota: meter ? quotaShare(meter) : null },
  };
  return <AdminHome data={data} live={countsUsage(process.env)} sample={sample} canSample={canSample} />;
}
