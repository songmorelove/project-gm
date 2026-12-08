"use client";
/**
 * A row of chips wider than the screen (4 Nov walkthrough: the line-up match chips were cut off at the edge with no
 * hint that more followed): ‹ › buttons appear on the side that has more, and the edge fades. Scrolls by touch too.
 */
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {tr} from './i18n';

export function ScrollRow({className,label,children}:{className?:string;label:string;children:ReactNode}){
 const box=useRef<HTMLDivElement>(null);
 const [more,setMore]=useState({left:false,right:false});
 useEffect(()=>{const el=box.current;if(!el)return;
  const read=()=>setMore(m=>{const left=el.scrollLeft>2,right=el.scrollLeft+el.clientWidth<el.scrollWidth-2;return m.left===left&&m.right===right?m:{left,right}});
  read();el.addEventListener('scroll',read,{passive:true});const ro=new ResizeObserver(read);ro.observe(el);
  return()=>{el.removeEventListener('scroll',read);ro.disconnect()}},[]);
 // The chosen chip (or the current step, e.g. the บอล 7 สี round being played) is brought into view when the row first
 // shows. 8 Dec 2026 mobile audit: the rounds row opened on the qualifiers while the final was on, because it marks the
 // current round with aria-current, not aria-pressed. Only the row scrolls, not the page.
 useEffect(()=>{const el=box.current;const c=el?.querySelector<HTMLElement>('[aria-pressed=true],[data-focus],[aria-current]');if(!el||!c)return;
  const a=el.getBoundingClientRect(),b=c.getBoundingClientRect();
  if(b.left<a.left||b.right>a.right)el.scrollLeft+=b.left-a.left-(el.clientWidth-b.width)/2},[]);
 const by=(dir:number)=>{const el=box.current;if(el)el.scrollBy({left:dir*el.clientWidth*0.8,behavior:'smooth'})};
 return <div className="gm-scrollrow" data-left={more.left||undefined} data-right={more.right||undefined}>
  {more.left&&<button type="button" className="gm-scrollrow-btn left" aria-label={tr('Scroll left')} onClick={()=>by(-1)}><ChevronLeft size={16}/></button>}
  <div ref={box} className={className} role="group" aria-label={label}>{children}</div>
  {more.right&&<button type="button" className="gm-scrollrow-btn right" aria-label={tr('Scroll right')} onClick={()=>by(1)}><ChevronRight size={16}/></button>}
 </div>;
}
