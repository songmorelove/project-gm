"use client";
/* Privacy policy (/privacy) and terms of use (/terms) for the public launch (owner, 17–18 Nov 2026: free for
   everyone, optional Google sign-in, launch 1 Dec 2026). Draft written by Claude for the owner to read; what each
   says matches what the code does (application/usage.ts, member-data.ts, membership.ts, feedback.ts). Thai first;
   English for the English site. Contact as on the About page: LINE and the brand email (28 Nov 2026). */
import {useI18n} from './i18n';

export const LEGAL_UPDATED='2026-12-23';
const LINE_ID='poohmeee';
/** Contact by LINE and by the brand email (owner, 28 Nov 2026: "ไลน์ กับเมล"); the email is also on Google's sign-in screen. */
export const CONTACT_EMAIL='projectgm834@gmail.com';
type Block={h:string;p?:string[];li?:string[]};
type Doc={title:string;lead:string;updated:string;blocks:Block[]};

const PRIVACY:Record<'th'|'en',Doc>={
 th:{title:'นโยบายความเป็นส่วนตัว',updated:'ปรับปรุงล่าสุด 23 ธ.ค. 2569',
  lead:'Project GM ใช้ได้ฟรีทุกหน้าโดยไม่ต้องสมัคร หน้านี้บอกว่าเราเก็บข้อมูลอะไร เพื่ออะไร เก็บนานแค่ไหน และคุณทำอะไรกับข้อมูลของคุณได้บ้าง ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)',
  blocks:[
   {h:'1. ใครดูแลข้อมูล',p:[`Project GM จัดทำโดย WingZab ซึ่งเป็นผู้ควบคุมข้อมูลส่วนบุคคลตามหน้านี้ ติดต่อได้ทาง LINE ID ${LINE_ID} อีเมล ${CONTACT_EMAIL} หรือปุ่ม “แจ้งปัญหา / เสนอแนะ” ที่มีทุกหน้า`]},
   {h:'2. ข้อมูลที่เก็บ',li:[
    'บันทึกการเข้าชม (ทุกคน): หน้าที่เปิด ปุ่มที่กด เวลาที่อยู่บนแต่ละหน้า ชนิดอุปกรณ์ ความกว้างจอ เบราว์เซอร์ ภาษา และเมือง/ประเทศโดยประมาณจากการเชื่อมต่อ แต่ละเบราว์เซอร์ได้รหัสสุ่ม ไม่ใช่ชื่อคุณ บันทึกของเราไม่เก็บหมายเลข IP และไม่เก็บสิ่งที่คุณพิมพ์ (ผู้ให้บริการโฮสต์เห็นหมายเลข IP ชั่วคราวเพื่อส่งหน้าเว็บให้คุณ)',
    'ถ้าคุณเลือกเข้าสู่ระบบด้วย Google: รหัสบัญชี Google อีเมล ชื่อที่แสดง วันที่สมัครและใช้งานล่าสุด และสิ่งที่คุณบันทึกเอง (ทีมในฝัน ทีมโปรด โรงเรียนที่ติดตาม) เราไม่ได้รับรหัสผ่าน และไม่ขอเข้าถึงข้อมูลอื่นในบัญชี Google ของคุณ',
    'ถ้าคุณส่ง “แจ้งปัญหา / เสนอแนะ”: ข้อความ ช่องทางติดต่อ (ถ้าคุณใส่) หน้าที่คุณอยู่ และชนิดอุปกรณ์',
    'ถ้าคุณสร้างโปรไฟล์นักเตะ (รวม “หาทีม”): สิ่งที่คุณกรอก (ชื่อ วันเกิด ตำแหน่ง สถานะสัญญา ทีมที่อยากเล่น จังหวัดที่อยู่ ภาค ค่าตัวที่คาดหวัง ลิงก์คลิป ลิงก์โซเชียล เส้นทางฟุตบอล ทักษะ รางวัล แนะนำตัว รูปโปรไฟล์ถ้าคุณใส่ และช่องทางติดต่อที่คุณใส่) โปรไฟล์เป็นสาธารณะ ทุกคนเห็นได้ และเครื่องมือค้นหาอาจแสดงผล ยกเว้นวันเกิด (แสดงเป็นอายุ) และช่องทางติดต่อ ซึ่งเห็นเฉพาะคนที่เข้าสู่ระบบ และเฉพาะช่องที่คุณเลือกโชว์ เราจดว่าบัญชีไหนเปิดดูช่องทางติดต่อของโปรไฟล์ไหน และแสดงให้เจ้าของโปรไฟล์เห็นว่าสมาชิกคนไหนเปิดดูโปรไฟล์ใน 30 วัน',
    'ผู้เล่นอายุต่ำกว่า 18 ปี: พ่อแม่หรือผู้ปกครองต้องเป็นคนสร้างโปรไฟล์ด้วยบัญชีของตัวเอง หรือให้ความยินยอมก่อน โปรไฟล์ของเด็กแสดงต่อสาธารณะเหมือนผู้ใหญ่ รวมชื่อเต็ม รูปโปรไฟล์ คลิป และข้อมูลที่กรอก ช่องทางติดต่อที่แสดงเป็นของผู้ปกครองหรือสโมสร ผู้ปกครองแก้ไข ซ่อน หรือลบโปรไฟล์ของลูกได้ทุกเมื่อ และขอให้เราลบได้ทันทีทาง LINE หรืออีเมลในข้อ 1',
    'โพสต์ ความคิดเห็น การถูกใจ และการติดตาม: เป็นสาธารณะ ผู้อื่นเห็นชื่อในโปรไฟล์ของคุณ เมื่อมีคนติดตาม ถูกใจ หรือแสดงความคิดเห็น เราส่งแจ้งเตือนในเว็บให้เจ้าของ',
    'อีเมลแจ้งเตือน: เมื่อมีคนสนใจโปรไฟล์หรือทีมของคุณ เช่น กดสนใจประกาศ เปิดดูช่องทางติดต่อ หรือขอติดต่อ เราอาจส่งอีเมลไปที่บัญชี Google ที่คุณใช้เข้าสู่ระบบ ในอีเมลไม่มีชื่อหรือข้อมูลของใคร ปิดได้ทุกเมื่อจากลิงก์ท้ายอีเมลหรือที่หน้า “บัญชีของฉัน” ส่วนผู้ที่เปิดดูช่องทางติดต่อของคุณ คุณเห็นชื่อได้ในหน้าแจ้งเตือน',
    'หน้าทีมและประกาศ: ชื่อทีม ประเภท จังหวัด สนาม ผลงานที่ทีมใส่เอง ชื่อและหน้าที่ของแอดมินทีมแสดงต่อสาธารณะ ช่องทางติดต่อทีมเห็นเฉพาะคนที่เข้าสู่ระบบ เมื่อคุณกด “สนใจ” ประกาศ แอดมินทีมจะเห็นชื่อ อายุ และลิงก์โปรไฟล์ของคุณ',
    'ถ้าคุณเข้าเว็บผ่านลิงก์ส่วนตัวที่ผู้จัดทำส่งให้ การเข้าชมจะแสดงภายใต้ชื่อที่ตั้งให้ลิงก์นั้น',
    'เพื่อความปลอดภัย เมื่อมีคนใส่รหัสหน้าหลังบ้านผิด เราจดรหัสที่แปลงจากหมายเลข IP แบบย้อนกลับไม่ได้ไว้ 15 นาที เพื่อจำกัดการเดารหัส',
   ]},
   {h:'3. คุกกี้และข้อมูลในเบราว์เซอร์',p:['เราใช้คุกกี้เท่าที่จำเป็น: คุกกี้เข้าสู่ระบบ (เมื่อคุณเข้าสู่ระบบ อายุ 30 วัน) คุกกี้ 2 นาทีหลังคุณแก้ไขข้อมูล เพื่อให้คุณเห็นข้อมูลล่าสุดทันที และค่าที่จำไว้ในเบราว์เซอร์ของคุณเอง เช่น ทีมที่เลือก ทีมในฝันที่กำลังสร้าง และภาษา เราไม่ใช้คุกกี้โฆษณา และไม่มีตัวติดตามของบริษัทอื่น','รูปนักเตะโหลดจากระบบของไทยลีกโดยตรง และคลิปไฮไลต์ฝังจาก YouTube แบบโหมดลดการเก็บข้อมูล (youtube-nocookie) เว็บเหล่านั้นเห็นการเชื่อมต่อของคุณตามนโยบายของเขาเอง']},
   {h:'4. ใช้ข้อมูลเพื่ออะไร',li:[
    'ให้บริการตามที่คุณขอ เช่น เก็บทีมในฝันไว้ในบัญชีให้เปิดได้ทุกเครื่อง (ฐาน: การให้บริการตามคำขอของคุณ)',
    'ดูว่าหน้าไหนมีคนใช้ หน้าไหนมีปัญหา เพื่อปรับปรุงเว็บ และป้องกันการใช้งานในทางที่ผิด (ฐาน: ประโยชน์โดยชอบด้วยกฎหมาย)',
    'ตอบเรื่องที่คุณแจ้งมา',
    'เราไม่ขายข้อมูล ไม่ใช้ข้อมูลเพื่อโฆษณา และไม่ส่งอีเมลการตลาด',
   ]},
   {h:'5. ใครประมวลผลข้อมูลแทนเรา',p:['ผู้ให้บริการเหล่านี้ทำงานแทนเราเท่านั้น: Vercel (โฮสต์เว็บและเก็บรูปโปรไฟล์), Upstash (ฐานข้อมูล), Google (เข้าสู่ระบบ), Resend (ส่งอีเมลแจ้งเตือนถึงคุณ โดยได้รับอีเมลของคุณเพื่อส่งเท่านั้น) และ ntfy (ส่งแจ้งเตือนถึงผู้จัดทำ เช่น มีคนเข้าเว็บ หรือมีข้อความแจ้งปัญหา โดยไม่มีอีเมลหรือช่องทางติดต่อของคุณ) ข้อมูลอาจถูกเก็บบนเซิร์ฟเวอร์นอกประเทศไทย ซึ่งผู้ให้บริการเหล่านี้มีมาตรการคุ้มครองข้อมูลตามมาตรฐานสากล']},
   {h:'6. เก็บนานแค่ไหน',li:[
    'บันทึกการเข้าชมรายคน: 30 วัน แล้วลบอัตโนมัติ หลังจากนั้นเหลือแค่ตัวเลขสรุปรายวันที่ไม่ระบุว่าเป็นใคร เช่น จำนวนคนและจำนวนครั้งที่เปิดแต่ละหน้า',
    'บัญชีและสิ่งที่บันทึก: จนกว่าคุณจะลบบัญชี หรือเมื่อไม่ได้ใช้งานต่อเนื่อง 24 เดือน',
    'ข้อความแจ้งปัญหา: เก็บไว้ไม่เกิน 2,000 ข้อความล่าสุด และลบให้เมื่อคุณขอ',
    'โปรไฟล์นักเตะ: อยู่จนกว่าคุณจะลบเองหรือลบบัญชี สถานะ “กำลังหาทีม” เปิดครั้งละ 60 วัน การลบบัญชีลบโปรไฟล์พร้อมรูป โพสต์ ความคิดเห็น การถูกใจ การติดตาม แจ้งเตือน และรายการที่กด “สนใจ” ไปด้วย และเอาชื่อคุณออกจากรายชื่อนักเตะและแอดมินของทีม',
    'หน้าทีม: อยู่จนกว่าแอดมินจะลบ ประกาศปิดเองหลังวันสุดท้าย และลบไปพร้อมหน้าทีม',
   ]},
   {h:'7. สิทธิของคุณ',p:['คุณขอดูหรือขอสำเนาข้อมูล ขอแก้ไข ขอลบ คัดค้านหรือขอให้ระงับการใช้ข้อมูลได้ ลบบัญชีได้เองทันทีที่หน้า “บัญชีของฉัน” สำหรับเรื่องอื่นให้ติดต่อเราทาง LINE หรืออีเมลในข้อ 1 เราจะตอบภายใน 30 วัน และคุณร้องเรียนต่อสำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล (สคส.) ได้']},
   {h:'8. ผู้ใช้อายุน้อย',p:['ถ้าคุณอายุต่ำกว่า 20 ปี โปรดให้ผู้ปกครองรับทราบก่อนเข้าสู่ระบบ ส่วนการใช้เว็บโดยไม่เข้าสู่ระบบไม่ต้องให้ข้อมูลส่วนตัวใดๆ','โปรไฟล์ของผู้เล่นอายุต่ำกว่า 18 ปี ต้องมีพ่อแม่หรือผู้ปกครองยินยอม (ติ๊กยินยอมในฟอร์ม) ถือว่าผู้ปกครองยินยอมให้แสดงข้อมูลตามข้อ 2 ต่อสาธารณะ และถอนความยินยอมได้ทุกเมื่อโดยลบโปรไฟล์']},
   {h:'9. การเปลี่ยนแปลง',p:['ถ้าเราแก้นโยบายนี้ จะแจ้งบนหน้านี้พร้อมวันที่ปรับปรุง']},
  ]},
 en:{title:'Privacy policy',updated:'Last updated 23 Dec 2026',
  lead:'Project GM is free to use without an account. This page says what we keep, why, for how long, and what you can do about it, under Thailand’s Personal Data Protection Act 2019 (PDPA).',
  blocks:[
   {h:'1. Who looks after the data',p:[`Project GM is made by WingZab, the data controller for what this page describes. Contact: LINE ID ${LINE_ID}, email ${CONTACT_EMAIL}, or “Report a problem / suggestion” on any page.`]},
   {h:'2. What we keep',li:[
    'Visit records (everyone): pages opened, buttons pressed, time on each page, kind of device, screen width, browser, language, and the approximate city and country of the connection. Each browser gets a random code, not your name. Our records keep no IP address and nothing you type (the host sees the IP address briefly to deliver the page).',
    'If you choose to sign in with Google: your Google account id, email, display name, when you joined and last used the site, and what you save (dream teams, favourite club, followed schools). We never get your password and ask for nothing else in your Google account.',
    'If you send “Report a problem / suggestion”: the message, a contact if you give one, the page you were on and the kind of device.',
    'If you make a player profile (including “Find a team”): what you fill in (name, date of birth, position, contract situation, the province you live in, where and what you would play, expected pay, video and social links, football path, skills, awards, about you, a profile photo if you add one, and the contact details you give). The profile is public, anyone may see it and search engines may show it, except the date of birth (shown as an age) and the contact details, which only signed-in visitors see, and only those you chose to show. We note which account opened which profile’s contact details, and show a profile’s owner which members viewed it in the last 30 days.',
    'Players under 18: a parent or guardian makes the profile from their own account or gives consent first. A child’s profile is public like an adult’s, including the full name, photo, clips and what was filled in; the contact shown is a parent’s or club’s. The parent may edit, hide or delete it at any time, and may ask us to delete it at once by LINE or email (section 1).',
    'Posts, comments, likes and follows are public and show your profile name; the owner gets an in-site notification.',
    'Email alerts: when someone is interested in your profile or team, such as pressing “Interested”, opening your contact details or asking to contact you, we may email the Google account you sign in with. The email names nobody and carries no one’s details. Turn it off at any time from the link in the email or on “Your account”. You can see on the notifications page who opened your contact details.',
    'Team pages and listings: the team’s name, kind, province, ground, results it typed, and its admins’ names and roles are public; the team’s contact is shown to signed-in visitors only. When you press “Interested” on a listing, the team’s admins see your name, age and profile link.',
    'If you came through a personal link from the maker, your visits show under the name given to that link.',
    'For security, when someone enters a wrong back-office password we keep a one-way code made from the IP address for 15 minutes, to limit guessing.',
   ]},
   {h:'3. Cookies and browser storage',p:['Only what the site needs: a sign-in cookie (when signed in, 30 days), a two-minute cookie after you change something so you see it at once and settings kept in your own browser, such as the club you picked, the dream team in progress and the language. No advertising cookies and no third-party trackers.','Player photos load straight from Thai League’s system, and highlight clips are embedded from YouTube in its privacy-enhanced mode (youtube-nocookie). Those sites see your connection under their own policies.']},
   {h:'4. Why',li:['To do what you ask, such as keeping your dream teams on your account (performing your request).','To see which pages are used or broken, improve the site and prevent misuse (legitimate interest).','To answer what you report.','We do not sell data, use it for advertising or send marketing email.']},
   {h:'5. Who processes it for us',p:['Vercel (hosting and profile photos), Upstash (database), Google (sign-in), Resend (sends the alert emails to you and gets your address only for that) and ntfy (notifications to the maker, such as a visit or a new problem report, never your email or contact). Data may be stored on servers outside Thailand, with these providers’ standard safeguards.']},
   {h:'6. How long',li:['Visit records of each browser: 30 days, then deleted automatically. After that only daily totals stay, which say nothing about who, such as how many people opened each page.','Account and what you saved: until you delete the account, or after 24 months without use.','Problem reports: the latest 2,000 at most; deleted on request.','Player profiles: kept until you delete the profile or your account; “looking for a team” is on 60 days at a time. Deleting the account deletes the profile and its photo, posts, comments, likes, follows, notifications and “Interested” entries, and takes you off any team’s player list or admins.','Team pages: until an admin deletes them; listings close after their last day and go with the team page.']},
   {h:'7. Your rights',p:['You may ask to see or get a copy of your data, correct it, delete it, object to or restrict its use. You can delete your account yourself at any time on “Your account”. For anything else contact us by LINE or email (section 1); we answer within 30 days. You may also complain to Thailand’s Personal Data Protection Committee office (PDPC).']},
   {h:'8. Younger users',p:['If you are under 20, please let a parent or guardian know before you sign in. Using the site without signing in needs no personal details.','A profile of a player under 18 needs a parent’s or guardian’s consent (the consent box in the form), which covers showing what section 2 describes publicly; it can be withdrawn at any time by deleting the profile.']},
   {h:'9. Changes',p:['If this policy changes, this page says so with the date.']},
  ]},
};

const TERMS:Record<'th'|'en',Doc>={
 th:{title:'ข้อตกลงการใช้งาน',updated:'ปรับปรุงล่าสุด 21 ธ.ค. 2569',
  lead:'การใช้ Project GM ถือว่าคุณยอมรับข้อตกลงนี้',
  blocks:[
   {h:'1. Project GM คืออะไร',p:['เครือข่ายนักเตะ (โปรไฟล์ ฟีด หน้าทีม และประกาศคัดตัว) และเว็บรวมข้อมูลและวิเคราะห์ฟุตบอลไทย จัดทำโดย WingZab ใช้ได้ฟรี การเข้าสู่ระบบเป็นทางเลือก','Project GM ไม่ใช่เว็บไซต์ทางการ และไม่เกี่ยวข้องกับหรือได้รับการรับรองจากบริษัท ไทยลีก จำกัด สมาคมกีฬาฟุตบอลแห่งประเทศไทยฯ สถานีโทรทัศน์ช่อง 7HD หรือสโมสรใด']},
   {h:'2. ข้อมูลบนเว็บ',p:['ข้อมูลมาจากแหล่งที่เผยแพร่ต่อสาธารณะ และระบุที่มาไว้ในแต่ละหน้า ข้อมูลอาจล่าช้าหรือคลาดเคลื่อน เราไม่รับประกันความถูกต้องครบถ้วน และไม่ควรใช้ข้อมูลนี้ตัดสินใจเรื่องเงินหรือการพนัน']},
   {h:'3. ชื่อ โลโก้ และรูปภาพ',p:['ชื่อ โลโก้ และรูปภาพของลีก สโมสร และนักกีฬา เป็นของเจ้าของสิทธิ์แต่ละราย ถ้าคุณเป็นเจ้าของสิทธิ์และต้องการให้แก้ไขหรือนำเนื้อหาออก ติดต่อเราได้ แล้วเราจะดำเนินการโดยเร็ว']},
   {h:'4. สิ่งที่ไม่อนุญาต',li:['ดึงข้อมูลจากเว็บแบบอัตโนมัติจำนวนมาก','คัดลอก ดัดแปลง หรือสร้างเว็บหรือข้อมูลนี้ซ้ำ ด้วยมือ บอท หรือ AI และนำไปฝึกหรือสร้างระบบอื่น โดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร','พยายามเจาะ โจมตี หรือทำให้ระบบใช้งานไม่ได้','ตั้งชื่อทีมหรือส่งข้อความที่หยาบคาย หมิ่นประมาท หรือละเมิดผู้อื่น']},
   {h:'5. บัญชี',p:['บัญชีเป็นทางเลือก คุณลบบัญชีได้ทุกเมื่อ เราอาจระงับบัญชีที่ใช้งานผิดข้อตกลงนี้']},
   {h:'5.1 โปรไฟล์ หน้าทีม และประกาศ',li:['คุณรับผิดชอบสิ่งที่คุณลง ต้องเป็นข้อมูลจริงของคุณ ของลูก หรือของทีมที่คุณดูแลจริง ห้ามแอบอ้างเป็นคนอื่น สโมสร หรือโรงเรียน','โปรไฟล์ของผู้เล่นอายุต่ำกว่า 18 ปี ต้องลงโดยหรือได้รับความยินยอมจากพ่อแม่หรือผู้ปกครอง','ห้ามเรียกเก็บเงินค่าคัดตัวหรือค่าดำเนินการโดยหลอกลวง ห้ามใช้ระบบติดต่อเพื่อคุกคาม ขายของ หรือชักชวนเรื่องที่ไม่เกี่ยวกับฟุตบอล','ติ๊กฟ้าแปลว่า Project GM ตรวจแล้วว่าทีมมีอยู่จริงและผู้ดูแลเป็นคนของทีม ไม่ได้รับรองข้อเสนอหรือการจ่ายเงินใดๆ','Project GM เป็นแค่ที่ให้นักเตะและทีมเจอกัน ไม่ใช่ตัวแทนหรือคู่สัญญา การตกลงเรื่องทีม ค่าตัว หรือสัญญาเป็นเรื่องระหว่างคุณกับอีกฝ่าย','เราลบหรือซ่อนเนื้อหา และระงับบัญชีที่ผิดข้อตกลงได้ ถ้าพบสิ่งผิดปกติ กดรายงานในโพสต์ โปรไฟล์ หรือหน้าทีม']},
   {h:'6. การให้บริการ',p:['เราให้บริการตามสภาพที่เป็นอยู่ อาจปรับปรุง เปลี่ยนแปลง หรือหยุดบางส่วนได้ และไม่รับผิดต่อความเสียหายจากการใช้ข้อมูลบนเว็บ เท่าที่กฎหมายอนุญาต']},
   {h:'7. กฎหมายที่ใช้',p:['ข้อตกลงนี้ใช้กฎหมายไทย']},
   {h:'8. ติดต่อ',p:[`LINE ID ${LINE_ID} หรืออีเมล ${CONTACT_EMAIL} (ดูหน้า “เกี่ยวกับ”)`]},
  ]},
 en:{title:'Terms of use',updated:'Last updated 21 Dec 2026',
  lead:'By using Project GM you accept these terms.',
  blocks:[
   {h:'1. What Project GM is',p:['A football players’ network (profiles, feed, team pages and trial listings) and a Thai football data and analysis site, made by WingZab, free to use; signing in is optional.','Project GM is not an official site and is not part of or endorsed by Thai League Co., Ltd., the Football Association of Thailand, Channel 7HD or any club.']},
   {h:'2. The data',p:['Data comes from publicly published sources, named on each page. It may be late or wrong; we do not guarantee it is accurate or complete, and it should not be used for money or betting decisions.']},
   {h:'3. Names, logos and pictures',p:['Names, logos and pictures of leagues, clubs and players belong to their owners. If you own the rights and want something corrected or taken down, contact us and we will act quickly.']},
   {h:'4. Not allowed',li:['Automated bulk collection from the site.','Copying, adapting or rebuilding this site or its data — by hand, by bots or with AI — or using it to train or build other systems, without written permission.','Trying to break into, attack or overload the site.','Team names or messages that are abusive, defamatory or infringe others’ rights.']},
   {h:'5. Accounts',p:['An account is optional and you can delete it at any time. We may suspend an account used against these terms.']},
   {h:'5.1 Profiles, team pages and listings',li:['You are responsible for what you post. It must be true and about you, your child or a team you really run. No pretending to be another person, club or school.','A profile of a player under 18 must be made by, or with the consent of, a parent or guardian.','No trial or handling fees taken by deception. Contact features are for football only: no harassment, selling or unrelated approaches.','A blue tick means Project GM checked the team exists and its admin belongs to it. It does not vouch for any offer or payment.','Project GM only helps players and teams find each other. It is not an agent or a party to any deal; terms, pay or contracts are between you and the other side.','We may remove or hide content and suspend accounts that break these terms. Report anything wrong on the post, profile or team page.']},
   {h:'6. The service',p:['Provided as it is. We may improve, change or stop parts of it, and to the extent the law allows we are not liable for loss from using the data on the site.']},
   {h:'7. Law',p:['These terms are governed by Thai law.']},
   {h:'8. Contact',p:[`LINE ID ${LINE_ID} or email ${CONTACT_EMAIL} (see About).`]},
  ]},
};

export function LegalPage({kind}:{kind:'privacy'|'terms'}){
 const {locale}=useI18n();
 const doc=(kind==='privacy'?PRIVACY:TERMS)[locale==='th'?'th':'en'];
 const other=kind==='privacy'?{href:'/terms',label:locale==='th'?'ข้อตกลงการใช้งาน':'Terms of use'}:{href:'/privacy',label:locale==='th'?'นโยบายความเป็นส่วนตัว':'Privacy policy'};
 return <article className="lg-page">
  <header><h1>{doc.title}</h1><p className="lg-updated">{doc.updated}</p><p className="lg-lead">{doc.lead}</p></header>
  {doc.blocks.map(b=><section key={b.h}><h2>{b.h}</h2>{b.p?.map((x,i)=><p key={i}>{x}</p>)}{b.li&&<ul>{b.li.map((x,i)=><li key={i}>{x}</li>)}</ul>}</section>)}
  <p className="lg-more"><a href={other.href}>{other.label}</a> · <a href="/about">{locale==='th'?'เกี่ยวกับ':'About'}</a>{kind==='privacy'&&<> · <a href="/member">{locale==='th'?'บัญชีของฉัน':'Your account'}</a></>}</p>
 </article>;
}

/** The small line at the foot of every page: who made it, not official, and the two pages above. */
export function SiteFooter(){
 const {locale}=useI18n();
 const th=locale==='th';
 return <footer className="lg-foot"><span>© 2026 Project GM · {th?'โดย WingZab · ไม่ใช่เว็บไซต์ทางการ':'by WingZab · not an official site'}</span>
  <nav aria-label={th?'ข้อมูลเว็บไซต์':'Site information'}><a href="/privacy">{th?'นโยบายความเป็นส่วนตัว':'Privacy'}</a><a href="/terms">{th?'ข้อตกลงการใช้งาน':'Terms'}</a><a href="/about">{th?'เกี่ยวกับ':'About'}</a></nav></footer>;
}
