/**
 * How each squad player was involved in the club's latest official matches, read from the published
 * team sheets (and events, when the match report was read). Read-only; a match whose sheet for this club
 * is missing is left out rather than guessed.
 */
export type Involvement='started'|'sub'|'unused'|'bench'|'out';
export type RecentMatch={id:string;date:string;tournament:number;opponent:string;venue:'home'|'away';goalsFor:number;goalsAgainst:number};
type SheetPlayer={number:number;name:string;starter:boolean};
type SheetEvent={side:'home'|'away';type:string;player:number;out?:number};
type Report={tournament:number;date:string;home:string;away:string;homeScore:number;awayScore:number;
 lineups?:{home?:SheetPlayer[];away?:SheetPlayer[]};events?:SheetEvent[];eventsAvailable?:boolean};
type Player={rowKey:string;shirtNumber:number|null;name:string};

const club=(n:string|null|undefined)=>String(n??'').toUpperCase().replace(/\s+/g,' ').trim();
const words=(n:string)=>new Set(n.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().split(/[^A-Z]+/).filter(w=>w.length>2));
const fullName=(n:string)=>[...words(n)].sort().join(' ');

/** The sheet row for a player: same number and a shared name word; else the same full name; else the number when a name has no Latin letters. */
export function sheetRow(sheet:SheetPlayer[],player:Player):SheetPlayer|null{
 const names=words(player.name);
 return sheet.find(x=>x.number===player.shirtNumber&&[...words(x.name)].some(w=>names.has(w)))
  ??(names.size?sheet.find(x=>fullName(x.name)===fullName(player.name)):undefined)
  ??sheet.find(x=>x.number===player.shirtNumber&&(!names.size||!words(x.name).size))
  ??null;
}

export function recentInvolvement(clubName:string,players:Player[],lineupFiles:Record<string,unknown>[],count=5){
 const reports:(RecentMatch&{sheet:SheetPlayer[];events:SheetEvent[]|null})[]=[];
 for(const file of lineupFiles)for(const [id,value] of Object.entries(file)){
  const r=value as Report;
  const venue=club(r.home)===club(clubName)?'home':club(r.away)===club(clubName)?'away':null;
  const sheet=venue?r.lineups?.[venue]:null;
  if(!venue||!sheet?.length)continue;
  reports.push({id,date:r.date,tournament:r.tournament,opponent:venue==='home'?r.away:r.home,venue,
   goalsFor:venue==='home'?r.homeScore:r.awayScore,goalsAgainst:venue==='home'?r.awayScore:r.homeScore,
   sheet,events:r.eventsAvailable?(r.events??[]).filter(e=>e.side===venue):null});
 }
 // Latest `count` matches, shown oldest → newest.
 const latest=reports.sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)).slice(0,count).reverse();
 const roles:Record<string,Involvement[]>={};
 for(const p of players)roles[p.rowKey]=latest.map(m=>{
  const row=sheetRow(m.sheet,p);
  if(!row)return 'out';
  if(row.starter)return 'started';
  if(!m.events)return 'bench';
  return m.events.some(e=>e.type==='substitution'&&e.player===row.number)?'sub':'unused';
 });
 return {matches:latest.map(({sheet:_s,events:_e,...m})=>m),roles};
}
