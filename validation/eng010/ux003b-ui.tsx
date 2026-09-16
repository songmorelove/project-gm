// Local presentation fixture only. Never mounted by the application router.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {ClubWorkspaceShell} from '../../app/club-workspace';
import ProjectGmClient from '../../app/project-gm-client';
import {StaticDataAdapter} from '../../application/adapters/static-data-adapter';
import {ProjectGmQueryService} from '../../application/query-service';
import '../../app/globals.css';
import '../../app/ux001.css';
const q=new ProjectGmQueryService(new StaticDataAdapter());
const workspace={clubId:'CLB_POLICE_TERO',seasonId:'SEA_2026_27',clubName:'Police Tero FC',seasonLabel:'2026/27',badgeUrl:null,membershipIds:['LOCAL']};
createRoot(document.getElementById('root')!).render(<ClubWorkspaceShell workspace={workspace} workspaces={[workspace]}><ProjectGmClient canReadTraining={false} canWriteSquadDepth={!location.search.includes('reader')} squad={q.getSquad().map((p,i)=>location.search.includes('synthetic-stats')&&i===0?{...p,appearances:7,goals:0,assists:2}:p)} squadDepth={q.getSquadDepth()} squadSeason={q.getSquadSeason()} fixtures={q.getFixtures()} fixtureSource={q.getFixtureSource()} competition={q.getCompetitions()[0]}/></ClubWorkspaceShell>);
