/** A phone number, LINE ID, email or link a person typed, as something to press. Pure code only. */
/** LINE's add-friend address: a personal ID, or an official account when it starts with "@". */
export function lineHref(id: string): string | null {
  const v = id.trim();
  if (!/^@?[\w.-]{3,}$/.test(v)) return null;
  return v.startsWith("@") ? `https://line.me/R/ti/p/${encodeURIComponent(v)}` : `https://line.me/R/ti/p/~${encodeURIComponent(v)}`;
}
export function contactHref(kind: string, value: string): string | null {
  const digits = value.replace(/[^\d+]/g, "");
  if ((kind === "phone" || kind === "guardian") && digits.length >= 8) return `tel:${digits}`;
  if (kind === "email" && value.includes("@")) return `mailto:${value}`;
  if (kind === "line") return lineHref(value);
  return /^https?:\/\//.test(value) ? value : null;
}
/** The buttons for a team's contact, which is one free line ("โค้ชเอก 081-234-5678 ไลน์ coachek"). */
export function contactActions(text: string): { label: string; href: string }[] {
  const out: { label: string; href: string }[] = [];
  const phone = text.match(/(?<!\d)0\d(?:[\s-]?\d){7,8}(?!\d)/)?.[0];
  if (phone) out.push({ label: "โทร", href: `tel:${phone.replace(/\D/g, "")}` });
  const line = text.match(/(?:line|ไลน์)\s*(?:id|ไอดี)?\s*[:：]?\s*(@?[a-z0-9][\w.-]{2,})/i)?.[1];
  const href = line && !/^(https?|line)\b/i.test(line) ? lineHref(line) : null;
  if (href) out.push({ label: "เพิ่มเพื่อนใน LINE", href });
  const url = text.match(/https?:\/\/[^\s]+/)?.[0];
  if (url) out.push({ label: "เปิดลิงก์", href: url });
  return out;
}
