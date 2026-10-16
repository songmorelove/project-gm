"use client";

import {useState} from 'react';
import {crestSrc} from '@/application/club-crests';

/** Presentation-only mapping; does not reconcile canonical club identities. */
export function ClubCrest({name}: {name: string}) {
  const src = crestSrc(name);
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
