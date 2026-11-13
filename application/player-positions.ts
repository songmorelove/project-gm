/**
 * Detailed positions (ST, LW, CM, CB, …) read from the pre-match line-up graphics of the official highlight videos
 * (data/formations), and how often each player was named on the club's team sheets (13 Nov 2026, owner: "เจาะตำแหน่ง
 * เพิ่มด้วยครับ ดูจากไฮไลท์ก็ได้ครับ ว่าใคร st rw lw cm").
 *
 * A player's position in a match is the slot the graphic draws his shirt number in (slotPosition: which line, how many
 * in it, which end). Only matches he started and whose graphic was read count; a slot the graphic fills wrongly is not
 * counted. His main position is the one he was drawn in most often (a tie goes to the latest match); others are the
 * positions he was drawn in at least twice or in a quarter of his read starts. Players never drawn have no reading:
 * the page then shows the official sheet position (GK/DF/MF/FW).
 */
import {sheetRow} from './squad-involvement';
import {slotPosition,type PositionCode} from './formation-slots';
import {matchFormation} from './formations';
import {seasonData} from './football-store';

type SheetPlayer={number:number;name:string;starter:boolean};
type Report={tournament:number;date:string;home:string;away:string;lineups?:{home?:SheetPlayer[];away?:SheetPlayer[]}};
type Lines=(number|null)[][];
type Player={rowKey:string;shirtNumber:number|null;name:string};

export type PositionReading={
 main:PositionCode;
 /** Other positions he was drawn in at least twice, or in a quarter of his read starts (most often first, up to two). */
 others:PositionCode[];
 /** Every position he was drawn in, most often first. */
 counts:{code:PositionCode;n:number}[];
 /** Starts whose line-up graphic shows him. */
 read:number;
 /** Starts on the official team sheets (this season, every competition). */
 starts:number;
};
export type ClubSheets={positions:Map<string,PositionReading>;
 /** Matches the player was named on the club's official team sheet (starter or substitute), by tournament. */
 named:Map<string,Map<number,number>>};

const clubKey=(n:string|null|undefined)=>String(n??'').toUpperCase().replace(/\s+/g,' ').trim();

export function sheetsFrom(club:string,players:Player[],lineupFiles:Record<string,unknown>[],
 linesOf:(r:Report,venue:'home'|'away')=>Lines|null):ClubSheets{
 const reports:{r:Report;venue:'home'|'away';sheet:SheetPlayer[]}[]=[];
 for(const file of lineupFiles)for(const value of Object.values(file)){
  const r=value as Report;
  const venue=clubKey(r.home)===clubKey(club)?'home':clubKey(r.away)===clubKey(club)?'away':null;
  const sheet=venue?r.lineups?.[venue]:null;
  if(venue&&sheet?.length)reports.push({r,venue,sheet});
 }
 const positions=new Map<string,PositionReading>(),named=new Map<string,Map<number,number>>();
 for(const p of players){
  const tally=new Map<PositionCode,{n:number;last:string}>(),byT=new Map<number,number>();
  let read=0,starts=0;
  for(const {r,venue,sheet} of reports){
   const row=sheetRow(sheet,p);
   if(!row)continue;
   byT.set(r.tournament,(byT.get(r.tournament)??0)+1);
   if(!row.starter)continue;
   starts++;
   const lines=linesOf(r,venue);
   if(!lines)continue;
   const li=lines.findIndex(line=>line.includes(row.number));
   if(li<0)continue;
   const code=slotPosition(lines,li,lines[li].indexOf(row.number));
   const t=tally.get(code);
   tally.set(code,{n:(t?.n??0)+1,last:!t||r.date>t.last?r.date:t.last});
   read++;
  }
  if(byT.size)named.set(p.rowKey,byT);
  if(!read)continue;
  const counts=[...tally].sort((a,b)=>b[1].n-a[1].n||b[1].last.localeCompare(a[1].last));
  const main=counts[0][0];
  const others=counts.slice(1).filter(([,v])=>v.n>=2||v.n>=read/4).slice(0,2).map(([c])=>c);
  positions.set(p.rowKey,{main,others,counts:counts.map(([code,v])=>({code,n:v.n})),read,starts});
 }
 return {positions,named};
}

/** The club's positions and team-sheet counts from this season's published sheets and the read line-up graphics. */
export function clubSheets(club:string,players:Player[]):ClubSheets{
 return sheetsFrom(club,players,(seasonData().lineups??[]) as Record<string,unknown>[],(r,venue)=>matchFormation(r)?.sides[venue]?.lines??null);
}

/** "ST 7 · LW 2" */
export function positionCounts(reading:PositionReading){
 return reading.counts.map(c=>`${c.code} ${c.n}`).join(' · ');
}
