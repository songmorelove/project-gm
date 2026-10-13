import React from 'react';
import {futureModules} from './product-navigation';
export function FutureModulePlaceholder({module}:{module:keyof typeof futureModules}){
 const item=futureModules[module];
 const links=module==='home'?[
  ['Prepare the team','/tactics','Place your starting XI and prepare set pieces.'],
  ['Review squad depth','/squad-planner','Compare options and cover for each position.'],
  ['Plan the week','/training','Training sessions, participation and football operations.'],
  ['Prepare the next match','/#fixtures','Choose a fixture to open its preparation workspace.'],
  ['Review recruitment','/scouting?view=Pipeline','Follow recorded cases and next actions.'],
 ]:module==='match-reports'?[
  ['Fixtures','/#fixtures','Open a recorded match and its available facts.'],['Match preparation','/tactics','Review your master tactical plan.'],
 ]:module==='medical'?[
  ['Squad','/#squad','Review recorded player information.'],['Training participation','/training','Participation records are not medical assessments.'],
 ]:module==='development'?[
  ['Squad','/#squad','Open player profiles and recorded season information.'],['Training','/training','Review recorded training participation.'],
 ]:module==='finances'?[
  ['Squad','/#squad','Review available contract facts in player profiles.'],['Recruitment','/scouting?view=Pipeline','Track internal recruitment decisions, not financial commitments.'],
 ]:[['Training','/training','Open the existing football operations planner.'],['Squad','/#squad','Review the current squad.']];
 return <main className="gm-future"><header><small>FOOTBALL DEPARTMENT</small><h1>{item.title}</h1><p>{module==='home'?'Choose your next task. Your club workspace stays the same.':item.purpose}</p></header><section className="gm-module-status"><span className="dev-badge">DEV</span><div><h2>{module==='home'?'Overview data is not connected yet':'Workspace not implemented yet'}</h2><p>This workspace is planned, not implemented. No records or metrics are shown.</p></div></section><nav className="gm-workflow-register" aria-label={module==='home'?'Start a task':'Available related workspaces'}>{links.map(([label,href,description],i)=><a key={href} href={href}><span className="gm-workflow-number">{String(i+1).padStart(2,'0')}</span><span><strong>{label}</strong><small>{description}</small></span><span aria-hidden="true">↗</span></a>)}</nav></main>;
}
