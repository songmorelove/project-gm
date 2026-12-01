/**
 * Click-tracking parameters that other sites add to a link they pass on: Facebook adds fbclid to every outside link
 * in a post, Instagram igshid, Google gclid, newsletters utm_*. They mean nothing to this site, so a link that carries
 * only them opens exactly like the bare address (29 Nov 2026, launch walk-through: the link in the Facebook launch
 * post arrived as /?fbclid=… and opened the squad page instead of Home or the welcome).
 *
 * app/layout.tsx repeats this list in its first-visit script, which runs before any module is loaded; the test
 * tracking-params keeps the two the same.
 */
export const TRACKING_PARAM=/^(fbclid|gclid|gbraid|wbraid|msclkid|igshid|mibextid|ttclid|twclid|utm_[a-z_]+)$/i;

/** The query string without tracking parameters ('' when nothing else is left). */
export function withoutTracking(search:string):string{
 const kept=search.replace(/^\?/,'').split('&').filter(part=>part&&!TRACKING_PARAM.test(part.split('=')[0]));
 return kept.length?'?'+kept.join('&'):'';
}
