import type { Metadata } from "next";
import "./globals.css";
import "./ux-cleanup.css";
import "./product-theme.css";

export const metadata: Metadata = {
  title: "Project GM — Football Department",
  description:
    "A source-traceable football department workspace.",
  icons: {icon:'/favicon.svg'},
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
