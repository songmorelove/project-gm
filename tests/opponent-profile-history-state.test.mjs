import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {getPublishedRosterIdentity as getCommittedRosterIdentity} from '../application/published-roster-identities.mjs';
import phrae from '../data-staging/thai-league-2/2026-27/phrae-players.json' with {type:'json'};
import tero from '../data-staging/thai-league-2/2026-27/next-tero-roster-observation.json' with {type:'json'};
import {rosterRowToTeamPlayer} from '../application/team-player-observation.mjs';
const source=readFileSync(new URL('../app/player-match-history.tsx',import.meta.url),'utf8');
function fixture(club='Phrae United'){
 const states=[];let cursor=0,effect;const pending=[];const exports={};
 const require=name=>{
  if(name==='react')return {useState:initial=>{const slot=cursor++;if(!(slot in states))states[slot]=initial;return [states[slot],value=>{states[slot]=value}]},useEffect:fn=>{effect=fn},useLayoutEffect:()=>{},useRef:()=>({current:null})};
  if(name==='lucide-react')return {BarChart3:'icon'};
  if(name.endsWith('published-roster-identities.mjs'))return {getPublishedRosterIdentity:getCommittedRosterIdentity};
  if(name.endsWith('profile-canvas-fit.mjs'))return {observeProfileCanvasFit:()=>{}};
  if(name.endsWith('.css'))return {};
  throw Error('Unexpected import '+name);
 };
 const fetch=(url,options)=>new Promise(resolve=>pending.push({url,options,resolve}));
 const h=(tag,props,...children)=>({tag:typeof tag==='function'?tag.name:tag,props,children});
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,jsxFactory:'h',target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','exports','h','fetch','React',code)(require,exports,h,fetch,{Fragment:'fragment'});
 const tree=player=>{cursor=0;return exports.PlayerMatchHistory({playerId:typeof player==='string'?player:getCommittedRosterIdentity(club,player)?.canonicalPlayerId})};
 return {tree,render:player=>JSON.stringify(tree(player)),runEffect:()=>effect(),pending};
}
const players=phrae.rows.map((row,index)=>rosterRowToTeamPlayer(phrae,row,index));
const first=players.find(player=>player.name==='KENTO NAGASAKI'),second=players.find(player=>player.name==='TAKU ITO');
const teroPlayers=tero.rows.map((row,index)=>rosterRowToTeamPlayer(tero,row,index));
const anipong=teroPlayers.find(player=>player.name==='ANIPONG KIJKAM'),rattanai=teroPlayers.find(player=>player.name==='RATTANAI SONGSANGCHAN'),suriya=teroPlayers.find(player=>player.name==='SURIYA MAHASARN');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const pageData=(matches,page=0,total=matches.length)=>({matches,page,pageSize:5,total,hasPrevious:page>0,hasNext:page*5+matches.length<total});
const response=(opponent,player=first,club='Phrae United')=>({ok:true,json:async()=>pageData([{canonicalPlayerId:getCommittedRosterIdentity(club,player).canonicalPlayerId,sourceReference:'match-35',revision:1,date:'2026-09-20',opponent,home:'Pattaya',away:'Phrae',homeScore:0,awayScore:3,selection:'Started',goals:0,ownGoals:0,minutes:null,assists:null}])});

test('Squad canonical IDs use the same guarded history consumer as opponents',async()=>{
 const ownId='PLY_000001',f=fixture(),base=(await response('OWN_HISTORY').json()).matches[0];
 f.render(ownId);f.runEffect();assert.match(f.pending[0].url,/player=PLY_000001&page=0/);
 f.pending[0].resolve({ok:true,json:async()=>pageData([{...base,canonicalPlayerId:ownId}])});
 await flush();assert.match(f.render(ownId),/OWN_HISTORY/);
 assert.doesNotMatch(f.render('PLY_000002'),/OWN_HISTORY/);
 const ownSource=readFileSync(new URL('../app/project-gm-client.tsx',import.meta.url),'utf8');
 assert.match(ownSource,/<PlayerMatchHistory playerId=\{selectedPlayer.id\}/);
 const opponentSource=readFileSync(new URL('../app/opponent-player-profile.tsx',import.meta.url),'utf8');
 assert.match(opponentSource,/getPublishedRosterIdentity\(club,player\)/);
 assert.match(opponentSource,/<PlayerMatchHistory playerId=\{playerId\}/);
});
test('switching players never displays the preceding player history while loading',async()=>{
 const f=fixture();assert.match(f.render(first),/Loading match history/);const stop=f.runEffect();
 f.pending[0].resolve(response('FIRST_PLAYER_HISTORY'));await flush();assert.match(f.render(first),/FIRST_PLAYER_HISTORY/);
 const changed=f.render(second);assert.doesNotMatch(changed,/FIRST_PLAYER_HISTORY/);assert.match(changed,/Loading match history/);stop();
 f.runEffect();assert.match(f.pending[1].url,/PLY_000037/);f.pending[1].resolve(response('SECOND_PLAYER_HISTORY',second));await flush();assert.match(f.render(second),/SECOND_PLAYER_HISTORY/);
});

test('published Tero Anipong to unresolved Rattanai to Suriya never flashes prior history or requests an unlinked identity',async()=>{
 assert.equal(getCommittedRosterIdentity(tero.clubName,anipong).canonicalPlayerId,'PLY_000001');
 assert.equal(getCommittedRosterIdentity(tero.clubName,rattanai),null);
 assert.equal(getCommittedRosterIdentity(tero.clubName,suriya).canonicalPlayerId,'PLY_000003');
 const f=fixture(tero.clubName);f.render(anipong);const stopAnipong=f.runEffect();
 assert.equal(f.pending[0].url,'/api/player-match-history?player=PLY_000001&page=0');
 f.pending[0].resolve(response('ANIPONG_HISTORY',anipong,tero.clubName));await flush();
 assert.match(f.render(anipong),/ANIPONG_HISTORY/);
 const unresolved=f.render(rattanai);
 assert.match(unresolved,/No match history available yet/);assert.doesNotMatch(unresolved,/ANIPONG_HISTORY|Loading match history/);
 stopAnipong();assert.equal(f.runEffect(),undefined);assert.equal(f.pending.length,1);
 const linked=f.render(suriya);
 assert.match(linked,/Loading match history/);assert.doesNotMatch(linked,/ANIPONG_HISTORY/);
 const stopSuriya=f.runEffect();assert.equal(f.pending.length,2);
 assert.equal(f.pending[1].url,'/api/player-match-history?player=PLY_000003&page=0');
 f.pending[1].resolve(response('SURIYA_HISTORY',suriya,tero.clubName));await flush();
 assert.match(f.render(suriya),/SURIYA_HISTORY/);assert.doesNotMatch(f.render(suriya),/ANIPONG_HISTORY/);stopSuriya();
});

test('late Anipong response is ignored after unresolved Rattanai and the current published Suriya response',async()=>{
 const f=fixture(tero.clubName);f.render(anipong);const stopAnipong=f.runEffect();
 assert.match(f.render(rattanai),/No match history available yet/);stopAnipong();
 assert.equal(f.pending[0].options.signal.aborted,true);
 assert.equal(f.runEffect(),undefined);assert.equal(f.pending.length,1);
 assert.match(f.render(suriya),/Loading match history/);const stopSuriya=f.runEffect();
 assert.deepEqual(f.pending.map(request=>request.url),[
  '/api/player-match-history?player=PLY_000001&page=0','/api/player-match-history?player=PLY_000003&page=0',
 ]);
 f.pending[1].resolve(response('CURRENT_SURIYA_HISTORY',suriya,tero.clubName));await flush();
 const current=f.render(suriya);assert.match(current,/CURRENT_SURIYA_HISTORY/);
 f.pending[0].resolve(response('LATE_ANIPONG_HISTORY',anipong,tero.clubName));await flush();
 assert.equal(f.render(suriya),current);assert.doesNotMatch(f.render(suriya),/LATE_ANIPONG_HISTORY/);
 assert.equal(f.pending.length,2);stopSuriya();
});

test('two matches on one date render with distinct revision-aware keys',async()=>{
 const f=fixture(),base=(await response('ONE').json()).matches[0];f.render(first);f.runEffect();
 f.pending[0].resolve({ok:true,json:async()=>pageData([base,{...base,sourceReference:'match-36',opponent:'TWO'}])});await flush();
 const tree=JSON.parse(f.render(first)),keys=[];
 const visit=node=>{if(!node||typeof node!=='object')return;if(node.props?.className==='opponent-match-row')keys.push(node.props.key);for(const child of Object.values(node))if(Array.isArray(child))child.forEach(visit);else if(child&&typeof child==='object')visit(child);};visit(tree);
 assert.equal(keys.length,2);assert.equal(new Set(keys).size,2);
 const duplicate=fixture();duplicate.render(first);duplicate.runEffect();duplicate.pending[0].resolve({ok:true,json:async()=>pageData([base,base])});await flush();assert.match(duplicate.render(first),/temporarily unavailable/);
});

function button(tree,label){
 if(!tree||typeof tree!=='object')return null;
 if(tree.tag==='button'&&tree.children.includes(label))return tree;
 for(const child of Object.values(tree)){if(Array.isArray(child)){for(const item of child){const found=button(item,label);if(found)return found;}}else {const found=button(child,label);if(found)return found;}}
 return null;
}
test('pagination changes request, disables navigation while loading and resets for a different player',async()=>{
 const f=fixture(),base=(await response('FIRST_PAGE').json()).matches[0];f.render(first);const stop=f.runEffect();
 f.pending[0].resolve({ok:true,json:async()=>pageData(Array.from({length:5},(_,i)=>({...base,sourceReference:'match-'+i})),0,6)});await flush();
 assert.equal(button(f.tree(first),'Previous').props.disabled,true);button(f.tree(first),'Next').props.onClick();stop();
 assert.doesNotMatch(f.render(first),/FIRST_PAGE/);assert.equal(button(f.tree(first),'Next').props.disabled,true);f.runEffect();assert.match(f.pending[1].url,/page=1/);
 f.pending[1].resolve({ok:true,json:async()=>pageData([{...base,opponent:'SECOND_PAGE'}],1,6)});await flush();assert.match(f.render(first),/SECOND_PAGE/);assert.equal(button(f.tree(first),'Next').props.disabled,true);
 f.render(second);f.runEffect();assert.match(f.pending[2].url,/page=0/);assert.doesNotMatch(f.render(second),/SECOND_PAGE/);
});
test('changed history offers return to latest, and retry creates a new request',async()=>{
 const f=fixture(),base=(await response('ROW').json()).matches[0];f.render(first);f.runEffect();f.pending[0].resolve({ok:true,json:async()=>pageData(Array.from({length:5},(_,i)=>({...base,sourceReference:'match-'+i})),0,6)});await flush();
 button(f.tree(first),'Next').props.onClick();f.render(first);f.runEffect();f.pending[1].resolve({ok:false,status:409});await flush();assert.match(f.render(first),/history has changed/);
 button(f.tree(first),'Back to latest').props.onClick();f.render(first);f.runEffect();assert.match(f.pending[2].url,/page=0/);f.pending[2].resolve({ok:false,status:503});await flush();button(f.tree(first),'Try again').props.onClick();assert.match(f.render(first),/Loading match history/);f.runEffect();assert.equal(f.pending.length,4);
});
test('inconsistent pagination metadata fails closed',async()=>{
 const base=await response('ROW').json();
 for(const change of [{page:1},{pageSize:100},{total:6},{hasNext:true},{total:-1},{total:1.5}]){const f=fixture();f.render(first);f.runEffect();f.pending[0].resolve({ok:true,json:async()=>({...base,...change})});await flush();assert.match(f.render(first),/temporarily unavailable/);}
});

test('aborted page response cannot replace the newer page of the same player',async()=>{
 const f=fixture(),base=(await response('PAGE_ZERO').json()).matches[0];f.render(first);const stop=f.runEffect();
 f.pending[0].resolve({ok:true,json:async()=>pageData(Array.from({length:5},(_,i)=>({...base,sourceReference:'match-'+i})),0,6)});await flush();
 button(f.tree(first),'Next').props.onClick();stop();f.render(first);const stopPage=f.runEffect();stopPage();
 f.pending[1].resolve({ok:true,json:async()=>pageData([{...base,opponent:'ABORTED_PAGE'}],1,6)});await flush();assert.doesNotMatch(f.render(first),/ABORTED_PAGE/);assert.match(f.render(first),/Loading match history/);
});
test('aborted late response cannot populate another player and unknown identity makes no request',async()=>{
 const f=fixture();f.render(first);const stop=f.runEffect();stop();f.pending[0].resolve(response('LATE_RESULT'));await flush();assert.doesNotMatch(f.render(second),/LATE_RESULT/);
 assert.match(f.render({...first,name:'Unknown'}),/No match history available yet/);f.runEffect();assert.equal(f.pending.length,1);
});
test('invalid response becomes a neutral error rather than a rendering crash',async()=>{
 for(const matches of [null,[null],[{date:'2026-09-20'}],(await response('FOREIGN',second).json()).matches]){
  const f=fixture();f.render(first);f.runEffect();f.pending[0].resolve({ok:true,json:async()=>({matches,page:0,pageSize:5,total:1,hasPrevious:false,hasNext:false})});await flush();assert.match(f.render(first),/temporarily unavailable/);
 }
});

test('verified optional statistics render without converting unknown values to zero',async()=>{
 const base=(await response('KNOWN').json()).matches[0];
 for(const [minutes,assists,expected] of [[null,null,['—',0,'—','—']],[90,0,[90,0,0,'—']]]){
  const f=fixture();f.render(first);f.runEffect();f.pending[0].resolve({ok:true,json:async()=>pageData([{...base,minutes,assists}])});await flush();
  const findRow=node=>{if(!node||typeof node!=='object')return null;if(node.props?.className==='opponent-match-row')return node;for(const value of Object.values(node)){for(const child of Array.isArray(value)?value:[value]){const found=findRow(child);if(found)return found;}}return null;};
  const row=findRow(f.tree(first));assert.deepEqual(row.children.slice(1).map(cell=>cell.children[0]),expected);
 }
 for(const minutes of [undefined,-1,'90']){const f=fixture();f.render(first);f.runEffect();f.pending[0].resolve({ok:true,json:async()=>pageData([{...base,minutes}])});await flush();assert.match(f.render(first),/temporarily unavailable/);}
});
