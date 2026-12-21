import { teamPicture } from "@/application/players-network-picture";
import { pictureResponse } from "@/application/players-network-picture.server";
import { teamPage } from "@/application/players-network-jobs.server";
import { isTeamId } from "@/application/players-network-teams";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The picture Facebook and LINE show for a shared team page.
export async function GET(_: Request, { params }: { params: Promise<{ handle: string }> }) {
  const h = (await params).handle, p = isTeamId(h) ? await teamPage(h).catch(() => null) : null;
  return pictureResponse(p && teamPicture(p.team, p.listings.length));
}
