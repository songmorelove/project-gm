/**
 * "แจ้งปัญหา / เสนอแนะ" (owner, 16 Nov 2026: a button beside บอล 7 สี for reporting a problem or suggesting something).
 * A visitor writes a message, says whether it is a problem or an idea, and may leave a way to reach them. The page
 * adds where they were and the kind of device (the same fields Usage keeps), never anything else from the browser.
 * Pure functions only: checking what came in, and the text of the push to the owner's phone.
 */
export type FeedbackKind='problem'|'idea';
export type FeedbackDevice={mobile:boolean;width:number;browser:string;os:string};
export type Feedback={id:string;at:number;kind:FeedbackKind;message:string;contact:string|null;page:string;
 /** the anonymous Usage visitor id of this browser, when it has one */ visitor:string|null;
 device:FeedbackDevice|null;lang:'th'|'en'|null};

export const MESSAGE_MIN=3,MESSAGE_MAX=2000,CONTACT_MAX=120;
const ID=/^[a-z0-9-]{8,40}$/i;
const clip=(s:unknown,n:number)=>typeof s==='string'?s.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,'').trim().slice(0,n):'';
const line=(s:unknown,n:number)=>clip(s,n).replace(/\s+/g,' ');

/** What a visitor sent, checked and trimmed; null when it is not a usable message. */
export function cleanFeedback(x:unknown):Omit<Feedback,'id'|'at'>|null{
 if(!x||typeof x!=='object')return null;const e=x as Record<string,unknown>;
 if(e.kind!=='problem'&&e.kind!=='idea')return null;
 const message=clip(e.message,MESSAGE_MAX);if(message.length<MESSAGE_MIN)return null;
 const page=line(e.page,240);
 const d=e.device&&typeof e.device==='object'?e.device as Record<string,unknown>:null;
 return {kind:e.kind,message,contact:line(e.contact,CONTACT_MAX)||null,
  page:page.startsWith('/')&&!page.startsWith('/admin')&&!page.startsWith('/api/')?page:'/',
  visitor:typeof e.visitor==='string'&&ID.test(e.visitor)?e.visitor:null,
  device:d?{mobile:d.mobile===true,width:Math.max(0,Math.min(10000,Math.round(Number(d.width)||0))),browser:line(d.browser,20),os:line(d.os,20)}:null,
  lang:e.lang==='th'||e.lang==='en'?e.lang:null};
}

/** The push to the owner's phone: the kind, the start of the message and the page. Never the contact details. */
export function feedbackAlert(f:Pick<Feedback,'kind'|'message'|'page'|'device'>,click:string,dev=false){
 const short=f.message.replace(/\s+/g,' ');
 return {title:(dev?'[DEV] ':'')+(f.kind==='problem'?'มีคนแจ้งปัญหาใน Project GM':'มีคนเสนอแนะ Project GM'),
  message:[short.length>160?short.slice(0,157)+'…':short,`หน้า ${f.page}${f.device?` · ${f.device.mobile?'มือถือ':'คอม'}`:''}`].join('\n'),
  click};
}
