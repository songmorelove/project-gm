// The standalone Vite fixture has no Next image runtime. Preserve image sizing;
// image optimization itself is outside this layout fixture's test boundary.
import type {ImageProps} from 'next/image';
export default function FixtureImage(props:ImageProps){
 const src=typeof props.src==='string'?props.src:'default' in props.src?props.src.default.src:props.src.src;
 // eslint-disable-next-line @next/next/no-img-element
 return <img src={src} alt={props.alt} width={props.width} height={props.height}
  className={props.className} style={props.style} onError={props.onError} onLoad={props.onLoad}/>;
}
