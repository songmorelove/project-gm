"use client";
import Link from 'next/link';
import {LocaleProvider,useI18n} from './i18n';
// In the viewer's language (QC 14 Nov 2026).
export default function ErrorBoundary({reset}:{error:Error;reset:()=>void}){return <LocaleProvider><ErrorBody reset={reset}/></LocaleProvider>;}
function ErrorBody({reset}:{reset:()=>void}){
 const {t}=useI18n();
 return <main className="gm-message"><h1>{t('Project GM is temporarily unavailable')}</h1><p>{t('The data could not be loaded. Please try again in a moment.')}</p><button onClick={reset}>{t('Try again')}</button> <Link href="/home">{t('Back to the home page')}</Link></main>;
}
