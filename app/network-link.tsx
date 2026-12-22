import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * A link inside the players network. Next.js loads every linked page in advance as soon as the link is on screen; here
 * that was most of the site's requests and store commands (measured 23 Dec 2026: 44 of 78 requests of a five-page visit),
 * spent on pages nobody opened. The page loads when it is pressed.
 */
export function NetworkLink(props: ComponentProps<typeof Link>) {
  return <Link prefetch={false} {...props} />;
}
