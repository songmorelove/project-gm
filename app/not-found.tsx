"use client";
import Link from 'next/link';
import {LocaleProvider,useI18n} from './i18n';
// In the viewer's language (QC 14 Nov 2026: English only, and it sent visitors to Squad).
export default function NotFound(){return <LocaleProvider><NotFoundBody/></LocaleProvider>;}
function NotFoundBody(){
 const {t}=useI18n();
 return <main className="gm-message"><h1>{t('Page not found')}</h1><p>{t('This page does not exist. Check the link, or go back to the home page.')}</p><Link href="/home">{t('Back to the home page')}</Link></main>;
}
