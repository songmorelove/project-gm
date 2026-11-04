import type { Metadata } from "next";
import "./globals.css";
import "./ux-cleanup.css";
import "./product-theme.css";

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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}{isDev && <div className="gm-dev-badge" role="note" aria-label="Dev link">DEV · ไม่ใช่เว็บจริง · not counted</div>}</body>
    </html>
  );
}
