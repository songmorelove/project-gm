export async function openPool(page){
 await page.locator('.planner-drawer[data-state=closed]').waitFor({state:'detached'});
 await page.waitForFunction(()=>{const e=document.querySelector('[data-planner-mode]');return e&&e.getAttribute('data-planner-mode')===getComputedStyle(e).getPropertyValue('--planner-mode').trim();});
 if(!await page.locator('.planner-pool').isVisible())await page.getByRole('button',{name:/^Players \(/}).click();
 await page.locator('.planner-pool').waitFor();
}
export async function closePool(page){
 if(await page.locator('.planner-drawer').count()){await page.keyboard.press('Escape');await page.locator('.planner-drawer').waitFor({state:'detached'});}
}
export async function plannerIds(page){
 await openPool(page);const ids=await page.locator('.planner-pool .planner-player').evaluateAll(es=>es.map(e=>e.dataset.player));await closePool(page);
 if(await page.locator('.planner-overview').count()){
  const selected=await page.locator('.planner-overview [aria-pressed=true]').getAttribute('aria-label');
  for(const button of await page.locator('.planner-overview button').all()){await button.click();ids.push(...await page.locator('.planner-slot .planner-player').evaluateAll(es=>es.map(e=>e.dataset.player)));}
  await page.getByRole('button',{name:selected,exact:true}).click();
 }else ids.push(...await page.locator('.planner-slot .planner-player').evaluateAll(es=>es.map(e=>e.dataset.player)));
 return ids;
}
