// Usage: start the demo (PROJECT_GM_PUBLIC_DEMO=1, port 3100), then: LANG_UI=th|en node scripts/demo/record-clip.mjs
// Needs the 'playwright' package; output is a silent .webm with captions (convert with ffmpeg).
// Records the 2-minute demo clip from the running demo app (silent, with on-screen captions).
import { chromium } from 'playwright';
const LANG = process.env.LANG_UI || 'th';
const T = LANG === 'th' ? {
  s1: 'คู่แข่งนัดถัดไป: ฟอร์ม ผู้เล่นที่ต้องจับตา และรูปเกม — จากข้อมูลทางการ',
  s2: 'ใครลงสนามจริงในนัดล่าสุดของคู่แข่ง',
  s3: 'แทคติก: เริ่มจากตัวจริงนัดล่าสุดของเรา แล้วลองจัดใหม่',
  s4: 'หลังจบเกม: ตารางคะแนน ผลการแข่ง และรายงานแมตช์ เข้าระบบเอง',
  s5: 'ข้อมูลมาจาก thaileague.co.th ตรวจอัตโนมัติก่อนขึ้นจอ',
  s6: 'แผน 90 วันแรก', end: 'Project GM · WingZab · ข้อมูลทางการไทยลีก',
} : {
  s1: 'Next opponent: form, key players and how their matches go — from official data',
  s2: 'Who actually took the field in their latest match',
  s3: 'Tactics: start from our latest real XI, then try your own',
  s4: 'After the final whistle: table, results and match reports arrive by themselves',
  s5: 'From thaileague.co.th, checked automatically before it reaches a coach',
  s6: 'The first 90 days', end: 'Project GM · WingZab · official Thai League data',
};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: process.env.CLIP_DIR || 'clip-out', size: { width: 1440, height: 900 } } });
await ctx.addInitScript(lang => { try { localStorage.setItem('gm-locale', lang); } catch {} }, LANG);
const p = await ctx.newPage();
const caption = async text => p.evaluate(t => {
  let el = document.getElementById('clip-caption');
  if (!el) { el = document.createElement('div'); el.id = 'clip-caption'; document.body.appendChild(el);
    Object.assign(el.style, { position: 'fixed', left: '50%', bottom: '28px', transform: 'translateX(-50%)', zIndex: 99999, background: 'rgba(25,46,67,.94)', color: '#fff',
      padding: '14px 26px', borderRadius: '12px', font: '600 20px/1.4 system-ui, sans-serif', maxWidth: '1100px', textAlign: 'center', boxShadow: '0 8px 30px rgba(0,0,0,.25)' }); }
  el.textContent = t;
}, text);
const go = async (url, text) => { await p.goto('http://127.0.0.1:3100' + url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200); await caption(text); };
const wait = ms => p.waitForTimeout(ms);
const scroll = async (sel, by, steps = 6) => { for (let i = 0; i < steps; i++) { await p.evaluate(([s, d]) => { const el = document.querySelector(s); (el ?? document.scrollingElement).scrollBy({ top: d, behavior: 'smooth' }); }, [sel, by / steps]); await wait(450); } };

// 1. Opposition briefing (~30s)
await go('/#opposition', T.s1); await wait(5000);
const content = '.or-content';
await scroll(content, 420); await wait(4000);
await p.evaluate(() => document.querySelector('.or-patterns')?.scrollIntoView({ behavior: 'smooth', block: 'center' })); await wait(7000);
// 2. Line-ups (~12s)
await p.evaluate(() => document.querySelector('.or-content')?.scrollTo({ top: 0 }));
await p.locator('.or-tabs button').nth(1).click(); await caption(T.s2); await wait(10000);
// 3. Tactics (~25s)
await go('/tactics', T.s3); await wait(5000);
const rows = p.locator('.selection-tables tbody tr');
const benchSelect = rows.nth(11).locator('select');
if (await benchSelect.count()) { const opts = await benchSelect.locator('option').allTextContents(); const st = opts.find(o => o.trim() === 'ST'); if (st) { await benchSelect.selectOption({ label: st }); } }
await wait(4000);
await p.locator('.practice-heading nav button').nth(1).click(); await wait(6000);
await p.locator('.practice-heading nav button').nth(0).click(); await wait(4000);
// 4. Matchday / competitions + match report (~25s)
await go('/#competitions', T.s4); await wait(5000);
const mini = p.locator('.md-mini-match').filter({ hasText: LANG === 'th' ? 'โปลิศ' : 'Police Tero' }).first();
if (await mini.count()) { await mini.click(); await wait(4000); const ev = p.locator('.md-report-nav button').nth(2); if (await ev.count()) { await ev.click(); await wait(6000); } }
// 5. Data status (~18s)
await go('/data-status', T.s5); await wait(6000); await scroll('.gm-content', 600); await wait(6000);
// 6. 90-day plan (~12s)
await go('/plan', T.s6); await wait(9000); await caption(T.end); await wait(3500);
const video = p.video(); await ctx.close(); console.log(await video.path()); await b.close();
