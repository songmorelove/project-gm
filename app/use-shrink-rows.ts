"use client";
import {useLayoutEffect,useState,type RefObject} from 'react';
/**
 * One-screen tables (owner, 20–21 Oct: no inner scrolling on laptops). Instead of a scroll bar, rows get shorter
 * until the whole table fits its box (down to `min` px). Sets --fit-row on the box and data-fit="on".
 */
export function useShrinkRows(ref:RefObject<HTMLElement|null>,{min=15,max=30,items='tbody tr',deps=[] as unknown[]}={}){
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;
  let busy=false;
  const fit=()=>{if(busy)return;busy=true;
   if(!matchMedia('(min-width: 761px) and (min-height: 480px)').matches){el.removeAttribute('data-fit');el.style.removeProperty('--fit-row');busy=false;return}
   el.setAttribute('data-fit','on');el.style.setProperty('--fit-row',max+'px');
   const rows=el.querySelectorAll(items).length;const over=el.scrollHeight-el.clientHeight;
   if(rows&&over>0){let h=Math.max(min,Math.floor(max-over/rows));el.style.setProperty('--fit-row',h+'px');
    // Borders and rounding can leave a pixel or two; step down until it fits or reaches the minimum.
    while(h>min&&el.scrollHeight>el.clientHeight){h--;el.style.setProperty('--fit-row',h+'px')}}
   busy=false};
  fit();const ro=new ResizeObserver(()=>requestAnimationFrame(fit));ro.observe(el);return()=>ro.disconnect();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ref,min,max,items,...deps]);
}

/** How many items of `items` fit in the box (laptops); null on phones, where the page scrolls. Use with a ‹ › pager. */
export function useFitCount(ref:RefObject<HTMLElement|null>,items:string,{reserve=0,deps=[] as unknown[]}={}){
 const [n,setN]=useState<number|null>(null);
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;
  const measure=()=>{if(!matchMedia('(min-width: 761px) and (min-height: 480px)').matches){setN(null);return}
   const first=el.querySelector<HTMLElement>(items);const h=first?.getBoundingClientRect().height||40;
   setN(Math.max(1,Math.floor((el.clientHeight-reserve)/h)))};
  measure();const ro=new ResizeObserver(measure);ro.observe(el);return()=>ro.disconnect();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ref,items,reserve,...deps]);
 return n;
}
