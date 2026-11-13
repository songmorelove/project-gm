/**
 * How often each squad player was named on the club's official team sheets this season, by competition — what the
 * playing-time label needs for players who sat on the bench without coming on (13 Nov 2026).
 * (A detailed position read from the highlights' line-up graphics was tried here on 13 Nov and taken out the same
 * night, owner: "rollback ตำแหน่งครับ ไม่ผ่านเอาตามทางการเหมือนเดิม" — the squad shows the official GK/DF/MF/FW.)
 */
import {sheetRow} from './squad-involvement';
import {seasonData} from './football-store';

type SheetPlayer={number:number;name:string;starter:boolean};
type Report={tournament:number;lineups?:{home?:SheetPlayer[];away?:SheetPlayer[]};home:string;away:string};
type Player={rowKey:string;shirtNumber:number|null;name:string};

export type ClubSheets={
 /** Matches the player was named on the club's official team sheet (starter or substitute), by tournament. */
 named:Map<string,Map<number,number>>};

const clubKey=(n:string|null|undefined)=>String(n??'').toUpperCase().replace(/\s+/g,' ').trim();

export function sheetsFrom(club:string,players:Player[],lineupFiles:Record<string,unknown>[]):ClubSheets{
 const sheets:{tournament:number;sheet:SheetPlayer[]}[]=[];
 for(const file of lineupFiles)for(const value of Object.values(file)){
  const r=value as Report;
  const venue=clubKey(r.home)===clubKey(club)?'home':clubKey(r.away)===clubKey(club)?'away':null;
  const sheet=venue?r.lineups?.[venue]:null;
  if(venue&&sheet?.length)sheets.push({tournament:r.tournament,sheet});
 }
 const named=new Map<string,Map<number,number>>();
 for(const p of players){
  const byT=new Map<number,number>();
  for(const {tournament,sheet} of sheets)if(sheetRow(sheet,p))byT.set(tournament,(byT.get(tournament)??0)+1);
  if(byT.size)named.set(p.rowKey,byT);
 }
 return {named};
}

/** The club's team-sheet counts from this season's published sheets. */
export function clubSheets(club:string,players:Player[]):ClubSheets{
 return sheetsFrom(club,players,(seasonData().lineups??[]) as Record<string,unknown>[]);
}
