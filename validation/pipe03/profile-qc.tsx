import {useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {OpponentPlayerProfile} from '../../app/opponent-player-profile';
import {getTeamPlayers} from '../../application/team-players';
import '../../app/globals.css';
import '../../app/product-theme.css';
import '../../app/team-players.css';

const options=['PATTAYA UNITED','Phrae United'].flatMap(club=>(getTeamPlayers(club)??[]).map(player=>({club,player})));
const synthetic=new URLSearchParams(location.search).get('synthetic')==='1';
function Fixture(){
 const [index,setIndex]=useState(0),titleRef=useRef<HTMLHeadingElement>(null);
 const selected=options[index];
 return <div className="gm-product-shell" style={{height:'100dvh',display:'flex',flexDirection:'column',overflow:'hidden'}}>
  <header style={{padding:'10px 16px',display:'flex',gap:12,alignItems:'center',flexWrap:'wrap',flexShrink:0,borderBottom:'1px solid var(--gm-line)'}}><strong style={{fontSize:12}}>{synthetic?'SYNTHETIC PAGINATION QC · not real football data':'Component QC · fixture API, not login verification'}</strong><label style={{fontSize:12}}>QC player <select aria-label="QC player" value={index} onChange={e=>setIndex(Number(e.target.value))} style={{maxWidth:'60vw',fontSize:12,padding:6}}>{options.map(({club,player},i)=><option key={player.rowKey} value={i}>{club} · #{player.shirtNumber} {player.name}</option>)}</select></label></header>
  <main className="tp-profile-shell" style={{display:'flex',flexDirection:'column',minHeight:0,flex:1}}><OpponentPlayerProfile player={selected.player} club={selected.club} titleRef={titleRef}/></main>
 </div>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
