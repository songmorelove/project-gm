import { NextRequest, NextResponse } from "next/server";
import { requestWorkspaceOptions } from '@/application/request-workspace.server';
import {
  AuthenticationRequiredError,
  AuthorizationDeniedError,
} from "@/application/authorization";
import { saveSquadDepthPosition } from "@/application/server-application";
import { PROJECT_GM_ACCESS_TOKEN_COOKIE } from "@/application/session";
import { SquadDepthDataError } from "@/application/squad-depth";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function parseCommand(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new SquadDepthDataError("Invalid command.");
  const record = value as Record<string, unknown>;
  if (!/^[A-Z]{2}$/.test(String(record.positionCode ?? ""))) {
    throw new SquadDepthDataError("Invalid position code.");
  }
  if (!Array.isArray(record.playerIds) || record.playerIds.length > 30 ||
      record.playerIds.some((playerId) => typeof playerId !== "string" || !/^PLY_\d{6}$/.test(playerId))) {
    throw new SquadDepthDataError("Invalid player order.");
  }
  return { positionCode: String(record.positionCode), playerIds: record.playerIds as string[] };
}

export async function POST(request: NextRequest) {
  const requestOrigin = new URL(request.url).origin;
  if (request.headers.get("origin") !== requestOrigin) return json({ ok: false }, 403);

  let command;
  try {
    command = parseCommand(await request.json());
  } catch (error) {
    if (error instanceof SquadDepthDataError || error instanceof SyntaxError) return json({ ok: false }, 400);
    throw error;
  }

  const accessToken = request.cookies.get(PROJECT_GM_ACCESS_TOKEN_COOKIE)?.value;
  try {
    const depth = await saveSquadDepthPosition(accessToken, command,requestWorkspaceOptions(request));
    return json({ ok: true, depth });
  } catch (error) {
    if (error instanceof AuthenticationRequiredError) return json({ ok: false }, 401);
    if (error instanceof AuthorizationDeniedError) return json({ ok: false }, 403);
    if (error instanceof SquadDepthDataError) return json({ ok: false }, 422);
    throw error;
  }
}
