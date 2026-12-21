import { listingPicture } from "@/application/players-network-picture";
import { pictureResponse } from "@/application/players-network-picture.server";
import { listingPage } from "@/application/players-network-jobs.server";
import { isListingId } from "@/application/players-network-teams";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The picture Facebook and LINE show for a shared listing.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id, p = isListingId(id) ? await listingPage(id).catch(() => null) : null;
  return pictureResponse(p && listingPicture(p.card, p.open));
}
