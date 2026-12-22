/**
 * Where a Google sign-in that was cancelled or failed brings the person back to (owner, 22 Dec 2026: people in the
 * players network stay there). The players network has its own account page; the Thai league pages keep /member.
 * No Next or server imports: tests load this file as it is.
 */
const NETWORK = /^\/(feed|people|network|jobs|teams|me|notifications|find-team|players-seeking|p|o)(?=[/?#]|$)/;

export const isNetworkPath = (path: string) => NETWORK.test(path);

/** `next` is the page the person wanted (already same-site), or null when the sign-in cookie is gone: then the main product. */
export function signInProblemPath(reason: string, next: string | null): string {
  if (next !== null && !isNetworkPath(next)) return `/member?${new URLSearchParams({ signin: reason })}`;
  return `/me/account?${new URLSearchParams({ signin: reason, next: next ?? "/feed" })}`;
}
