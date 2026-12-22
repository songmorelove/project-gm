/**
 * Years the way Thais read them (พ.ศ.). Kept as ค.ศ. in the store, shown as พ.ศ.; a form takes either, so "2565" and
 * "2022" are the same year. Pure code only.
 */
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** "2022" → "2565". Anything else is left as it is. */
export const yearTh = (y: string | number | null | undefined) => { const s = String(y ?? ""); return /^(19|20)\d\d$/.test(s) ? String(Number(s) + 543) : s; };
/** What a person typed, as ค.ศ.: "2565" → "2022". */
export const yearCe = (y: unknown) => { const s = String(y ?? "").trim(); return /^2[45]\d\d$/.test(s) ? String(Number(s) - 543) : s; };
/** "2027-01-10" → "10 ม.ค. 2570". */
export function dayTh(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return y && m && d ? `${d} ${TH_MONTHS[m - 1]} ${yearTh(y)}` : day;
}
