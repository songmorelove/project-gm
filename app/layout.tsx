import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Project GM — Police Tero Football Operations",
  description:
    "A source-traceable football operations prototype for Police Tero FC 2026/27.",
  icons: {
    icon: "/assets/clubs/police-tero.png",
    shortcut: "/assets/clubs/police-tero.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
