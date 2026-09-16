"use client";
import {useTheme} from 'next-themes';
import {Settings} from 'lucide-react';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';

export function AppearanceSettings(){
 const {theme,setTheme:change}=useTheme();
 return <Dialog><DialogTrigger className="gm-utility-button"><Settings size={16}/>Settings</DialogTrigger><DialogContent className="gm-appearance"><DialogTitle>Settings</DialogTitle><DialogDescription>Appearance preferences for this browser only.</DialogDescription><fieldset><legend>Appearance</legend><p>Theme</p>{(['light','dark'] as const).map(value=><label key={value}><input type="radio" name="appearance" value={value} checked={theme===value} onChange={()=>change(value)}/>{value==='light'?'Light':'Dark'}</label>)}</fieldset></DialogContent></Dialog>;
}
