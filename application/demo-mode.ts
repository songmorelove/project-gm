import type { ClubWorkspace } from './club-context';

const DEMO_CLUB_ID = 'DEMO_PUBLIC_POLICE_TERO';
/** Client-safe: true for the display-only demo workspace. */
export const isDemoWorkspace = (workspace: { clubId?: string } | null | undefined) => workspace?.clubId === DEMO_CLUB_ID;

/**
 * Local presentation mode: the four public pages render from the official public
 * dataset with no sign-in and no database access. Enabled only by the
 * PROJECT_GM_PUBLIC_DEMO=1 environment variable (set by start-dev.bat).
 */
export function isPublicDemo(env: Record<string, string | undefined> = process.env): boolean {
  return env.PROJECT_GM_PUBLIC_DEMO === '1';
}

/** A display-only workspace. It grants nothing: no membership, no permissions, no writes. */
export const DEMO_WORKSPACE: ClubWorkspace = Object.freeze({
  clubId: DEMO_CLUB_ID,
  seasonId: 'DEMO_PUBLIC_2026_27',
  clubName: 'Police Tero FC',
  seasonLabel: '2026/27',
  badgeUrl: null,
  membershipIds: [],
}) as ClubWorkspace;
