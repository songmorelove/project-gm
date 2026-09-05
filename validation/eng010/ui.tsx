import React from "react";
import { createRoot } from "react-dom/client";
import ProjectGmClient from "../../app/project-gm-client";
import { StaticDataAdapter } from "../../application/adapters/static-data-adapter";
import { ProjectGmQueryService } from "../../application/query-service";
import "../../app/globals.css";
const queries = new ProjectGmQueryService(new StaticDataAdapter());
createRoot(document.getElementById("root")!).render(<ProjectGmClient canWriteSquadDepth={false} squad={queries.getSquad()} squadDepth={queries.getSquadDepth()} squadSeason={queries.getSquadSeason()} fixtures={queries.getFixtures()} fixtureSource={queries.getFixtureSource()} competition={queries.getCompetition("CMP_ENG008_001","CPS_ENG008_001")!} />);
