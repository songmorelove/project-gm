import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Contact (owner, 28 Nov 2026: "ไลน์ กับเมล"): LINE and the brand email, the same on About, the privacy policy and the
// terms, in Thai and English.
const read=p=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');

test('privacy and terms give LINE and the brand email in both languages',()=>{
 const legal=read('app/legal-page.tsx');
 assert.match(legal,/export const CONTACT_EMAIL='projectgm834@gmail\.com';/);
 assert.match(legal,/ติดต่อได้ทาง LINE ID \$\{LINE_ID\} อีเมล \$\{CONTACT_EMAIL\}/);
 assert.match(legal,/Contact: LINE ID \$\{LINE_ID\}, email \$\{CONTACT_EMAIL\}/);
 assert.match(legal,/'8\. ติดต่อ',p:\[`LINE ID \$\{LINE_ID\} หรืออีเมล \$\{CONTACT_EMAIL\}/);
 assert.match(legal,/'8\. Contact',p:\[`LINE ID \$\{LINE_ID\} or email \$\{CONTACT_EMAIL\}/);
 assert.match(legal,/LEGAL_UPDATED='2026-12-16'/);
 assert.doesNotMatch(legal,/23 พ\.ย\. 2569|23 Nov 2026/,'the shown date moves with the change');
});

test('About shows the email beside LINE, with a mail link and a copy button, and the same address',()=>{
 const about=read('app/about-page.tsx');
 assert.match(about,/import \{CONTACT_EMAIL\} from '\.\/legal-page';/);
 assert.match(about,/href=\{`mailto:\$\{CONTACT_EMAIL\}`\}/);
 assert.match(about,/<CopyButton value=\{CONTACT_EMAIL\}/);
 assert.match(about,/className="ab-ch-mail"/,"the address shows whole");
 const th=read('app/i18n-th.ts');
 for(const k of ['Send email','Email','Questions, feedback or a correction: add me on LINE or send an email, or press “Report a problem / suggestion” on any page.'])assert.ok(th.includes(`'${k}':`),k);
});
