import { NETWORK_PICTURE } from "@/application/players-network-picture";
import { pictureResponse } from "@/application/players-network-picture.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The players network's own link preview: the front page, หาคน, หางาน, teams and the forms.
export const GET = () => pictureResponse(NETWORK_PICTURE);
