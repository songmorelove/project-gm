import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHistoryPage,readHistoryPage,HistoryPageChangedError} from '../application/player-match-history-page.mjs';
const scope={playerId:'PLY_000039',readerClubId:'CLB_POLICE_TERO',page:0};
function row(number,date='2026-09-20'){
 const source_reference=JSON.stringify(['thaileague','2026/27',226,number]);
 return {source_reference,revision:1,reader_club_id:scope.readerClubId,published:true,report:{season:'2026/27',tournament:226,sourceMatchNumber:number,date,home:'TEST HOME',away:'TEST AWAY',homeScore:0,awayScore:0},project_gm_public_match_performances:[{player_id:scope.playerId,performance:{canonicalPlayerId:scope.playerId,fixtureReference:source_reference,revision:1,club:'TEST HOME',starter:true,appeared:true,goals:0,ownGoals:0,minutes:null,assists:null}}]};
}
test('106 synthetic matches page without gaps, duplicates or a 100-row ceiling',()=>{
 const rows=Array.from({length:106},(_,i)=>row(i+1,new Date(Date.UTC(2026,0,1+Math.floor(i/2))).toISOString().slice(0,10)));
 rows.sort((a,b)=>a.report.date===b.report.date?(a.source_reference<b.source_reference?-1:1):a.report.date>b.report.date?-1:1);
 const seen=[];
 for(let page=0;page<22;page++){
  const start=page*5,chunk=rows.slice(start,start+5),result=readHistoryPage(chunk,`${start}-${start+chunk.length-1}/106`,{...scope,page});
  assert.equal(result.total,106);assert.equal(result.hasPrevious,page>0);assert.equal(result.hasNext,page<21);seen.push(...result.matches.map(m=>m.sourceReference));
 }
 assert.deepEqual(seen,rows.map(r=>r.source_reference));assert.equal(new Set(seen).size,106);
});
test('provider pages must be chronological before pagination, not sorted after truncation',()=>{
 assert.throws(()=>readHistoryPage([row(35),row(36,'2026-09-21')],'0-1/2',scope),/Unordered/);
 assert.throws(()=>readHistoryPage([row(36),row(35)],'0-1/2',scope),/Unordered/);
});
test('missing, truncated and incorrectly offset provider ranges are not accepted',()=>{
 for(const range of [null,'0-0/*','0-0/6','1-1/1','0-4/1','0-0/9007199254740992'])assert.throws(()=>readHistoryPage([row(35)],range,scope));
 assert.throws(()=>readHistoryPage([row(35)],'0-0/6',{...scope,page:1}));
 assert.throws(()=>readHistoryPage([],'*/0',{...scope,page:1}),HistoryPageChangedError);
 assert.equal(readHistoryPage([],'*/0',scope).total,0);
});
test('embedded children must contain only the requested canonical player',()=>{
 for(const children of [[],[{},{}],[{player_id:'PLY_000040',performance:row(35).project_gm_public_match_performances[0].performance}],null])assert.throws(()=>readHistoryPage([{...row(35),project_gm_public_match_performances:children}],'0-0/1',scope));
});
test('page parser accepts only bounded nonnegative integer strings',()=>{
 assert.equal(parseHistoryPage(null),0);assert.equal(parseHistoryPage('99999'),99999);
 for(const value of ['-1','01','1e2','1.1','',' 1','100000'])assert.equal(parseHistoryPage(value),null);
});
