"use client";
/**
 * "แจ้งปัญหา / เสนอแนะ" (owner, 16 Nov 2026): a button beside บอล 7 สี that opens a short form. The message goes to the
 * owner (Back office › Feedback, and a push to his phone when that is set up). The form adds the page that was open
 * and the kind of device; a way to reach the visitor is only sent when they type one.
 */
import {useEffect,useRef,useState} from 'react';
import {Bug,Check,Lightbulb,MessageSquareText,X} from 'lucide-react';
import {Dialog as D} from 'radix-ui';
import {useI18n} from './i18n';
import {keyPath} from '@/application/usage';
import {CONTACT_MAX,MESSAGE_MAX,MESSAGE_MIN,type FeedbackKind} from '@/application/feedback';
import './feedback.css';

function deviceInfo(){
 const ua=navigator.userAgent;
 const browser=/Edg\//.test(ua)?'Edge':/LINE\//.test(ua)?'LINE':/FBAN|FBAV/.test(ua)?'Facebook':/CriOS|Chrome\//.test(ua)?'Chrome':/FxiOS|Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Other';
 const os=/iPhone|iPad|iPod/.test(ua)?'iOS':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac OS X/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'Other';
 return {mobile:/Mobi|Android|iPhone/.test(ua)||innerWidth<760,width:innerWidth,browser,os};
}
const visitorId=()=>{try{return localStorage.getItem('gm-vid')}catch{return null}};

/** The button. The shell keeps one form for the whole page (a button inside a menu that closes would take its form
 *  with it), so the button only says "open it". */
export function FeedbackButton({className,onOpen,label}:{className?:string;onOpen:()=>void;label?:string}){
 const {t}=useI18n();
 return <button type="button" className={'gm-feedback-btn'+(className?' '+className:'')} onClick={onOpen} title={t('Report a problem or suggest something')}>
  <MessageSquareText size={15} aria-hidden/><span>{label??t('Feedback')}</span></button>;
}

export function FeedbackDialog({open,onOpenChange}:{open:boolean;onOpenChange:(o:boolean)=>void}){
 const {t,locale}=useI18n();
 const [kind,setKind]=useState<FeedbackKind>('problem');
 const [message,setMessage]=useState(''),[contact,setContact]=useState('');
 const [state,setState]=useState<'idle'|'sending'|'sent'|'store'|'limited'|'invalid'>('idle');
 const text=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{if(open&&state==='sent'){setState('idle');setMessage('');setContact('')}// a new message after the last one was sent
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open]);
 const page=typeof location==='undefined'?'/':keyPath(location.href);
 const ready=message.trim().length>=MESSAGE_MIN&&state!=='sending';
 const send=async(e:React.FormEvent)=>{e.preventDefault();if(!ready)return;setState('sending');
  const r=await fetch('/api/feedback',{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({kind,message,contact,page,visitor:visitorId(),device:deviceInfo(),lang:locale})}).catch(()=>null);
  const body=r?await r.json().catch(()=>null) as {ok?:boolean;error?:string}|null:null;
  if(body?.ok){setState('sent');return}
  setState(body?.error==='limited'?'limited':body?.error==='invalid'?'invalid':'store');
 };
 // Its own small dialog (the shared one relies on theme tokens this site doesn't set, and showed see-through).
 return <D.Root open={open} onOpenChange={onOpenChange}><D.Portal>
  <D.Overlay className="gm-feedback-overlay"/>
  <D.Content className="gm-feedback" onOpenAutoFocus={e=>{e.preventDefault();text.current?.focus()}}>
   <button type="button" className="gm-feedback-close" onClick={()=>onOpenChange(false)} aria-label={t('Close')}><X size={18}/></button>
   <D.Title className="gm-feedback-title">{t('Report a problem / suggest')}</D.Title>
   <D.Description className="gm-feedback-desc">{t('Your message goes straight to the person who makes this site (WingZab).')}</D.Description>
   {state==='sent'?<div className="gm-feedback-sent" role="status"><span><Check size={22} aria-hidden/></span><strong>{t('Thank you — your message was received.')}</strong>
     <p>{contact.trim()?t('If a reply is needed, it will come to the contact you left.'):t('You did not leave a contact, so there will be no reply, but every message is read.')}</p>
     <button type="button" className="gm-feedback-primary" onClick={()=>onOpenChange(false)}>{t('Close')}</button></div>
   :<form onSubmit={send}>
    <div className="gm-feedback-kind" role="radiogroup" aria-label={t('What is it about?')}>
     <button type="button" role="radio" aria-checked={kind==='problem'} onClick={()=>setKind('problem')}><Bug size={16} aria-hidden/>{t('Something is wrong')}</button>
     <button type="button" role="radio" aria-checked={kind==='idea'} onClick={()=>setKind('idea')}><Lightbulb size={16} aria-hidden/>{t('An idea or request')}</button>
    </div>
    <label className="gm-feedback-field"><span>{kind==='problem'?t('What happened?'):t('What would you like?')}</span>
     <textarea ref={text} value={message} maxLength={MESSAGE_MAX} rows={5} onChange={e=>{setMessage(e.target.value);if(state!=='sending')setState('idle')}}
      placeholder={kind==='problem'?t('What you saw, on which page, and what you pressed just before'):t('What you would add or change, and why it would help')}/>
     <small>{message.length}/{MESSAGE_MAX}</small></label>
    <label className="gm-feedback-field"><span>{t('How to reach you (optional)')}</span>
     <input value={contact} maxLength={CONTACT_MAX} onChange={e=>setContact(e.target.value)} placeholder={t('LINE ID, e-mail or phone')} autoComplete="off"/></label>
    <p className="gm-feedback-note">{t('Sent with it: the page you are on ({page}) and the kind of device. Nothing else.',{page})}</p>
    {state==='store'&&<p className="gm-feedback-error" role="alert">{t('Couldn’t send right now. Try again in a moment, or use the contact on the About page.')}</p>}
    {state==='limited'&&<p className="gm-feedback-error" role="alert">{t('Up to 8 messages an hour can be sent from one browser. Please try again later.')}</p>}
    {state==='invalid'&&<p className="gm-feedback-error" role="alert">{t('Please write a little more.')}</p>}
    <div className="gm-feedback-actions"><button type="button" className="gm-feedback-secondary" onClick={()=>onOpenChange(false)}>{t('Cancel')}</button>
     <button type="submit" className="gm-feedback-primary" disabled={!ready}>{state==='sending'?t('Sending…'):t('Send')}</button></div>
   </form>}
  </D.Content>
 </D.Portal></D.Root>;
}
