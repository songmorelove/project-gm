// node scripts/highlight-reading/add-highlights.cjs <list.json>
// list.json: [[tournament, matchId, youtubeId, "T"|"A", "m:ss"], ...]  (T = Thai League Official, A = AIS PLAY)
// Appends entries to data/goal-videos/sources/highlights-<t>.json by text edit (keeps key order and formatting).
// Run it after the goal-video files are written: the title is taken from data/goal-videos/thaileague-<t>-<id>.json.
const fs=require('fs');const path=require('path');const R=path.resolve(__dirname,'../..')+'/';
const V=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
for(const t of [...new Set(V.map(v=>v[0]))]){
 const f=R+`data/goal-videos/sources/highlights-${t}.json`;let s=fs.readFileSync(f,'utf8');
 const S=JSON.parse(fs.readFileSync(R+`data/public/thaileague-${t}.json`));
 const existing=JSON.parse(s).matches;
 let add='';
 for(const [tt,id,yt,pub,len] of V){if(tt!==t||existing[id])continue;
  const m=S.matches.find(x=>x.providerMatchId===id);const g=JSON.parse(fs.readFileSync(R+`data/goal-videos/thaileague-${t}-${id}.json`));
  if(g.video.youtubeId!==yt)throw new Error('youtube id differs from the goal-video file for '+id);
  const e={date:m.date,round:m.round,home:m.homeTh,away:m.awayTh,score:`${m.homeScore}-${m.awayScore}`,youtubeId:yt,url:'https://www.youtube.com/watch?v='+yt,title:g.video.title,publisher:pub==='A'?'AIS PLAY (YouTube)':'Thai League Official (YouTube)',length:len};
  add+=`,\n    "${id}": `+JSON.stringify(e,null,2).replace(/\n/g,'\n    ');
 }
 if(!add)continue;
 const end='\n    }\n  }\n}';const i=s.lastIndexOf(end);if(i<0)throw new Error('unexpected end of '+f);
 s=s.slice(0,i)+'\n    }'+add+'\n  }\n}'+s.slice(i+end.length);
 JSON.parse(s);fs.writeFileSync(f,s);console.log(t,Object.keys(JSON.parse(s).matches).length,'listed');
}
