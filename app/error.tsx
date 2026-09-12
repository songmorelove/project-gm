"use client";
import Link from 'next/link';
export default function ErrorBoundary({reset}:{error:Error;reset:()=>void}){
 return <main className="gm-message"><h1>Project GM is temporarily unavailable</h1><p>No data could be loaded. Please retry or sign in again. Do not repeat a save until you have checked its saved state.</p><button onClick={reset}>Try again</button> <Link href="/login">Sign in</Link> <Link href="/">Return to Squad</Link></main>;
}
