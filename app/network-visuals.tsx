import { NetworkLink as Link } from "./network-link";
import { initials, positionShort, SPORTS, type NetworkProfile } from "@/application/players-network";

/**
 * Small football drawings of the players network (UX refresh, 22 Dec 2026): a pitch that shows where a player plays,
 * and a shield with a team's initials. Decoration only: the shield's colour comes from the team's name and says
 * nothing about its real kit, so it never stands in for an official crest.
 */
export function PitchMark({ p, big = false }: { p: Pick<NetworkProfile, "sport" | "positions">; big?: boolean }) {
  const all = SPORTS[p.sport].positions, spots = p.positions.map(id => all.find(x => x.id === id)).filter(x => !!x);
  if (!spots.length) return null;
  return <span className={`nv-pitch${big ? " big" : ""}`} role="img" aria-label={`ตำแหน่ง ${spots.map(s => s.th).join(", ")}`}>
    <svg viewBox="0 0 60 40" aria-hidden><rect x="1" y="1" width="58" height="38" rx="2" /><path d="M30 1v38M1 11h9v18H1M59 11h-9v18h9" /><circle cx="30" cy="20" r="6" />
      {spots.slice(1).map(s => <circle key={s.id} className="alt" cx={s.x * .58 + 1} cy={s.y * .38 + 1} r="3" />)}
      <circle className="main" cx={spots[0].x * .58 + 1} cy={spots[0].y * .38 + 1} r="4.5" /></svg>
    {big ? null : <b aria-hidden>{positionShort(p.sport, spots[0].id)}</b>}
  </span>;
}

const FIELDS = ["#0F2239", "#8E1027", "#1C4E80", "#17603F", "#5A3A78", "#8A4B12"];
export function TeamShield({ name }: { name: string }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return <span className="nv-shield" aria-hidden><svg viewBox="0 0 56 64"><path d="M28 1 54 8v25c0 15-11 25-26 30C13 58 2 48 2 33V8Z" fill={FIELDS[h % FIELDS.length]} /><path d="M28 5.5 50 11.500v21.500c0 12.500-9 21-22 25.500Z" fill="#fff" opacity=".1" /></svg><b>{initials(name)}</b></span>;
}

/** Teams find people through LINE groups and Facebook pages: one press to put the page there. */
export function SendTo({ path }: { path: string }) {
  const url = encodeURIComponent(`https://projectgmdata.com${path}`);
  return <p className="nv-send"><a className="line" href={`https://social-plugins.line.me/lineit/share?url=${url}`} target="_blank" rel="noopener noreferrer">ส่งเข้ากลุ่ม LINE</a><a href={`https://www.facebook.com/sharer/sharer.php?u=${url}`} target="_blank" rel="noopener noreferrer">แชร์ Facebook</a></p>;
}

/** A list with nobody in it yet (the live site starts empty): what will be here, and the one thing to do now. */
export function EmptyStart({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  return <div className="nv-empty"><svg viewBox="0 0 240 120" aria-hidden><rect x="1" y="1" width="238" height="118" rx="6" /><path d="M120 1v118M1 32h34v56H1M239 32h-34v56h34" /><circle cx="120" cy="60" r="22" /><circle className="main" cx="120" cy="60" r="7" /></svg>
    <h2>{title}</h2><p>{text}</p><Link className="me-btn" href={href}>{action}</Link></div>;
}
