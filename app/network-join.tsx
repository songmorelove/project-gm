"use client";
/* The sign-in page of "ฉัน" and หาทีม (UX refresh, 22 Dec 2026): what a person gets and the three steps, before the
   Google button. The button itself comes from the page that shows this. */
import type {ReactNode} from 'react';
import {useI18n} from './i18n';

export function JoinCard({children}:{children:ReactNode}){
 const {t}=useI18n();
 return <section className="nv-join"><div className="nv-welcome">
  <svg viewBox="0 0 400 260" preserveAspectRatio="xMaxYMid slice" aria-hidden><path d="M250 -10v280M400 60h-70v140h70M400 98h-28v64h28M330 104a34 34 0 0 0 0 52"/><circle cx="250" cy="130" r="52"/></svg>
  <h1>{t('Let teams find you')}</h1><p>{t('A free profile for players of every age. Parents can make one for their child.')}</p></div>
  <ol><li><b>{t('Sign in with Google')}</b>{t('Use the account already on your phone. No new password.')}</li>
   <li><b>{t('Fill in the basics')}</b>{t('Name, date of birth, position and how to reach you. Add clips and your story later.')}</li>
   <li><b>{t('Your profile goes live at once')}</b>{t('Teams and coaches search by position, age and region, then contact you.')}</li></ol>
  <div className="nv-join-act">{children}</div></section>;
}
