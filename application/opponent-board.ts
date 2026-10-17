/**
 * The next opponent's most recent official starting XI, for the Tactical Board. Team sheets list each
 * player's position group (GK/DF/MF/FW) but not their formation, so the board arranges them in lines by
 * that group and says so: it is a starting point to drag, not a claim about how they lined up.
 */
export type SheetPlayer={number:number;name:string;position:string|null;starter:boolean;nameTh?:string|null};
export type SheetReport={date:string;home:string;away:string;homeScore:number;awayScore:number;lineups:Record<'home'|'away',SheetPlayer[]>};
export type OpponentXI={opponent:string;date:string;home:string;away:string;homeScore:number;awayScore:number;players:{number:number;name:string;position:string|null;nameTh:string|null}[]};

export function latestOpponentXI(opponent:string|null,reports:readonly SheetReport[],before?:string):OpponentXI|null{
 if(!opponent)return null;
 const sheet=[...reports].filter(r=>(r.home===opponent||r.away===opponent)&&(!before||r.date<=before))
  .sort((a,b)=>b.date.localeCompare(a.date))
  .find(r=>r.lineups[r.home===opponent?'home':'away'].filter(p=>p.starter).length===11);
 if(!sheet)return null;
 const players=sheet.lineups[sheet.home===opponent?'home':'away'].filter(p=>p.starter).map(p=>({number:p.number,name:p.name,position:p.position,nameTh:p.nameTh??null}));
 return {opponent,date:sheet.date,home:sheet.home,away:sheet.away,homeScore:sheet.homeScore,awayScore:sheet.awayScore,players};
}

const LINE_X:Record<string,number>={GK:930,DF:800,MF:670,FW:560};
/** Opponent defends the right-hand goal: one vertical line per listed position group, spread evenly. */
export function opponentPlacement(players:OpponentXI['players']){
 const groups=new Map<string,OpponentXI['players']>();
 for(const p of players){const g=p.position&&LINE_X[p.position]?p.position:'MF';groups.set(g,[...(groups.get(g)??[]),p]);}
 return [...groups.entries()].flatMap(([group,list])=>list.map((p,i)=>({...p,x:LINE_X[group],y:Math.round(640*(i+1)/(list.length+1))})));
}
