import type { Metadata } from "next";
import "./globals.css";
import "./ux-cleanup.css";
import "./product-theme.css";
import { premiumFeature } from "@/application/member-premium.mjs";

// The dev link (a Vercel preview of the dev branch, 27 Oct) says so on every page and in the tab title, so it is never
// mistaken for the live site the club uses.
const isDev = process.env.VERCEL_ENV === "preview";

export const metadata: Metadata = {
  title: (isDev ? "[DEV] " : "") + "Project GM — Football Department",
  description:
    "A source-traceable football department workspace.",
  icons: {icon:'/favicon.svg'},
  // Owner, 4 Nov 2026: reserved work — not for indexing, copying, data mining or AI training (see /llms.txt).
  robots: "noindex, nofollow, noarchive, noai, noimageai",
  authors: [{ name: "WingZab · Wanakorn C. (วนากร เชื้อเมืองแสน)" }],
  other: { copyright: "© 2026 WingZab · Wanakorn C. (วนากร เชื้อเมืองแสน). All rights reserved.", "tdm-reservation": "1" },
};

// Membership (9 Nov 2026, dev only; application/membership.ts): with MEMBERSHIP=on the page is marked for the client,
// and a members-only view is hidden before it paints until the page knows whether this visitor may see it (at most
// 6 s, so a failed script never leaves a blank page). Off = no mark, no script: the site is exactly as before.
const membershipScript = `try{if((${premiumFeature.toString()})(location.pathname+location.search+location.hash)){var d=document.documentElement;d.setAttribute('data-member-hide','1');setTimeout(function(){d.removeAttribute('data-member-hide')},6000)}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const membership = process.env.MEMBERSHIP === "on";
  return (
    <html lang="th" suppressHydrationWarning data-membership={membership ? "on" : undefined}>
      <body>{membership && <><style>{"html[data-member-hide] body{visibility:hidden}"}</style><script dangerouslySetInnerHTML={{ __html: membershipScript }} /></>}{children}{isDev && <div className="gm-dev-badge" role="note" aria-label="Dev link">DEV · ไม่ใช่เว็บจริง · not counted</div>}</body>
    </html>
  );
}
