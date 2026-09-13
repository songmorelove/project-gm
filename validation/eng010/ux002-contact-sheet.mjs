// Capture the local screenshot index; no application/provider requests.
import {chromium} from 'playwright-core';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true,executablePath:process.env.ENG010_BROWSER_PATH??'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
try{const page=await browser.newPage({viewport:{width:1600,height:1000}});await page.goto(new URL('../../docs/ux002-evidence/index.html',import.meta.url).href);await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await page.screenshot({path:fileURLToPath(new URL('../../docs/ux002-evidence/contact-sheet.png',import.meta.url)),fullPage:true});}finally{await browser.close();}
