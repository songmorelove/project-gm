import { playerPicture } from "@/application/players-network-picture";
import { pictureResponse } from "@/application/players-network-picture.server";
import { profileByHandle } from "@/application/players-network-store.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The picture Facebook and LINE show for a shared player.
export async function GET(_: Request, { params }: { params: Promise<{ handle: string }> }) {
  const p = await profileByHandle((await params).handle).catch(() => null);
  return pictureResponse(p && playerPicture(p));
}
