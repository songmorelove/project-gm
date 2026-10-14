"use client";
import {useTheme} from 'next-themes';
import {Settings} from 'lucide-react';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {tr} from './i18n';

export function AppearanceSettings(){
 const {theme,setTheme:change}=useTheme();
 return <Dialog><DialogTrigger className="gm-utility-button"><Settings size={16}/>{tr('Settings')}</DialogTrigger><DialogContent className="gm-appearance"><DialogTitle>{tr('Settings')}</DialogTitle><DialogDescription>{tr('Appearance preferences for this browser only.')}</DialogDescription><fieldset><legend>{tr('Appearance')}</legend><p>{tr('Theme')}</p>{(['light','dark'] as const).map(value=><label key={value}><input type="radio" name="appearance" value={value} checked={theme===value} onChange={()=>change(value)}/>{value==='light'?tr('Light'):tr('Dark')}</label>)}</fieldset></DialogContent></Dialog>;
}
