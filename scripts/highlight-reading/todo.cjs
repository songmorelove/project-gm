// node scripts/highlight-reading/todo.cjs — finished T1/T2/T3 matches (224/226/228) whose goals are not all read yet,
// and 0-0 matches without a formation reading. Prints: tournament matchId date home score away status.
const fs=require('fs');const path=require('path');const R=path.resolve(__dirname,'../..')+'/';
const forms={};for(const t of [224,226,228]){try{forms[t]=JSON.parse(fs.readFileSync(R+`data/formations/thaileague-${t}.json`))}catch{forms[t]=null}}
for(const t of [224,226,228]){
 const d=JSON.parse(fs.readFileSync(R+`data/public/thaileague-${t}.json`));
 for(const m of d.matches){
  if(m.eventStatus!=='FINISHED'||m.homeScore==null)continue;
  const goals=m.homeScore+m.awayScore,f=R+`data/goal-videos/thaileague-${t}-${m.providerMatchId}.json`;
  const read=fs.existsSync(f)?JSON.parse(fs.readFileSync(f)).goals.length:0;
  const formRead=!!forms[t]?.matches?.some(x=>x.providerMatchId===m.providerMatchId);
  if(goals>read)console.log(t,m.providerMatchId,m.date,m.homeTh,`${m.homeScore}-${m.awayScore}`,m.awayTh,`goals ${read}/${goals}`);
  else if(goals===0&&!formRead)console.log(t,m.providerMatchId,m.date,m.homeTh,'0-0',m.awayTh,'formation only');
 }
}
