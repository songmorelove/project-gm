import { initials } from "@/application/players-network";

/** A person's round picture: the photo when there is one (the dev site's sample crowd only, AI-generated), else initials. */
export function Face({ name, photo }: { name: string; photo?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  return photo ? <img className="nf-face" src={photo} alt="" loading="lazy" width={160} height={160} /> : <>{initials(name)}</>;
}
