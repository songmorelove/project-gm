import React from 'react';
import {createRoot} from 'react-dom/client';
import ProjectGmClient from '../../app/project-gm-client';
import {ClubSwitcher,ClubWorkspaceShell} from '../../app/club-workspace';
import {StaticDataAdapter} from '../../application/adapters/static-data-adapter';
import {ProjectGmQueryService} from '../../application/query-service';
import '../../app/globals.css';
const a={clubId:'CLB_POLICE_TERO',seasonId:'SEA_2026_27',clubName:'Police Tero FC',seasonLabel:'2026/27',badgeUrl:'/assets/clubs/police-tero.png',membershipIds:['A']};
const b={...a,clubId:'CLB_ENG012_DEV',seasonId:'SEA_ENG012_DEV',clubName:'Synthetic DEV workspace',seasonLabel:'Synthetic DEV',badgeUrl:null,membershipIds:['B']};
// Local browser fixture only; production context comes from verified server membership.
const selected=new URLSearchParams(location.search).get('club')??/eng012_fixture=([AB])/.exec(document.cookie)?.[1];
const q=new ProjectGmQueryService(new StaticDataAdapter());
const workspace=selected==='B'?b:selected==='A'?a:null;
createRoot(document.getElementById('root')!).render(workspace?<ClubWorkspaceShell workspace={workspace} workspaces={[a,b]}><ProjectGmClient canWriteSquadDepth={false} squad={selected==='A'?q.getSquad():[]} squadDepth={selected==='A'?q.getSquadDepth():{clubId:b.clubId,seasonId:b.seasonId,chartId:null,groups:[]}} squadSeason={selected==='A'?q.getSquadSeason():{label:'Synthetic DEV',cutoff:'Not applicable',competitiveMatchesPlayed:0,statsSourceName:'Disposable DEV metadata',statsSourceUrl:''}} fixtures={selected==='A'?q.getFixtures():[]} fixtureSource={selected==='A'?q.getFixtureSource():{label:'No source',url:''}} competition={selected==='A'?q.getCompetitions()[0]:null}/></ClubWorkspaceShell>:<ClubSwitcher workspaces={[a,b]}/>);
