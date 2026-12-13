import type { Metadata } from "next";
// Every stylesheet of the public pages in one file (app/site.css; public launch, 23 Nov 2026).
import "./site.css";
import { premiumFeature } from "@/application/member-premium.mjs";
import { robotsValue } from "@/application/site-indexing";

// The dev link (a Vercel preview of the dev branch, 27 Oct) says so on every page and in the tab title, so it is never
// mistaken for the live site the club uses.
const isDev = process.env.VERCEL_ENV === "preview";

// A shared link says what this is, in Thai, and that it is a demo (12 Nov 2026, testers: the LINE preview read
// "Project GM — Football Department / A source-traceable football department workspace." with no picture).
// 28 Nov 2026 (launch eve): the picture and words match the new Facebook cover and name the Thailand and Asia pages.
const SITE_TITLE = "Project GM · ข้อมูลฟุตบอลพร้อมวิเคราะห์";
const SITE_DESCRIPTION = "ข้อมูลฟุตบอลไทยครบในที่เดียว: ไทยลีก 1–3 ถ้วย U-21 ทีมชาติไทย ทีมไทยในเอเชีย และบอล 7 สี จากข้อมูลทางการ พร้อมคลิปประตูและเครื่องมือเตรียมเกม · ใช้ฟรี · โดย WingZab ไม่ใช่เว็บไซต์ทางการ";
const siteUrl = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}`
  : process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: (isDev ? "[DEV] " : "") + SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", locale: "th_TH", siteName: "Project GM", title: SITE_TITLE, description: SITE_DESCRIPTION,
    images: [{ url: "/og-project-gm.jpg", width: 1200, height: 630, alt: "Project GM · ข้อมูลฟุตบอลไทย ครบในที่เดียว · โดย WingZab" }] },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION, images: ["/og-project-gm.jpg"] },
  icons: {icon:'/favicon.svg'},
  // Owner, 4 Nov 2026: reserved work — not for indexing, copying, data mining or AI training (see /llms.txt).
  // Search engines stay out until the owner sets SITE_INDEXING=on (application/site-indexing.ts, decision on 1 Dec 2026).
  robots: robotsValue(process.env),
  authors: [{ name: "WingZab" }],
  other: { copyright: "© 2026 WingZab. All rights reserved.", "tdm-reservation": "1" },
};

// Membership (9 Nov 2026, dev only; application/membership.ts): with MEMBERSHIP=on the page is marked for the client,
// and a members-only view is hidden before it paints until the page knows whether this visitor may see it (at most
// 6 s, so a failed script never leaves a blank page). Off = no mark, no script: the site is exactly as before.
const membershipScript = `try{if((${premiumFeature.toString()})(location.pathname+location.search+location.hash)){var d=document.documentElement;d.setAttribute('data-member-hide','1');setTimeout(function(){d.removeAttribute('data-member-hide')},6000)}}catch(e){}`;

// First visit (owner, 27 Nov 2026): a browser that has never been here and opens / or /home goes to the welcome
// (introduction → sign in or not → pick a club, app/welcome-flow.tsx) before anything is drawn. Any trace of an earlier
// visit (a club picked or remembered, the welcome done, the visitor id, the owner's no-tracking mark) goes straight in.
// Shared links to other pages, a club in the address, and crawlers are never sent there.
// Click-tracking parameters that other sites add (Facebook's fbclid, utm_*, …: application/tracking-params.ts) are
// taken off the address first, so a link from a Facebook post opens like the bare address (29 Nov 2026).
const welcomeScript = `try{var p=location.pathname,s=location.search,t=/^(fbclid|gclid|gbraid|wbraid|msclkid|igshid|mibextid|ttclid|twclid|utm_[a-z_]+)$/i;if(s){var c=s.slice(1).split('&').filter(function(x){return x&&!t.test(x.split('=')[0])}).join('&');c=c?'?'+c:'';if(c!==s){s=c;try{history.replaceState(history.state,'',p+c+location.hash)}catch(e){}}}if((p==='/'&&!location.hash&&!s)||(p==='/home'&&!/[?&]mainClub=/.test(s))){var l=localStorage;if(!/bot|crawl|spider|slurp|facebookexternalhit|lighthouse|headless/i.test(navigator.userAgent)&&!['gm-onboarded','gm-main-club','gm-fav-club','gm-club-asked','gm-vid','gm-no-track'].some(function(k){return l.getItem(k)})){var m=/[?&]lang=(en|th)\b/.exec(s);location.replace('/welcome'+(m?'?lang='+m[1]:''))}}}catch(e){}`;

// Design directions preview (13 Dec 2026, dev link only): ?design=clean|pitch|night picks a look, ?design=off clears it
// (kept in this browser). Styles in app/design-preview.css; the live site never sets data-design.
const designPreview = isDev || process.env.GM_DESIGN_PREVIEW === "1";
const designScript = `try{var q=/[?&]design=(clean|pitch|night|off)\\b/.exec(location.search),l=localStorage;if(q){q[1]==='off'?l.removeItem('gm-design'):l.setItem('gm-design',q[1])}var d=l.getItem('gm-design');if(d)document.documentElement.setAttribute('data-design',d)}catch(e){}`;
const DESIGNS: [string, string][] = [["off", "เดิม"], ["clean", "A สะอาด"], ["pitch", "B สนาม"], ["night", "C กลางคืน"]];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // MEMBERSHIP=free (launch, 1 Dec 2026): marked so the pages ask who is signed in, but nothing is ever hidden.
  const membership = process.env.MEMBERSHIP === "on", free = process.env.MEMBERSHIP === "free";
  return (
    <html lang="th" suppressHydrationWarning data-membership={membership || free ? "on" : undefined}>
      <body><script dangerouslySetInnerHTML={{ __html: welcomeScript }} />{designPreview && <script dangerouslySetInnerHTML={{ __html: designScript }} />}{membership && <><style>{"html[data-member-hide] body{visibility:hidden}"}</style><script dangerouslySetInnerHTML={{ __html: membershipScript }} /></>}{children}{designPreview && <nav className="gm-design-switch" aria-label="Design preview">{DESIGNS.map(([k, label]) => <a key={k} href={`?design=${k}`} data-k={k}>{label}</a>)}<script dangerouslySetInnerHTML={{ __html: "try{var d=localStorage.getItem('gm-design')||'off';document.querySelectorAll('.gm-design-switch a').forEach(function(a){if(a.dataset.k===d)a.setAttribute('aria-current','true')})}catch(e){}" }} /></nav>}{isDev && <div className="gm-dev-badge" role="note" aria-label="Dev link">DEV · ไม่ใช่เว็บจริง · not counted</div>}</body>
    </html>
  );
}
