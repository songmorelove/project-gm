"use client";

import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react';
import {crestPackState,crestSrc,crestThumb,subscribeCrestPack} from '@/application/club-crests';

/** Presentation-only mapping; does not reconcile canonical club identities. */
export function ClubCrest({name}: {name: string}) {
  // Shown 30 px or larger (a page header, the next match): the 256 px copy, measured before the first paint.
  const box = useRef<HTMLSpanElement>(null);
  const [large, setLarge] = useState(false);
  useLayoutEffect(() => { if ((box.current?.offsetWidth ?? 0) >= 30) setLarge(true); }, []);
  // While the crest pack is on its way, a small crest waits for it (at most 4 s) instead of downloading its own copy.
  // On the server and while hydrating it is drawn as before.
  const pack = useSyncExternalStore(subscribeCrestPack, crestPackState, () => 'idle' as const);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => { if (pack !== 'pending') return; const id = setTimeout(() => setGaveUp(true), 4000); return () => clearTimeout(id); }, [pack]);
  const waiting = pack === 'pending' && !large && !gaveUp;
  const src = waiting ? undefined : large ? crestThumb(name) : crestSrc(name);
  const [failedSrc, setFailedSrc] = useState<string>();
  const showImage = Boolean(src && failedSrc !== src);
  const initials = name.replace(/\b(FC|UNITED)\b/gi, '').trim()
    .split(/\s+/).slice(0, 2).map(word => word[0]).join('');
  if (waiting) return <span ref={box} className="md-crest has-image" aria-hidden="true"/>;
  return <span ref={box} className={'md-crest' + (showImage ? ' has-image' : '')} aria-hidden="true">
    {showImage
      // Lazy (public launch, 23 Nov 2026): a club page lists ~80 crests and shows ~13 on screen; the rest load when
      // scrolled to, instead of each being a request counted on Vercel's plan whether seen or not.
      ? <img src={src} alt="" width={48} height={48} loading="lazy" decoding="async" onError={() => setFailedSrc(src)}/>
      : initials}
  </span>;
}
