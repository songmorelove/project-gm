// node scripts/highlight-reading/brief.cjs <tournament> <matchId>: official goals and the two line-ups (number, name, Thai name) in one compact block.
const fs=require('fs');const R=require('path').resolve(__dirname,'../../data/public')+'/';
const [t,id]=process.argv.slice(2);
const L=JSON.parse(fs.readFileSync(R+`thaileague-${t}-lineups.json`))[id];
const S=JSON.parse(fs.readFileSync(R+`thaileague-${t}.json`));
const sq=Object.values(S.squads||{}).flat();
const th=(team,p)=>{const c=sq.filter(r=>r.team===team);const hit=c.find(r=>r.dateOfBirth&&r.dateOfBirth===p.dateOfBirth)||c.find(r=>r.shirtNumber===p.number);return hit?.nameTh||''};
const short=s=>s.split(' ').map(w=>w[0]+w.slice(1).toLowerCase()).join(' ');
console.log(`${t}/${id} ${L.date} ${L.home} ${L.homeScore}-${L.awayScore} ${L.away}`);
const ev=L.events.filter(e=>['goal','penalty_goal','own_goal'].includes(e.type)).map(e=>`${e.minute}' ${e.side} #${e.player} ${e.type}`);console.log('GOALS: '+ev.join(' | '));
const subs=L.events.filter(e=>e.type==='substitution').map(e=>`${e.side[0]}${e.minute}' ${e.out}>${e.player}`);console.log('SUBS: '+subs.join(' '));
const on=new Set(L.events.filter(e=>e.type==='substitution').map(e=>e.side+e.player));
for(const side of ['home','away']){const team=L[side];console.log(side.toUpperCase()+': '+L.lineups[side].filter(p=>p.starter||on.has(side+p.number)).map(p=>{const t=th(team,p);return `${p.starter?'':'s'}#${p.number} ${short(p.name)}${t&&!/^[A-Z ]+$/.test(t)?'/'+t:''}`}).join(', '))}
