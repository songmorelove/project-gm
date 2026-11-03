import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// Site-wide links and the Back button (owner, 3 Nov 2026): plain addresses, the right squad row for a team-sheet name,
// and a visit trail that follows the browser's history.
const t=p=>ts.transpileModule(readFileSync(new URL('../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const links={};
new Function('require','exports',t('application/app-links.ts'))(n=>n.endsWith('public-football-context')?{DEFAULT_PUBLIC_SEASON:'2026/27'}:(()=>{throw Error(n)})(),links);

test('addresses keep the viewer context and set another season only when asked',()=>{
 assert.equal(links.withSeason('/?mainClub=x&team=A#competitions'),'/?mainClub=x&team=A#competitions');
 assert.equal(links.withSeason('/?team=A#competitions','2025/26'),'/?team=A&season=2025%2F26#competitions');
 // The default season is left out of the address.
 assert.equal(links.withSeason('/?season=2025%2F26&team=A#competitions','2026/27'),'/?team=A#competitions');
 assert.equal(links.teamTarget('Trat FC'),'/?team=Trat%20FC&from=link#competitions');
 assert.equal(links.playerTarget('Nongbua Pitchaya FC','tl-person-5031'),'/?team=Nongbua%20Pitchaya%20FC&opponentPlayer=tl-person-5031&from=link#competitions');
 assert.equal(links.matchTarget('["snapshot","2026/27",226,9,"A","B"]'),'/match-report?match=%5B%22snapshot%22%2C%222026%2F27%22%2C226%2C9%2C%22A%22%2C%22B%22%5D');
 assert.equal(links.competitionTarget(230),'/?competition=230#competitions');
 assert.equal(links.coachSlug('Santi  Chaiyaphuak'),'SANTI-CHAIYAPHUAK');
 assert.equal(links.coachTarget('Jose Alves Borges'),'/coaches?coach=JOSE-ALVES-BORGES');
});

test('a team-sheet name links to one squad row: number and name, or the full name — never the number alone',()=>{
 const squad=[{rowKey:'a',name:'Chayapol Supma',shirtNumber:15},{rowKey:'b',name:'Nattapong Hamontree',shirtNumber:37},{rowKey:'c',name:'Kittipong Phoothawchuek',shirtNumber:26}];
 assert.equal(links.squadRowFor(squad,{name:'CHAYAPOL SUPMA',number:15})?.rowKey,'a');
 assert.equal(links.squadRowFor(squad,{name:'NATTAPONG HAMONTREE',number:4})?.rowKey,'b','number changed during the season');
 assert.equal(links.squadRowFor(squad,{name:'SOMEONE ELSE',number:15}),null,'same shirt is not the same person');
 assert.equal(links.squadRowFor(squad,{name:'ชยพล ทรัพย์มา',number:15}),null,'no Latin name to compare');
 assert.equal(links.squadRowFor([...squad,{rowKey:'d',name:'Chayapol Supma',shirtNumber:15}],{name:'Chayapol Supma',number:15}),null,'two candidates: plain text');
 assert.equal(links.squadRowFor(null,{name:'Chayapol Supma',number:15}),null);
});

test('the visit trail follows pushes, replaces and Back/Forward',()=>{
 let trail={stack:[],index:0};
 trail=links.visit(trail,'/home','push');
 assert.equal(links.canGoBack(trail),false,'first page: no Back');
 trail=links.visit(trail,'/#fixtures','push');
 trail=links.visit(trail,'/match-report?match=1','push');
 assert.deepEqual(trail,{stack:['/home','/#fixtures','/match-report?match=1'],index:2});
 trail=links.visit(trail,'/match-report?match=1&x','replace');
 assert.deepEqual(trail.stack,['/home','/#fixtures','/match-report?match=1&x'],'a replace swaps the current page');
 trail=links.visit(trail,'/#fixtures','pop');
 assert.equal(trail.index,1,'Back');
 trail=links.visit(trail,'/match-report?match=1&x','pop');
 assert.equal(trail.index,2,'Forward');
 trail=links.visit(trail,'/#fixtures','pop');
 trail=links.visit(trail,'/#competitions','pop');
 assert.deepEqual(trail,{stack:['/home','/#fixtures','/#competitions'],index:2},'a #section link is a new page and drops Forward');
 assert.equal(links.visit(trail,'/#competitions','push'),trail,'same address: unchanged');
 let long={stack:[],index:0};for(let i=0;i<80;i++)long=links.visit(long,'/p'+i,'push');
 assert.equal(long.stack.length,60);assert.equal(long.index,59);assert.equal(long.stack[59],'/p79');
});

test('pages use the shared links (no dead names on the match report and the profile)',()=>{
 const report=readFileSync(new URL('../app/match-report-page.tsx',import.meta.url),'utf8');
 assert.match(report,/<SheetPlayerLink club=\{r\[s\]\} name=\{p\.name\} number=\{p\.number\}>/);
 assert.match(report,/<CompetitionLink tournament=\{context\.tournament\}/);
 const career=readFileSync(new URL('../app/player-career.tsx',import.meta.url),'utf8');
 assert.match(career,/<TeamLink name=\{c\.team\} season=\{c\.seasonLabel\}>/);
 assert.match(career,/<MatchLink fixtureKey=\{fixtureKeyOf\(r\.id\)\}/);
 const shell=readFileSync(new URL('../app/club-workspace.tsx',import.meta.url),'utf8');
 assert.match(shell,/className="gm-back" hidden=\{!canGoBack\}/);
});
