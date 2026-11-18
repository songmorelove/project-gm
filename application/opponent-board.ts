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

/**
 * Keeping pieces apart (owner 18 Nov 2026: "ยังทับกันเลยครับผม" — circles no longer sat on each other, but a name
 * still ran into the next player). A piece takes up its circle and the name written under it, so both are
 * checked, and for both ways the board is drawn: the wide pitch on a computer (name below = +y) and the upright
 * pitch on a phone, where pieces are drawn 1.4× and the name below points toward the left-hand goal (−x).
 */
export type BoardPiece={x:number;y:number;label?:string};
type Box=[x0:number,x1:number,y0:number,y1:number];
const R=21,NAME_TOP=16,NAME_BOTTOM=50,CHAR=9.6,PHONE=1.4;
function room({x,y,label}:BoardPiece){
 // Thai vowel and tone marks sit on a letter and take no width of their own.
 const n=[...(label??'').replace(/\p{M}/gu,'')].length,h=n?n*CHAR/2+4:0,P=PHONE;
 const wide:Box[]=[[x-R,x+R,y-R,y+R]],tall:Box[]=[[x-R*P,x+R*P,y-R*P,y+R*P]];
 if(h){wide.push([x-h,x+h,y+NAME_TOP,y+NAME_BOTTOM]);tall.push([x-NAME_BOTTOM*P,x-NAME_TOP*P,y-h*P,y+h*P]);}
 return {wide,tall};
}
const meet=(a:Box,b:Box)=>a[0]<b[1]&&b[0]<a[1]&&a[2]<b[3]&&b[2]<a[3];
/** True when two pieces (circle or name) would touch on the computer or on a phone. */
export function overlaps(a:BoardPiece,b:BoardPiece){
 const A=room(a),B=room(b);
 return A.wide.some(p=>B.wide.some(q=>meet(p,q)))||A.tall.some(p=>B.tall.some(q=>meet(p,q)));
}
/**
 * The spot nearest to the piece's own where it touches none of the others. Moving toward its own goal (goal-side,
 * +x for the opponent) costs least, so a defender ends up marking the forward rather than wandering off. If the
 * pitch is too crowded for a clear spot, the one touching the fewest pieces wins.
 */
export function clearSpot(piece:BoardPiece,others:readonly BoardPiece[],goal:1|-1=1):{x:number;y:number}{
 let best={x:piece.x,y:piece.y},score=Infinity;
 for(let dx=-180;dx<=180;dx+=30)for(let dy=-180;dy<=180;dy+=30){
  const x=Math.round(piece.x+dx),y=Math.round(piece.y+dy);
  if(x<60||x>975||y<25||y>595)continue;
  const clash=others.filter(o=>overlaps({...piece,x,y},o)).length;
  const s=clash*100000+Math.abs(dx)*(dx*goal>0?1:1.8)+Math.abs(dy)*1.3;
  if(s<score){score=s;best={x,y};}
 }
 return best;
}
