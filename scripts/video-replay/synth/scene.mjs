// A synthetic broadcast clip whose answer is known: camera, cuts, players and ball. Used by run.mjs to test the
// whole page toolkit (dist/gk3.js) without YouTube. Times in seconds of the clip; pitch metres as in core.mjs.
export const FPS=50,DUR=6;
export const C=[58.9,73.4,6.0];
// shots: wide (main camera) 0–3 s, a close-up 3–4 s (the cut the toolkit must find), wide again 4–6 s
export const SHOTS=[{a:0,b:2.98,type:'wide'},{a:3,b:3.98,type:'close'},{a:4,b:5.98,type:'wide'}];
const lerp=(a,b,s)=>[a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s];
export const PEOPLE={
 A9:{kit:'red',from:[85,40],to:[97,36]},A70:{kit:'red',from:[80,20],to:[90,25]},A2:{kit:'red',from:[90,52],to:[95,46]},
 D1:{kit:'blue',from:[93,37],to:[97,35.5]},D2:{kit:'blue',from:[88,27],to:[93,30]},D3:{kit:'blue',from:[96,46],to:[99,41]},
 gk:{kit:'yellow',from:[103.5,34],to:[102.5,35.5]}};
// the referee (black kit) is on the pitch but not in the cast: the toolkit must not take him for anyone
export const REF={from:[86,33],to:[91,31]};
export const at=(name,t)=>name==='ref'?lerp(REF.from,REF.to,t/DUR):lerp(PEOPLE[name].from,PEOPLE[name].to,t/DUR);
// the camera follows the play: aim point and zoom drift through the clip, a small constant roll
export const pose=(t,aim)=>{const P=lerp([88,36],[95,36],t/DUR),f=2300+500*t/DUR;return [...aim(C,P),f,0.006]};
// ball: A70 passes along the ground to A9 (0–2 s), A9 dribbles (ball 0.6 m in front, 2–4.5 s), lofted shot to the
// goal (4.5–5.0 s, crosses the line at 1.4 m), then rests in the net
export const TOUCHES=[{t:0,who:'A70'},{t:2,who:'A9'},{t:4.5,who:'A9',air:true},{t:5,who:'@',P:[105,35.6],z:1.4}];
export const ball=t=>{if(t<=2){const s=t/2;const a=at('A70',0),b=at('A9',2);return [...lerp(a,b,s),0]}
 if(t<=4.5){const p=at('A9',t);return [p[0]+0.6,p[1]-0.2,0]}
 if(t<=5){const a=[...at('A9',4.5)],s=(t-4.5)/0.5,b=[105,35.6];a[0]+=0.6;a[1]-=0.2;const T=0.5,h=9.81*T*T/8;return [...lerp(a,b,s),1.4*s+4*h*s*(1-s)]}
 return [105.6,35.6,0.4]};
