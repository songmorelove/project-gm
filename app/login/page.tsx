"use client";
import {useState} from 'react';
export default function Login(){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 return <main style={{maxWidth:440,margin:'48px auto',padding:24}}><h1>Sign in to Project GM</h1><p>Use an account with an authorized club membership. This validation environment is not production.</p>
 <form onSubmit={async e=>{e.preventDefault();if(busy)return;const form=e.currentTarget,data=new FormData(form);setBusy(true);setMessage('');try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),password:data.get('password')}),signal:AbortSignal.timeout(20000)});if(!r.ok){setMessage(r.status===429?'Too many attempts. Wait before trying again.':r.status>=500?'Sign-in service unavailable. Please try again.':'Sign-in failed. Check your account details.');return;}window.location.assign('/');}catch{setMessage('Sign-in service unavailable. Please try again.');}finally{const field=form.elements.namedItem('password') as HTMLInputElement;if(field)field.value='';setBusy(false);}}}>
 <label style={{display:'block'}}>Email<input name="email" type="email" autoComplete="username" required disabled={busy} style={{display:'block',width:'100%'}}/></label>
 <label style={{display:'block'}}>Password<input name="password" type="password" autoComplete="current-password" required disabled={busy} style={{display:'block',width:'100%'}}/></label>
 <button disabled={busy} type="submit">{busy?'Signing in…':'Sign in'}</button></form>
 {message&&<p role="alert">{message}</p>}<p>Your session expires automatically. Sign in again when prompted; unsaved work is not automatically submitted.</p></main>;
}
