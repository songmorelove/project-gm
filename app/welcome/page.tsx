import type { Metadata } from "next";
import { WelcomeFlow } from "../welcome-flow";

// Rendered per visit, like the other pages: the layout marks whether sign-in is on for this host (MEMBERSHIP).
export const dynamic = "force-dynamic";

// The first visit (owner, 27 Nov 2026): introduction → sign in or not → pick a club → the site. app/welcome-flow.tsx.
export const metadata: Metadata = { title: (process.env.VERCEL_ENV === "preview" ? "[DEV] " : "") + "ยินดีต้อนรับ · Project GM" };

export default function Welcome() {
  return <WelcomeFlow preview={process.env.VERCEL_ENV === "preview"} />;
}
