/* eslint-disable @next/next/no-img-element */
import React from "react";
import type { ImgHTMLAttributes } from "react";
// Local Vite harness only: Next.js image optimization needs the production server.
export default function Image({ src, alt, width, height, className, style }: ImgHTMLAttributes<HTMLImageElement>) {
  return <img src={src} alt={alt} width={width} height={height} className={className} style={style} />;
}
