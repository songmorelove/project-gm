export async function openPool(page){
 await page.locator('.planner-drawer[data-state=closed]').waitFor({state:'detached'});
 await page.waitForFunction(()=>{const e=document.querySelector('[data-planner-mode]');if(!e)return false;const width=e.getBoundingClientRect().width;return e.getAttribute('data-planner-mode')===(width>=1080?'wide':width>=Number(e.getAttribute('data-minimum-pitch-width'))?'narrow':'mobile');});
 if(!await page.locator('.planner-pool').isVisible())await page.getByRole('button',{name:/^Players \(/}).click();
 await page.locator('.planner-pool').waitFor();
}
export async function closePool(page){
 if(await page.locator('.planner-drawer').count()){await page.keyboard.press('Escape');await page.locator('.planner-drawer').waitFor({state:'detached'});}
}
export async function plannerIds(page){
 await openPool(page);const ids=await page.locator('.planner-player').evaluateAll(es=>es.map(e=>e.dataset.player));await closePool(page);return ids;
}
