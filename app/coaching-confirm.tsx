"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {tr} from './i18n';
import {AlertDialog,AlertDialogContent,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';
import './coaching-confirm.css';

export function useCoachingConfirm({temporary=false,title,confirmLabel='Continue',cancelLabel='Keep editing'}:{temporary?:boolean;title?:string;confirmLabel?:string;cancelLabel?:string}={}){
 const [message,setMessage]=useState('');
 const pending=useRef<((value:boolean)=>void)|null>(null);
 const trigger=useRef<HTMLElement|null>(null);
 const confirm=useCallback((text:string)=>new Promise<boolean>(resolve=>{pending.current?.(false);pending.current=resolve;trigger.current=document.activeElement as HTMLElement;setMessage(text);}),[]);
 const finish=useCallback((value:boolean)=>{pending.current?.(value);pending.current=null;setMessage('');},[]);
 const cancel=useCallback(()=>finish(false),[finish]);
 useEffect(()=>()=>{pending.current?.(false);},[]);
 const dialog=<AlertDialog open={!!message} onOpenChange={open=>{if(!open)finish(false);}}><AlertDialogContent className="coaching-confirm" container={typeof document==='undefined'?undefined:document.fullscreenElement as HTMLElement|null} style={{zIndex:1000}} onCloseAutoFocus={e=>{e.preventDefault();trigger.current?.focus();}}><AlertDialogTitle>{tr(title??(temporary?'Replace this practice?':'Replace unsaved changes?'))}</AlertDialogTitle><AlertDialogDescription>{message}{!temporary&&' Your saved club plan is not deleted.'}</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel onClick={()=>finish(false)}>{tr(cancelLabel)}</AlertDialogCancel><AlertDialogAction onClick={()=>finish(true)}>{tr(confirmLabel)}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
 return{confirm,cancel,dialog};
}
