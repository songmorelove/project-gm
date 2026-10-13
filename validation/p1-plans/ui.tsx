import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {TacticsView} from '../../app/tactics';
import {createPlanTransport,type Scenario} from './transport';
import '../../app/globals.css';
import '../../app/ux-cleanup.css';
import '../../app/product-theme.css';

let transport=createPlanTransport();
// This test-only origin cannot send app requests to the real club server.
window.fetch=((input,init)=>transport.fetch(input,init)) as typeof window.fetch;
function Fixture(){
 const [run,setRun]=useState(0),[notice,setNotice]=useState('Ready');
 return <><aside aria-label="Synthetic test controls" style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:8,padding:12,background:'#fff3cd',fontSize:12}}>
  <strong>SYNTHETIC QC · No club data or database writes</strong>
  <select aria-label="Reset synthetic scenario" defaultValue="ready" onChange={e=>{transport=createPlanTransport(e.target.value as Scenario);setRun(n=>n+1);setNotice('Scenario reset');}}>
   {['ready','empty','read-only','load-failure','save-failure'].map(x=><option key={x}>{x}</option>)}
  </select>
  <button onClick={()=>{transport.healthy();setNotice('Network healthy');}}>Network healthy</button>
  <button onClick={()=>{transport.failLoads();setNotice('Next reads fail');}}>Fail reads</button>
  <button onClick={()=>{transport.otherWriter();setNotice('Other writer committed');}}>Other writer saves</button>
  <button onClick={()=>{transport.loseNextResponse();setNotice('Next save response will be lost');}}>Lose next save response</button>
  <button onClick={()=>setNotice(JSON.stringify({requests:transport.requests,records:transport.snapshot()}))}>Inspect synthetic receipts</button>
  <output aria-label="Synthetic receipts" style={{maxHeight:80,overflow:'auto',width:'100%',whiteSpace:'pre-wrap'}}>{notice}</output>
 </aside><main style={{padding:16}}><TacticsView key={run} squad={[]}/></main></>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
