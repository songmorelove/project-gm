import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Project GM — Police Tero Squad",
  description:
    "A source-traceable football operations squad prototype for Police Tero FC 2026/27.",
  icons: {
    icon: "https://upload.wikimedia.org/wikipedia/fr/0/0b/Police_Tero%2C_2018.png",
    shortcut: "https://upload.wikimedia.org/wikipedia/fr/0/0b/Police_Tero%2C_2018.png",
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
