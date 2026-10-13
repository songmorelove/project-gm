import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {playerMatchHistory} from '../application/player-match-history.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../data-staging/thai-league-2/2026-27/'+p,import.meta.url),'utf8'));
const report=read('round4-card-1/report.json');
test('unused substitute is not presented as a played appearance',()=>{
 const p={rowKey:'tl226-club42-row-29',shirtNumber:95,name:'VICTOR CLEMENTE DE OLIVEIRA CAPINAN'};
 assert.equal(playerMatchHistory(p,'Phrae United',report)[0].selection,'Unused substitute');
});
test('synthetic own goal remains separate from goals; replacement selections fail closed',()=>{
 const p={rowKey:'tl226-club42-row-4',shirtNumber:7,name:'KENTO NAGASAKI'};
 const changed=structuredClone(report);
 changed.events.push({side:'away',player:7,type:'own_goal',minute:88});
 const v=playerMatchHistory(p,'Phrae United',changed)[0];
 assert.equal(v.ownGoals,1);assert.equal(v.goals,0);
 changed.lineups.away.find(x=>x.number===7).name='DIFFERENT PERSON';
 assert.deepEqual(playerMatchHistory(p,'Phrae United',changed),[]);
});
test('all 45 committed roster profiles expose match history, unselected players do not',()=>{
 let count=0;
 for(const file of ['pattaya','phrae']){
 const roster=read(file+'-players.json');
 for(const [i,row] of roster.rows.entries()){
 const player={rowKey:`tl226-club${roster.sourceIdentifiers.club}-row-${i}`,shirtNumber:row[0],name:row[1]};
 const history=playerMatchHistory(player,roster.clubName,report);
 if(history.length){count++;assert.equal(history[0].minutes,null);assert.equal(history[0].scope,'REVIEWED_MATCH_ONLY');}
 assert.deepEqual(playerMatchHistory({...player,name:player.name+' changed'},roster.clubName,report),[]);
 assert.deepEqual(playerMatchHistory({...player,rowKey:'tl999-club42-row-1'},roster.clubName,report),[]);
 assert.deepEqual(playerMatchHistory(player,roster.clubName,{...report,sourceMatchNumber:36}),[]);
 }
 }assert.equal(count,45);
});
test('unselected or null player never gains a performance',()=>{
 assert.deepEqual(playerMatchHistory(null,'Phrae United',report),[]);
 const p={rowKey:'tl226-club42-row-4',shirtNumber:7,name:'KENTO NAGASAKI'};
 assert.deepEqual(playerMatchHistory(p,'Phrae United',{...report,lineups:{...report.lineups,away:[]}}),[]);
 const view=playerMatchHistory(p,'Phrae United',report)[0];assert.equal(view.canonicalPlayerId,'PLY_000035');
 assert.equal(view.goals,report.events.filter(e=>e.side==='away'&&e.player===7&&['goal','penalty_goal'].includes(e.type)).length);
});
