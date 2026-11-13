"use client";
/**
 * Player card on hover (owner, 3 Nov 2026: "แจ่มครับ"). Pointing at a linked player name for a moment shows who he is —
 * number, position, age, height, nationality, club and this season's numbers — with a button to the full profile.
 * Laptops and desktops only; on touch screens a tap opens the profile directly. Official data only; unknown is left out.
 */
import {useEffect,useRef,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {Flag} from './flag';
import {ageOn,countryShort} from '@/application/team-players';
import {seasonData} from '@/application/football-store';
import {squadFor} from './app-links';
import {useI18n} from './i18n';

type Shown={club:string;key:string;href:string;rect:{left:number;top:number;bottom:number}};
const WIDTH=300,DELAY=450,LINGER=220;

export function PlayerHoverCard(){
 const [shown,setShown]=useState<Shown|null>(null);
 const card=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return;
  let link:HTMLAnchorElement|null=null,open:ReturnType<typeof setTimeout>|undefined,close:ReturnType<typeof setTimeout>|undefined;
  const hide=()=>{clearTimeout(open);clearTimeout(close);link=null;setShown(null);};
  const over=(e:PointerEvent)=>{
   const target=e.target as Element|null;
   if(target?.closest?.('.gm-pcard')){clearTimeout(close);return;}
   const a=target?.closest?.('a[data-player-key]') as HTMLAnchorElement|null;
   if(a===link)return;
   clearTimeout(open);
   if(!a){if(link){link=null;clearTimeout(close);close=setTimeout(()=>setShown(null),LINGER);}return;}
   link=a;clearTimeout(close);
   open=setTimeout(()=>{if(link!==a||!a.isConnected)return;const r=a.getBoundingClientRect();
    setShown({club:a.dataset.playerClub??'',key:a.dataset.playerKey??'',href:a.getAttribute('href')??'',rect:{left:r.left,top:r.top,bottom:r.bottom}});},DELAY);
  };
  const leaveCard=(e:PointerEvent)=>{if((e.target as Element|null)?.closest?.('.gm-pcard')&&!(e.relatedTarget as Element|null)?.closest?.('.gm-pcard,a[data-player-key]')){clearTimeout(close);close=setTimeout(()=>{if(!link)setShown(null)},LINGER);}};
  document.addEventListener('pointerover',over,{passive:true});
  document.addEventListener('pointerout',leaveCard,{passive:true});
  // Scrolling moves the name away from an open card; a card still waiting to open is placed when it opens.
  const moved=()=>setShown(null);
  window.addEventListener('scroll',moved,{passive:true,capture:true});
  document.addEventListener('click',hide);
  window.addEventListener('gm-navigation',hide);window.addEventListener('popstate',hide);
  return()=>{hide();document.removeEventListener('pointerover',over);document.removeEventListener('pointerout',leaveCard);window.removeEventListener('scroll',moved,{capture:true});document.removeEventListener('click',hide);window.removeEventListener('gm-navigation',hide);window.removeEventListener('popstate',hide);};
 },[]);
 const {t,personName,teamName}=useI18n();
 const [failed,setFailed]=useState<string|null>(null);
 if(!shown)return null;
 const player=squadFor(shown.club)?.find(p=>p.rowKey===shown.key)??null;
 if(!player)return null;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
 const age=ageOn(player.dateOfBirth,today),code=countryShort(player.countryCode);
 const stats=player.seasonTotals??player.stats;
 const other=player.nameTh&&/[฀-๿]/.test(player.nameTh)?(personName(player.name,player.nameTh)===player.nameTh?player.name:player.nameTh):null;
 const photo=player.photo&&failed!==player.photo?player.photo:null;
 // Below the name, or above it near the bottom of the window; never off the side.
 const height=card.current?.offsetHeight??230;
 const top=shown.rect.bottom+8+height>window.innerHeight-8?Math.max(8,shown.rect.top-8-height):shown.rect.bottom+8;
 const left=Math.max(8,Math.min(shown.rect.left,window.innerWidth-WIDTH-8));
 return <div className="gm-pcard" ref={card} role="dialog" aria-label={personName(player.name,player.nameTh)} style={{top,left}}>
  <div className="gm-pcard-who"><span className="gm-pcard-photo">{photo?<>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(photo)}/></>:(player.shirtNumber??'—')}{photo&&player.shirtNumber!==null&&<b>{player.shirtNumber}</b>}</span>
   <span style={{minWidth:0}}><strong>{personName(player.name,player.nameTh)}</strong>{other&&<small>{other}</small>}</span></div>
  <ul className="gm-pcard-chips">{player.position!=='—'&&<li className="pos">{player.position}</li>}{age!==null&&<li>{t('{n} yrs',{n:age})}</li>}{player.heightCm?<li>{player.heightCm} cm</li>:null}{code&&<li className="gm-pcard-nation"><Flag code={player.countryCode}/>{code}</li>}</ul>
  <div className="gm-pcard-club">{teamName(shown.club)} · {seasonData().seasonLabel}</div>
  <dl className="gm-pcard-stats">{([['appearances','Apps'],['starts','Starts'],['goals','Goals'],['minutes','Min']] as const).map(([k,label])=><div key={k}><dd>{stats[k]??'—'}</dd><dt>{t(label)}</dt></div>)}</dl>
  <a className="gm-pcard-open" href={shown.href}>{t('Open full profile')}<ArrowRight size={15} aria-hidden/></a>
 </div>;
}
