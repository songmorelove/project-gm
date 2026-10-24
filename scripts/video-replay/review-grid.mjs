#!/usr/bin/env node
// Every step of one goal replay, as the app draws it, in ONE image: the check before a goal is published
// (gate 3 in scripts/video-replay/README.md). Needs the app running (npm run build && npx next start -p 3200).
//   node scripts/video-replay/review-grid.mjs --opponent "Kasetsart FC" --goal 81 [--nth 0] [--out review-81.png] [--base http://127.0.0.1:3200] [--cols 3]
// --goal is the minute as listed (e.g. 81, 90+2); drafts are included (?drafts=1).
import {createRequire} from 'node:module';
// playwright is not a project dependency: install it where you run this (npm i -g playwright); require honours NODE_PATH, import does not
const {chromium}=createRequire(import.meta.url)('playwright');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const base=arg('base','http://127.0.0.1:3200'),opp=arg('opponent'),minute=arg('goal'),cols=+arg('cols',3);
const out=arg('out',`review-${String(minute).replace(/\W/g,'')}.png`);
if(!opp||!minute){console.error('usage: --opponent "<club>" --goal <minute>');process.exit(2)}
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:1280,height:590}});
await ctx.addInitScript(()=>{try{localStorage.setItem('gm-locale','th')}catch{}});
const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(`${base}/?drafts=1&opponent=${encodeURIComponent(opp)}&reportTab=goals#opposition`);
await p.waitForSelector('.gr-list button',{timeout:20000});
const items=await p.$$('.gr-list button');let hit=null;
// two goals in the same minute (90+5′ home and away): --nth 1 takes the second in the list
let nth=+arg('nth',0);for(const c of items){const t=((await c.textContent())||'').trim();if(t.startsWith(minute+'′')&&nth--===0){hit=c;break}}
if(!hit){console.error(`goal ${minute} not in the list`);await b.close();process.exit(1)}
await hit.click();await p.waitForTimeout(800);
await p.click('button[aria-label="หยุด"], button[aria-label="Pause"]').catch(()=>{});
const prev=await p.$('button[aria-label="จังหวะก่อน"]'),next=await p.$('button[aria-label="จังหวะถัดไป"]');
for(let k=0;k<40;k++)await prev.click();
const stage=await p.$('.gr-stage');const shots=[];
for(let k=0;k<60;k++){await p.waitForTimeout(350);
 shots.push((await stage.screenshot({type:'jpeg',quality:70})).toString('base64'));
 const step=await p.evaluate(()=>{const m=/(\d+) \/ (\d+)/.exec(document.querySelector('.gr-stage')?.innerText||'');return m?[+m[1],+m[2]]:null});
 if(!step||step[0]>=step[1])break;await next.click()}
const text=await p.evaluate(()=>[document.querySelector('.gr-cap')?.textContent,document.querySelector('.gr-src')?.textContent].join(' — '));
// montage: the step images in a grid, in a blank page, screenshotted whole
const g=await ctx.newPage();await g.setViewportSize({width:1280,height:400});
await g.setContent(`<body style="margin:0;background:#fff;font:13px sans-serif"><div style="padding:6px 8px">${text.replace(/</g,'&lt;')}</div><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;padding:4px">${shots.map(s=>`<img style="width:100%" src="data:image/jpeg;base64,${s}">`).join('')}</div></body>`);
await g.waitForTimeout(300);await g.screenshot({path:out,fullPage:true});
console.log(JSON.stringify({out,steps:shots.length,errors}));await b.close();
