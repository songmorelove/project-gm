"use client";

import {useState} from 'react';
import manifest from '@/data-staging/thai-league-2/2026-27/club-crests.json';

const assets = new Map(manifest.clubs.map(club => [club.name, club.src]));

/** Presentation-only mapping; does not reconcile canonical club identities. */
export function ClubCrest({name}: {name: string}) {
  const src = assets.get(name);
  const [failedSrc, setFailedSrc] = useState<string>();
  const showImage = Boolean(src && failedSrc !== src);
  const initials = name.replace(/\b(FC|UNITED)\b/gi, '').trim()
    .split(/\s+/).slice(0, 2).map(word => word[0]).join('');
  return <span className={'md-crest' + (showImage ? ' has-image' : '')} aria-hidden="true">
    {showImage
      ? <img src={src} alt="" width={48} height={48} onError={() => setFailedSrc(src)}/>
      : initials}
  </span>;
}
