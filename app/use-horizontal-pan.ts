"use client";
import {useRef, useState, type PointerEvent, type MouseEvent} from 'react';

/** Mouse pan with a threshold; native touch, wheel and keyboard scrolling remain intact. */
export function useHorizontalPan() {
  const drag=useRef({active:false,x:0,left:0,moved:false});
  const [panning,setPanning]=useState(false);
  return {
    panning,
    onPointerDown(e:PointerEvent<HTMLElement>){
      if(e.pointerType!=='mouse'||e.button!==0)return;
      drag.current={active:true,x:e.clientX,left:e.currentTarget.scrollLeft,moved:false};
    },
    onPointerMove(e:PointerEvent<HTMLElement>){
      const d=drag.current;if(!d.active)return;
      const dx=e.clientX-d.x;if(!d.moved&&Math.abs(dx)<4)return;
      d.moved=true;setPanning(true);e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();e.currentTarget.scrollLeft=d.left-dx;
    },
    onPointerUp(e:PointerEvent<HTMLElement>){drag.current.active=false;setPanning(false);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);},
    onPointerCancel(){drag.current.active=false;drag.current.moved=false;setPanning(false);},
    onClickCapture(e:MouseEvent<HTMLElement>){if(drag.current.moved){e.preventDefault();e.stopPropagation();drag.current.moved=false;}},
    onDragStart(e:React.DragEvent<HTMLElement>){e.preventDefault();},
  };
}
