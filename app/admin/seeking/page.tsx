import { redirect } from "next/navigation";

// The players list moved into Back office › Players network (22 Dec 2026); old bookmarks still land on it.
export default function AdminSeekingPage() { redirect("/admin/network?tab=players"); }
