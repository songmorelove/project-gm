"use client";
import {useEffect,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';

export function WorkspaceTopControls({children}:{children:ReactNode}) {
  const [target,setTarget]=useState<HTMLElement|null>(null);
  useEffect(()=>{setTarget(document.getElementById('workspace-top-controls'));},[]);
  return target?createPortal(children,target):null;
}
