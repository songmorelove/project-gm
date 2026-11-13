"use client";
import {useState} from 'react';
import {RotateCw,X} from 'lucide-react';
import {useI18n} from './i18n';
import './tablet-orientation-hint.css';

/** Shown on a tablet held upright (CSS decides when); in the viewer's language (QC 14 Nov 2026: it was Thai only). */
export function TabletOrientationHint(){
 const {t}=useI18n();
 const [dismissed,setDismissed]=useState(false);
 if(dismissed)return null;
 return <aside className="tablet-orientation-hint" aria-label={t('Display recommendation')}>
  <RotateCw size={18} aria-hidden="true"/>
  <span>{t('Turn the screen sideways to see more of the pitch and the data.')} <small>{t('It still works upright.')}</small></span>
  <button type="button" aria-label={t('Dismiss landscape recommendation')} onClick={()=>setDismissed(true)}><X size={18}/></button>
 </aside>;
}
