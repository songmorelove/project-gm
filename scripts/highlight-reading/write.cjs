// node scripts/highlight-reading/write.cjs <spec.json>: writes data/goal-videos/thaileague-<t>-<id>.json in the same format as earlier runs.
// Method and notes worded for a commentary-only reading (frames not checked), as corrected on 1 Dec 2026.
const fs=require('fs');const R=require('path').resolve(__dirname,'../..')+'/';
const spec=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const NOTES={
 pen:['Penalty, so there is no assist.','ลูกจุดโทษ จึงไม่มีผู้จ่าย','none'],
 save:['The ball came off a save or a block before the goal, so there is no assist.','บอลมาจากการเซฟหรือการบล็อกก่อนเข้าประตู จึงไม่มีผู้จ่าย','none'],
 own:['Own goal, so there is no assist.','ทำเข้าประตูตัวเอง จึงไม่มีผู้จ่าย','none'],
 dfk:['Direct free kick, so there is no assist.','ฟรีคิกโดยตรง จึงไม่มีผู้จ่าย','none'],
 opp:["The last touch before the scorer was an opponent's (a failed clearance or header), so there is no assist.",'ผู้สัมผัสบอลคนสุดท้ายก่อนถึงผู้ยิงเป็นฝ่ายตรงข้าม (สกัดหรือโหม่งพลาด) จึงไม่มีแอสซิสต์','none'],
 solo:['The scorer won the ball or ran with it himself, so there is no assist.','ผู้ทำประตูได้บอลหรือเลี้ยงมาเอง จึงไม่มีผู้จ่าย','none'],
 seen:['The commentary does not say who made the pass before the goal, so the assist is left open.','ผู้บรรยายไม่ได้บอกว่าใครจ่ายบอลก่อนประตู จึงยังไม่ระบุผู้จ่าย','unknown'],
 named:['The commentary does not name the passer, so the assist is left open.','ผู้บรรยายไม่ได้เอ่ยชื่อผู้จ่าย จึงยังไม่ระบุผู้จ่าย','unknown'],
 shot:["The ball reached the scorer off a team-mate's mis-hit shot, not a pass, so there is no assist.",'บอลมาถึงผู้ยิงจากลูกยิงที่ไม่เต็มเท้าของเพื่อนร่วมทีม ไม่ใช่การจ่าย จึงไม่มีแอสซิสต์','none'],
 unclear:['It is unclear whether the last ball was a shot or a pass, so the assist is left open.','ไม่ชัดว่าบอลสุดท้ายเป็นการยิงหรือการจ่าย จึงยังไม่ระบุผู้จ่าย','unknown'],
 throw:['A long throw bounced into the box; the commentary does not say whether anyone touched it before the scorer, so the assist is left open.','ทุ่มไกลแล้วบอลกระดอนในกรอบ ผู้บรรยายไม่ได้บอกว่ามีใครแตะก่อนถึงผู้ยิงหรือไม่ จึงยังไม่ระบุผู้จ่าย','unknown'],
 unsure:['The commentary itself is unsure whether the last pass counts as an assist, so it is left open.','ผู้บรรยายเองไม่แน่ใจว่าบอลสุดท้ายนับเป็นแอสซิสต์หรือไม่ จึงยังไม่ระบุ','unknown'],
 nick:['The commentary names the passer only by a nickname that does not match the line-up, so the assist is left open.','ผู้บรรยายเรียกผู้จ่ายด้วยชื่อเล่นที่ไม่ตรงกับรายชื่อในใบส่งตัว จึงยังไม่ระบุผู้จ่าย','unknown'],
 flick:["The ball was flicked on or deflected before the goal; the last touch can't be identified.",'บอลถูกโหม่งต่อหรือเปลี่ยนทางก่อนเข้าประตู ระบุคนสัมผัสสุดท้ายไม่ได้','unknown'],
 scramble:['The goal came out of a goalmouth scramble, so there is no assist.','ประตูมาจากบอลชุลมุนหน้าประตู จึงไม่มีผู้จ่าย','none'],
 nogoal:['The goal is not shown in the highlight video, so the assist is left open.','คลิปไฮไลต์ไม่มีประตูลูกนี้ จึงยังไม่ระบุผู้จ่าย','unknown'],
};
const L=JSON.parse(fs.readFileSync(R+`data/public/thaileague-${spec.t}-lineups.json`))[String(spec.id)];
const lineupFile=`data/public/thaileague-${spec.t}-lineups.json`;
let h=0,a=0;
const goals=spec.goals.map(g=>{
 g.team==='home'?h++:a++;
 const o={id:'g'+String(g.min),minute:String(g.min),team:g.team};
 if(g.side)o.playerSide=g.side;
 Object.assign(o,{scorer:g.scorer,score:`${h}-${a}`,assist:g.assist??null});
 if(o.assist===null){const n=NOTES[g.why];if(!n)throw new Error('why for '+o.id);o.assistNote=n[0];o.assistNoteTh=n[1];o.assistStatus=n[2]}
 else{o.assistNote=null;o.assistNoteTh=null}
 Object.assign(o,{situation:g.sit??null,origin:g.orig??null,flank:g.flank??null,finalAction:g.fin??null,shotZone:g.zone??null,
  pattern:g.pat,patternTh:g.patTh,bodyPart:g.body??null,clip:{from:g.clip[0],goal:g.clip[1]??null,replay:g.clip[2]??null},how:g.how,howTh:g.howTh});
 return o;});
if(`${h}-${a}`!==`${L.homeScore}-${L.awayScore}`)throw new Error('score mismatch '+h+'-'+a);
const out={schemaVersion:1,kind:'goal-video-notes',tournament:spec.t,providerMatchId:spec.id,date:L.date,home:L.home,away:L.away,score:`${L.homeScore}-${L.awayScore}`,
 video:{title:spec.title,publisher:spec.publisher||'Thai League Official (YouTube)',url:'https://www.youtube.com/watch?v='+spec.yt,youtubeId:spec.yt,viewedAt:spec.viewedAt},
 method:`Scorer, minute and score order: official match report (${lineupFile}). Assist, situation, origin of the move, flank, final ball, shot zone, pattern, body part and the clip times: read from the highlight video's commentary only (YouTube's Thai auto-captions of the broadcast, taken from the player's own caption request in the browser; no download), which names the players in the move. The frames were not checked in this reading, so whatever the commentary leaves open is left empty. A name is only used when it matches one player of that line-up. An assist is the last pass or delivery by a team-mate straight to the scorer; after a save, a block, a shot off the woodwork or a scramble there is none. Flank is from the attacking team's view (its left / centre / right). What the commentary does not say is left empty.`,
 goals};
const f=R+`data/goal-videos/thaileague-${spec.t}-${spec.id}.json`;fs.writeFileSync(f,JSON.stringify(out,null,2)+'\n');console.log('wrote',f.split('/').pop(),goals.length,'goals');
